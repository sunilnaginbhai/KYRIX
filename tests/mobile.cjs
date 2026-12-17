const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  http = require("node:http"),
  express = require("express"),
  path = require("node:path");
const app = express();
app.use(express.static("frontend/dist"));
app.get(/.*/, (req, res, next) => {
  if (!req.accepts("html")) return next();
  res.sendFile(path.resolve("frontend/dist/index.html"));
});
const server = http.createServer(app);
const date = new Date().toLocaleDateString("sv-SE");
const sample = {
  name: "Maya Patel",
  notebooks: ["Cell Biology", "Organic Chemistry", "Statistics"],
  plans: [{ id: "biology", goal: "Prepare for the cell biology exam", s: 0 }],
  events: [
    "Cell membranes",
    "Transport across membranes",
    "Protein synthesis",
  ].map((title, i) => ({
    id: crypto.randomUUID(),
    s: i ? 0 : 1,
    d: date,
    t: ["09:30", "13:30", "17:00"][i],
    title,
    task: [
      "Compare two diagrams",
      "Explain how osmosis works.",
      "Draw the stages of translation.",
    ][i],
    len: 40,
    status: i ? "Pending" : "Done",
    k: i === 2 ? "Revision" : "Study",
    p: "Medium",
    plan: "biology",
  })),
  files: [
    {
      s: 0,
      type: "Note",
      name: "Diffusion and osmosis",
      body: "Water moves across a membrane.",
    },
  ],
  deck: [
    { s: 0, q: "What is osmosis?", a: "Movement of water across a membrane." },
    { s: 0, q: "What produces ATP?", a: "Mitochondria" },
  ],
  chat: [],
  theme: "Light",
  onboarding: "done",
};
const pages = [
  "Overview",
  "My Notebooks",
  "Study Planner",
  "Calendar",
  "My Sources",
  "AI Tutor",
  "Flashcards",
  "Practice Quizzes",
  "Revision Center",
  "Progress Analytics",
  "Wellbeing",
  "Notifications",
  "Settings",
];
const routes = [
  "/",
  "/books",
  "/plan",
  "/calendar",
  "/sources",
  "/study",
  "/flashcards",
  "/quizzes",
  "/revision",
  "/progress",
  "/wellbeing",
  "/notifications",
  "/settings",
];
(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let state = sample;
    await p.route("**/api/**", (r) =>
      r.fulfill({
        json: r.request().url().endsWith("/me")
          ? state
            ? { name: state.name, version: 0, state }
            : null
          : { version: 1, ai: false },
      }),
    );
    await p.goto("http://127.0.0.1:" + server.address().port);
    const click = async (label) =>
      p.getByRole("button", { name: label, exact: true }).first().click();
    const visit = async (i) => {
      if (await p.locator(".tutor").count()) await click("Back to dashboard");
      if (i === 0) {
        await p.waitForFunction((path) => location.pathname === path, routes[i]);
        return;
      }
      await click("Toggle sidebar");
      await p
        .locator("aside")
        .getByRole("button", { name: pages[i], exact: true })
        .click();
      await p.waitForFunction((path) => location.pathname === path, routes[i]);
      if (i === 5) await p.waitForSelector(".composer");
    };
    const capture = async (name) => {
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(process.env.CAPTURE ? 320 : 80);
      if (process.env.CAPTURE && !/^\d+-/.test(name))
        await p.screenshot({
          path: "screenshots/" + process.env.CAPTURE + name + ".png",
        });
      const issue = await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        ...[
          ...document.querySelectorAll(
            "button,input,select,h1,h2,label,.card,.tutor header,main",
          ),
        ]
          .filter(
            (el) =>
              el.clientWidth &&
              el.scrollWidth > el.clientWidth + 4 &&
              getComputedStyle(el).overflowX === "visible",
          )
          .map((el) => el.tagName + ":" + el.textContent.slice(0, 24)),
      ]);
      if (issue.length > 1 || issue[0]) console.log(name, issue);
      if (issue[0] > 1) errors.push(name + " overflow");
    };
    await p.waitForSelector(".shell");
    for (const i of process.env.QUICK
      ? [0, 2, 5]
      : [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 5]) {
      await visit(i);
      await capture("page-" + i);
    }
    if (!process.env.QUICK) {
      for (const width of [320, 430]) {
        await p.setViewportSize({ width, height: 690 });
        state = {
          ...sample,
          size: width === 320 ? 18 : 21,
          name: "Alexandriamaria S.",
          theme: width === 320 ? "Light" : "Dark",
          notebooks: [
            "Molecular biology and the mechanisms of inheritance",
            "Organic chemistry",
            "Statistics",
          ],
        };
        await p.reload();
        await p.waitForSelector(
          p.url().endsWith("/study") ? ".tutor" : ".shell",
        );
        for (const i of [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 5]) {
          await visit(i);
          await capture(width + "-" + i);
        }
      }
    }

    await p.setViewportSize({ width: 360, height: 420 });
    await p.locator(".writing textarea").focus();
    const box = await p.locator(".composer .send").boundingBox();
    assert(box.y + box.height <= 420);
    await p.setViewportSize({ width: 390, height: 844 });
    await click("Show notebooks");
    await p.locator(".tutor-rail").getByText("General chat").click();
    await click("Back to dashboard");
    await click("Books");
    await p.locator(".book-card .line button").first().click();
    assert.equal(await p.locator(".swatches button").count(), 12);
    await capture("colors");
    await click("Green");
    await click("Planner");
    await click("Month");
    assert((await p.locator(".phone-grid button").count()) >= 28);
    await click("Today");
    await p.locator(".phone-tabs").getByText("Today").click();
    await p
      .locator(".agenda")
      .getByRole("button", { name: "Mark completed" })
      .first()
      .click();
    assert.equal(await p.locator(".agenda-item.checked").count(), 2);
    await p.setViewportSize({ width: 390, height: 844 });
    // Event labels must stay inside their own controls as the calendar reflows.
    state = {
      ...sample,
      size: 21,
      events: sample.events.map((event) => ({
        ...event,
        title:
          "Practice converting minutes to hours before finding average speed",
      })),
    };
    await p.reload();
    for (const width of [320, 768, 900, 1440]) {
      await p.setViewportSize({ width, height: 844 });
      if (width <= 850) await visit(3);
      else
        await p
          .locator("aside")
          .getByRole("button", { name: "Calendar", exact: true })
          .click();
      const entries = p.locator(
        width <= 850 ? ".agenda-body" : ".calendar-event",
      );
      await entries.first().waitFor();
      const inside = await entries.evaluateAll((buttons) =>
        buttons.every((button) => {
          const bounds = button.getBoundingClientRect();
          const text = document.createRange();
          text.selectNodeContents(button);
          return [...text.getClientRects()].every(
            (r) =>
              r.left >= bounds.left - 1 &&
              r.right <= bounds.right + 1 &&
              r.top >= bounds.top - 1 &&
              r.bottom <= bounds.bottom + 1,
          );
        }),
      );
      assert(inside, "Calendar event content escapes its button at " + width);
      await capture("calendar-" + width);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    state = null;
    await p.reload();
    await p.waitForSelector(".public-page");
    await p.waitForTimeout(1800);
    await capture("welcome");
    await click("Get started");
    await capture("join");
    await p.keyboard.press("Escape");
    if (process.env.CAPTURE) {
      await p.emulateMedia({ reducedMotion: "reduce" });
      for (const [width, height, label] of [
        [390, 844, "mobile"],
        [1440, 920, "landing"],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(250);
        await p.screenshot({
          path: "screenshots/kyrix-" + label + ".png",
          fullPage: true,
        });
      }
    }
    assert.deepEqual(errors, []);
    console.log("Mobile checks passed");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
