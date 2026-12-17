const { chromium } = require("playwright-core"),
  { MongoClient } = require("mongodb"),
  http = require("http"),
  assert = require("node:assert/strict"),
  { spawn } = require("child_process");
(async () => {
  const dbName = "study_check_" + Date.now(),
    uri = "mongodb://127.0.0.1:27017/" + dbName;
  const mongo = await MongoClient.connect(uri);
  let received;
  const provider = http
    .createServer(async (req, res) => {
      let body = "";
      for await (const c of req) body += c;
      received = JSON.parse(body);

      const context = JSON.parse(received.messages.at(-1).content);
      if (context.slots?.length || context.question.startsWith("Stream ")) {
        // Groq can stream adjacent objects without newlines.
        const content = context.slots?.length
          ? context.slots.map((_, i) =>
              JSON.stringify({
                title: "Milestone " + (i + 1),
                task: "Read section " + (i + 1),
              }),
            )
          : context.question === "Stream cards"
            ? Array.from(
                { length: 5 },
                (_, i) =>
                  JSON.stringify({ q: "Prompt " + i, a: "Response " + i }) +
                  "\n",
              )
            : ["Here is ", "a study note."];
        res.setHeader("content-type", "text/event-stream");
        for (const value of content) {
          res.write(
            "data: " +
              JSON.stringify({ choices: [{ delta: { content: value } }] }) +
              "\n\n",
          );
          await new Promise((r) => setTimeout(r, 200));
        }
        res.end("data: [DONE]\n\n");
        return;
      }
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          choices: [{ message: { content: "**Test response**" } }],
        }),
      );
    })
    .listen(4459, "127.0.0.1");
  const server = spawn(process.execPath, ["backend/dist/server.js"], {
    env: {
      ...process.env,
      PORT: "4458",
      MONGODB_URI: uri,
      GROQ_API_KEY: "",
      AI_ENDPOINT: "http://127.0.0.1:4459",
      AI_MODEL: "check",
      AI_KEY: "",
      NODE_ENV: "test",
      SESSION_SECRET: "",
    },
    stdio: "inherit",
  });
  let browser, p;
  try {
    browser = await chromium.launch({ channel: "chrome" });
    p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    for (let i = 0; i < 120; i++) {
      try {
        await fetch("http://127.0.0.1:4458/api/me");
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    await p.goto("http://127.0.0.1:4458");
    const click = (t) => p.getByText(t, { exact: true }).first().click(),
      nav = (t) => p.locator("aside").getByText(t, { exact: true }).click();
    await click("Sign in");
    await click("Try the demo");
    await p.waitForSelector(".demo-notice");
    assert.equal(await p.locator(".milestone").count(), 3);
    await p.reload();
    await p.waitForSelector(".demo-notice");
    await nav("AI Tutor");
    await p
      .getByRole("button", { name: "Save flashcard", exact: true })
      .waitFor();
    await p.click("button.back");
    await click("Exit demo");
    await p.waitForSelector(".public-page");
    await click("Get started");
    await p.fill("[name=name]", "QA");
    await p.fill("[name=email]", "test@example.test");
    await p.fill("[name=password]", "test-only-1234");
    await click("Continue");
    await click("Skip setup");
    await click("Skip");
    await p.fill("[name=book]", "हिन्दी");
    await click("Create notebook");
    await click("Add session");
    await p.fill("[name=title]", "Read chapter");
    await click("Save event");
    await nav("Study Planner");

    await click("Build a plan");
    await p.fill(".builder textarea", "Plan weekly study");
    await click("Continue");
    await click("Auto schedule");
    await click("Build my plan");
    await click("Save plan");
    await p.waitForSelector(".week");
    await nav("Overview");
    console.log("created");
    for (const name of [
      "Study Planner",
      "Calendar",
      "My Sources",
      "Flashcards",
      "Practice Quizzes",
      "Revision Center",
      "Progress Analytics",
      "Wellbeing",
      "Notifications",
      "Settings",
      "Overview",
    ])
      await nav(name);
    await nav("AI Tutor");
    await p.waitForTimeout(400);
    await p.setViewportSize({ width: 375, height: 740 });
    assert.equal(await p.locator("aside").count(), 0);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Attach notes");
    await click("Text note");
    await p.fill("textarea[name=text]", "मेरी किताब");
    await click("Save");
    await p.fill(".composer textarea", "My question");
    await p.keyboard.press("Enter");
    await p.waitForSelector(".reply strong");
    assert.deepEqual(JSON.parse(received.messages.at(-1).content).sources, [
      "मेरी किताब",
    ]);
    await click("Save flashcard");
    await p.locator("dialog .primary").click();
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.click("button.back");
    await nav("Flashcards");
    await click("My question");
    await click("New flashcard");
    await p.fill("[name=q]", "question two");
    await p.fill("[name=a]", "answer two");
    await p.locator("dialog .primary").click();
    await nav("Practice Quizzes");
    await click("answer two");
    await click("Next question");
    await click("answer two");
    await click("Show score");
    await p.waitForTimeout(350);
    await p.reload();
    await nav("AI Tutor");
    await p.waitForSelector(".reply strong");
    await p.click("button.back");
    await p.setViewportSize({ width: 375, height: 740 });
    await p.click('button[aria-label="Toggle sidebar"]');
    await nav("AI Tutor");
    await p.waitForSelector(".reply strong");

    const shot = async (name) => {
      if (process.env.CAPTURE) {
        await p.waitForTimeout(350);
        await p.screenshot({ path: "screenshots/" + name + ".png" });
      }
    };
    await p.context().clearCookies();
    await p.setViewportSize({ width: 1366, height: 850 });
    await p.reload();
    await p.locator("#week").scrollIntoViewIfNeeded();
    await p.waitForTimeout(750);
    await shot("week");
    await click("Use this schedule");
    await p.fill("[name=name]", "QA Student");
    await p.fill("[name=email]", "flow@example.test");
    await p.fill("[name=password]", "strongPassword");
    await click("Continue");
    await click("An exam");
    await p.fill(".builder textarea", "Study algebra");
    await p.setInputFiles(".builder input[type=file]", {
      name: "topics.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Linear equations"),
    });
    await p.waitForSelector(".material");

    const pdfPage = await browser.newPage();
    await pdfPage.setContent("<p>Graphs and equations</p>");
    const pdf = await pdfPage.pdf();
    await pdfPage.close();
    await p.setInputFiles(".builder input[type=file]", {
      name: "math.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await p.locator(".material").nth(1).waitFor();
    await shot("setup");
    await p.locator(".builder .primary").click();
    await p.waitForSelector(".methods button[aria-pressed=true]");
    assert.equal(await p.locator(".day-pick [aria-pressed=true]").count(), 3);
    await click("Build my plan");
    await p.waitForSelector(".preview-line");
    await p.waitForSelector(".draft-item");
    assert.equal(await p.locator(".draft-item").count(), 3);
    assert.match(
      JSON.parse(received.messages.at(-1).content).question,
      /Exam preparation/,
    );
    assert.deepEqual(JSON.parse(received.messages.at(-1).content).sources, [
      "Linear equations",
      "Graphs and equations",
    ]);
    await p.locator(".draft-item textarea").first().fill("Solve the exercises");
    await click("Save plan");
    await click("Next");
    await click("Next");
    await p.waitForSelector(".tour-card");
    await shot("tour");
    await click("Back");
    await click("Next");
    await p.setViewportSize({ width: 375, height: 740 });
    await shot("tour-mobile");
    await click("Next");
    await click("Next");
    await click("Finish");
    await p.setViewportSize({ width: 1366, height: 850 });
    await p.waitForSelector(".roadmap");
    await shot("overview");
    await click("Edit goal");
    await p.fill("[name=goal]", "Prepare for algebra");
    await click("Save goal");
    await click("Add task");
    await p.fill("[name=title]", "Draw graphs");
    await p.fill("textarea[name=task]", "Plot two curves");
    await p.fill("input[name=d]", "2035-03-24");
    await click("Save event");
    assert.equal(await p.locator(".milestone").count(), 4);
    await p.locator(".milestone .grow").first().click();
    await p.fill("textarea[name=task]", "Complete exercises");
    await click("Save event");
    await p.locator(".milestone button").first().click();
    await nav("AI Tutor");
    await shot("workspace");
    await click("Flashcards");
    await p.fill(".builder textarea", "Stream cards");
    await click("Generate");
    await click("Save cards");
    await p.waitForSelector(".flip");
    await nav("My Sources");
    await click("Draft a note");
    await p.fill(".builder textarea", "Stream note");
    await click("Generate");
    await click("Save note");
    await p.waitForTimeout(400);
    await p.reload();
    await nav("Overview");
    await p.waitForSelector(".milestone .complete");
    assert.equal(await p.locator(".tour-dialog").count(), 0);
    assert.equal(
      await p.locator(".milestone .grow span").first().innerText(),
      "Complete exercises",
    );

    await p.setViewportSize({ width: 375, height: 740 });
    await click("Build a plan");
    await p.fill(".builder textarea", "Manual plan");
    await p.locator(".builder .primary").click();
    await click("Manual");
    await click("Start editing");
    await p.locator(".draft-item textarea").first().fill("Manual task");
    assert(
      await p.evaluate(
        () =>
          document.querySelector(".build-dialog").scrollWidth <=
          document.querySelector(".build-dialog").clientWidth,
      ),
    );
    await click("Save plan");
    await p.waitForSelector(".week");
    assert.equal(await p.locator(".roadmap details").count(), 2);
    assert.equal(errors.length, 0);
    console.log("passed");
  } catch (e) {
    console.error(e);
    if (p) console.log((await p.locator("body").innerText()).slice(-460));
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.kill();
    provider.close();
    await mongo.db(dbName).dropDatabase();
    await mongo.close();
  }
})();
