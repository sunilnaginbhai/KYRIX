import { demoWorkspace } from "./demo.js";
import generation from "./generation.js";
import { config } from "dotenv";
import express from "express";
import session from "express-session";
import MongoStore from "connect-mongo";
import { MongoClient, ObjectId, MongoServerError } from "mongodb";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
config({
    path: fileURLToPath(new URL("../.env", import.meta.url)),
    quiet: true,
});
const mongo = new MongoClient(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/studypilot");
await mongo.connect();
const db = mongo.db(), users = db.collection("users"), uploads = db.collection("uploads");
await users.createIndex({ email: 1 }, { unique: true });
await uploads.createIndex({ owner: 1 });
await Promise.all([users, uploads].map((collection) => collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })));
const app = express(), prod = process.env.NODE_ENV === "production";
if (prod && !process.env.SESSION_SECRET)
    throw Error("Set SESSION_SECRET for production");
if (prod)
    app.set("trust proxy", 1);
app.disable("x-powered-by");
const frontendOrigin = process.env.FRONTEND_ORIGIN?.replace(/\/+$/, "");
app.use("/api", (req, res, next) => {
    const origin = req.get("Origin");
    if (origin && frontendOrigin && origin !== frontendOrigin)
        return res.sendStatus(403);
    if (origin && frontendOrigin) {
        res.set({
            "Access-Control-Allow-Origin": frontendOrigin,
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Headers": "Content-Type, X-StudyPilot",
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        });
        res.vary("Origin");
    }
    if (req.method === "OPTIONS")
        return origin && frontendOrigin ? res.sendStatus(204) : res.sendStatus(403);
    next();
});
app.use("/api", (req, res, next) => {
    res.set({
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
    });
    if (req.method !== "GET" && req.get("X-StudyPilot") !== "1")
        return res.sendStatus(403);
    next();
}, session({
    secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ client: mongo, dbName: db.databaseName }),
    cookie: {
        httpOnly: true,
        sameSite: prod ? "none" : "lax",
        secure: prod,
        maxAge: 604800000,
    },
}), express.json({ limit: "4mb" }));
app.use("/api", (req, res, next) => {
    if (req.session.demoExpiry && Date.now() >= req.session.demoExpiry) {
        return req.session.destroy((error) => {
            if (error)
                return next(error);
            res.clearCookie("connect.sid");
            if (req.path === "/me")
                return res.json(null);
            res
                .status(401)
                .json({
                error: "Your demo has ended. Open a fresh demo from sign-in.",
            });
        });
    }
    next();
});
const derive = promisify(scrypt);
const credentials = z.object({
    email: z.string().trim().email().max(254).toLowerCase(),
    password: z.string().min(8).max(256),
    name: z.string().trim().min(1).max(100).optional(),
});
const projection = { name: 1, state: 1, version: 1, demo: 1 };
app.post("/api/demo", rateLimit({ windowMs: 900000, limit: 20 }), async (req, res) => {
    if (req.session.userId)
        return res.status(409).json({ error: "Sign out before opening a demo." });
    const today = z.iso.date().parse(req.body.today);
    const expiresAt = new Date(Date.now() + 4 * 3600000);
    const state = demoWorkspace(today);
    const { insertedId } = await users.insertOne({
        email: randomBytes(18).toString("hex") + "@demo.invalid",
        name: state.name,
        demo: true,
        expiresAt,
        state,
        version: 0,
    });
    await new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
    req.session.userId = insertedId.toHexString();
    req.session.demoExpiry = expiresAt.getTime();
    req.session.cookie.maxAge = expiresAt.getTime() - Date.now();
    res.json({ demo: true, name: state.name, state, version: 0 });
});
app.post("/api/auth/:mode", rateLimit({ windowMs: 900000, limit: 30 }), async (req, res) => {
    const { email, password, name } = credentials.parse(req.body);
    let user = await users.findOne({ email });
    if (req.params.mode === "register") {
        if (!name)
            return res.status(400).json({ error: "Enter your name" });
        const salt = randomBytes(16).toString("hex"), hash = (await derive(password, salt, 64)).toString("hex");
        const result = await users.insertOne({
            email,
            name,
            salt,
            hash,
            version: 0,
        });
        user = await users.findOne({ _id: result.insertedId });
    }
    else if (req.params.mode !== "login" ||
        !user ||
        user.demo ||
        !timingSafeEqual((await derive(password, user.salt, 64)), Buffer.from(user.hash, "hex")))
        return res.status(401).json({ error: "Incorrect email or password" });
    const account = user;
    await new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
    req.session.userId = account._id.toHexString();
    res.json({
        name: account.name,
        state: account.state,
        version: account.version,
    });
});
app.post("/api/logout", (req, res, next) => req.session.destroy((e) => e ? next(e) : res.clearCookie("connect.sid").sendStatus(204)));
app.get("/api/me", async (req, res) => res.json(req.session.userId
    ? await users.findOne({ _id: new ObjectId(req.session.userId) }, { projection })
    : null));
app.use("/api", (req, res, next) => req.session.userId ? next() : res.sendStatus(401));
const workspace = z.object({
    version: z.number().int().nonnegative(),
    state: z.looseObject({
        name: z.string(),
        events: z.array(z.object({ id: z.string().uuid() }).passthrough()),
        files: z.array(z.looseObject({
            name: z.string(),
            key: z
                .string()
                .regex(/^[a-f0-9]{24}$/)
                .optional(),
        })),
        chat: z.array(z.unknown()),
        scores: z.array(z.unknown()),
        messages: z.array(z.unknown()),
    }),
});
app.put("/api/workspace", async (req, res) => {
    const { version, state } = workspace.parse(req.body);
    const result = await users.updateOne({ _id: new ObjectId(req.session.userId), version }, { $set: { state }, $inc: { version: 1 } });
    if (!result.matchedCount)
        return res
            .status(409)
            .json({ error: "This workspace changed elsewhere. Reload to sync." });
    res.json({ version: version + 1 });
});
app.post("/api/files", express.raw({ type: "application/octet-stream", limit: "10mb" }), async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length)
        return res.sendStatus(400);
    const result = await uploads.insertOne({
        owner: req.session.userId,
        data: req.body,
        ...(req.session.demoExpiry
            ? { expiresAt: new Date(req.session.demoExpiry) }
            : {}),
    });
    res.json({ key: result.insertedId });
});
app.get("/api/files/:id", async (req, res) => {
    const file = await uploads.findOne({
        _id: new ObjectId(z
            .string()
            .regex(/^[a-f0-9]{24}$/)
            .parse(req.params.id)),
        owner: req.session.userId,
    });
    if (!file)
        return res.sendStatus(404);
    res
        .type("application/octet-stream")
        .set("Content-Disposition", "attachment")
        .send(file.data.buffer);
});
app.delete("/api/files/:id", async (req, res) => {
    await uploads.deleteOne({
        _id: new ObjectId(z
            .string()
            .regex(/^[a-f0-9]{24}$/)
            .parse(req.params.id)),
        owner: req.session.userId,
    });
    res.sendStatus(204);
});
app.use("/api", generation);
app.use("/api", (_req, res) => res.sendStatus(404));
const frontendDist = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
if (existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get(/.*/, (req, res, next) => {
        if (!req.accepts("html"))
            return next();
        res.sendFile(fileURLToPath(new URL("../../frontend/dist/index.html", import.meta.url)));
    });
}
const errors = (err, req, res, next) => {
    if (err.name === "TimeoutError")
        return res
            .status(504)
            .json({ error: "The tutor took too long. Try again." });
    if (err instanceof MongoServerError && err.code === 11000)
        return res.status(409).json({ error: "Email already registered" });
    if (err instanceof z.ZodError)
        return res.status(400).json({ error: err.issues[0].message });
    res.status(err.status || 500).json({
        error: err.status === 413 ? "File or workspace too large" : "Request failed",
    });
};
app.use(errors);
app
    .listen(Number(process.env.PORT || 4000))
    .on("listening", () => console.log("KYRIX API ready"));
