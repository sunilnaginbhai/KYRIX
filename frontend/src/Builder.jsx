import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Upload,
  Trash2,
  X,
  LoaderCircle,
  Plus,
} from "lucide-react";
import { api } from "./api";
import {
  generateContent,
  readSource,
  storeSource,
  localDate,
  buildSlots,
  localRoadmap,
  readable,
} from "./generation";

export function Builder({ data, subject, kind, first, close, commit }) {
  const plan = kind === "plan",
    card = kind === "cards";
  const [name, setName] = useState(data.notebooks[subject] || "");
  const [goal, setGoal] = useState("");
  const [uploads, setUploads] = useState([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [ai, setAi] = useState(null);
  const [mode, setMode] = useState("ai");
  const [rows, setRows] = useState([]);
  const [text, setText] = useState("");
  const [useSources, setUseSources] = useState(true);
  const [config, setConfig] = useState({
    start: localDate(new Date()),
    at: data.start,
    days: data.days,
    duration: +data.duration,
    weeks: 1,
    priority: data.priority || "Balanced",
  });
  const controller = useRef(null);
  const completed = useRef(new Map());
  useEffect(() => {
    api("/capabilities")
      .then((r) => {
        setAi(r.ai);
        if (!r.ai) setMode(plan ? "local" : "manual");
      })
      .catch(() => {
        setAi(false);
        setMode(plan ? "local" : "manual");
      });
    return () => controller.current?.abort();
  }, []);
  const book = name.trim() || goal.trim().split("\n")[0].slice(0, 60);
  const bookIndex = data.notebooks.findIndex(
    (n) => n.toLocaleLowerCase() === book.toLocaleLowerCase(),
  );
  const existing = data.files.filter(
    (f) => f.s === bookIndex && !f.off && readable(f),
  );
  const materials = [...uploads, ...(useSources ? existing : [])].slice(0, 4);
  const slots = buildSlots(config, data.events);
  const patch = (v) => setConfig((prev) => ({ ...prev, ...v }));
  function change(i, v) {
    setRows((a) => a.map((r, j) => (j === i ? { ...r, ...v } : r)));
  }
  async function attach(list) {
    setError("");
    if (uploads.length + list.length > 4)
      return setError("Choose up to four materials.");
    try {
      for (const file of list) {
        setBusy("Reading " + file.name);
        const body = await readSource(file);
        if (!body)
          throw Error(
            "No readable text in " +
              file.name +
              ". Choose a text PDF, TXT or Markdown file.",
          );
        setUploads((a) => [...a, { file, body, name: file.name }]);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  async function build() {
    setError("");
    if (!goal.trim()) return setError("Describe what you’d like to create.");
    if (plan && !slots.length)
      return setError("Choose an available day or an earlier start time.");
    setRows([]);
    setText("");
    const timed = (list) =>
      list.map((row, i) => ({ ...(plan ? slots[i] : {}), ...row }));
    if (mode === "manual") {
      if (plan)
        setRows(timed([{ title: goal.trim().slice(0, 240), task: "" }]));
      else if (card) setRows([{ q: goal, a: "" }]);
      else setText(goal);
      setStep(2);
      return;
    }
    if (mode === "local") {
      setRows(
        timed(localRoadmap(goal, materials, slots.length, config.priority)),
      );
      setStep(2);
      return;
    }
    const abort = new AbortController();
    controller.current = abort;
    setBusy(
      plan
        ? "Building your roadmap"
        : card
          ? "Writing flashcards"
          : "Writing your note",
    );
    try {
      await generateContent(
        {
          kind,
          question:
            plan && config.priority !== "Balanced"
              ? goal + "\nStudy focus: " + config.priority
              : goal,
          subject: book,
          slots: plan ? slots : [],
          language: data.language?.slice(0, 120),
          sources: materials.map((f) => f.body.slice(0, 3000)),
        },
        ({ items, text }) => {
          setRows(plan ? timed(items) : items);
          setText(text);
        },
        abort.signal,
      );
      setStep(2);
    } catch (e) {
      if (!abort.signal.aborted) setError(e.message);
    } finally {
      setBusy("");
      controller.current = null;
    }
  }
  async function finish() {
    setError("");
    if (
      kind === "note"
        ? !text.trim()
        : !rows.length ||
          rows.some((r) =>
            plan ? !r.title.trim() : !r.q.trim() || !r.a.trim(),
          )
    )
      return setError("Complete each item before saving.");
    if (plan) {
      const all = [...data.events.filter((e) => e.status !== "Skipped")];
      for (const r of rows) {
        const from = new Date(r.d + "T" + r.t);
        const end = from.getTime() + r.len * 60000;
        if (
          !r.d ||
          !r.t ||
          !Number.isFinite(+from) ||
          r.len < 5 ||
          r.len > 240 ||
          from.getHours() * 60 + from.getMinutes() + Number(r.len) > 1440
        )
          return setError("Check your dates, times and session lengths.");
        if (
          all.some((e) => {
            const start = +new Date(e.d + "T" + e.t);
            return start < end && start + e.len * 60000 > +from;
          })
        )
          return setError(
            "A session overlaps another event on " +
              r.d +
              ". Choose another time.",
          );
        all.push(r);
      }
    }
    try {
      setBusy("Saving your work");
      const files = [];
      for (const { file, body } of uploads) {
        if (!completed.current.has(file))
          completed.current.set(file, await storeSource(file, body));
        files.push(completed.current.get(file));
      }
      commit({ book, goal, rows, text, files, kind, config });
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  }
  const title = plan ? "Study plan" : card ? "Flashcards" : "Study note";
  useLayoutEffect(() => {
    const dialog = document.querySelector(".build-dialog");
    if (dialog) dialog.scrollTop = 0;
  }, [step, !!controller.current]);
  const generating = !!controller.current;
  const weekday = (i) =>
    new Date(2023, 0, i + 1).toLocaleDateString(undefined, {
      weekday: "short",
    });
  return (
    <div className="builder" aria-busy={!!busy}>
      <div className="line">
        <div className="row">
          <img width="34" src="/kyrix.svg" alt="" />
          <b>{first ? "Welcome to KYRIX" : title}</b>
        </div>
        <button
          className="flat"
          disabled={!!busy}
          aria-label={first ? "Skip setup" : "Close"}
          onClick={close}
        >
          {first ? "Skip setup" : <X />}
        </button>
      </div>
      <div className="step-meter">
        {(plan
          ? ["Goal", "Availability", "Review"]
          : ["Describe", "Review"]
        ).map((x, i) => (
          <span className={step === 2 || i <= step ? "reached" : ""} key={x}>
            {x}
          </span>
        ))}
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          setError("");
          if (step === 2) finish();
          else if (plan && step === 0) {
            if (!goal.trim()) return setError("Enter your learning goal.");
            setStep(1);
          } else build();
        }}
      >
        {generating ? (
          <section className="stack generating">
            <h2 className="row">
              <LoaderCircle className="spin" />
              {busy}
            </h2>
            {kind !== "note" && (
              <progress max={plan ? slots.length : 5} value={rows.length} />
            )}
            <div role="status">
              {kind === "note"
                ? text.length + " characters"
                : rows.length + " of " + (plan ? slots.length : 5) + " ready"}
            </div>
            <div
              className="live-preview"
              ref={(el) => {
                if (el) el.scrollTop = el.scrollHeight;
              }}
            >
              {text ||
                rows.map((r, i) => (
                  <div className="preview-line" key={i}>
                    <Check />
                    {r.title || r.q}
                  </div>
                ))}
            </div>
            <button type="button" onClick={() => controller.current?.abort()}>
              Stop generating
            </button>
          </section>
        ) : (
          <>
            {step === 0 && (
              <section className="stack reveal-panel">
                <h2>
                  {first
                    ? "Build your first study plan"
                    : plan
                      ? "What do you want to learn?"
                      : card
                        ? "What are you revising?"
                        : "What should your note cover?"}
                </h2>
                <label>
                  {plan && first
                    ? "What topic will you study first?"
                    : plan
                      ? "Learning goal"
                      : "Topic or instructions"}
                  <textarea
                    autoFocus
                    required
                    maxLength={2500}
                    dir="auto"
                    value={goal}
                    placeholder={
                      plan
                        ? "What do you need to learn, and by when?"
                        : "Enter a topic and any instructions."
                    }
                    onChange={(e) => setGoal(e.target.value)}
                  />
                </label>
                {first && (
                  <fieldset className="focus-choice">
                    <legend>What are you preparing for?</legend>
                    {["Balanced", "Exam preparation", "Revision"].map(
                      (priority, i) => (
                        <button
                          type="button"
                          key={priority}
                          aria-pressed={config.priority === priority}
                          onClick={() => patch({ priority })}
                        >
                          {["Weekly classes", "An exam", "Revision"][i]}
                        </button>
                      ),
                    )}
                  </fieldset>
                )}
                {plan && (
                  <label>
                    Notebook
                    <input
                      list="book-list"
                      value={name}
                      maxLength={120}
                      placeholder="Use my goal as the title"
                      onChange={(e) => setName(e.target.value)}
                    />
                    <datalist id="book-list">
                      {data.notebooks.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </datalist>
                  </label>
                )}
                {plan && (
                  <label className="upload-slot">
                    <Upload />
                    Add study materials{" "}
                    <small>Optional · PDF, TXT or Markdown · 10 MB each</small>
                    <input
                      type="file"
                      disabled={!!busy}
                      accept=".pdf,.txt,.md"
                      multiple
                      onChange={(e) => {
                        attach(Array.from(e.target.files));
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
                {uploads.map((u, i) => (
                  <div className="line material" key={i}>
                    <span>{u.name}</span>
                    <button
                      type="button"
                      className="flat"
                      aria-label="Remove material"
                      onClick={() =>
                        setUploads((a) => a.filter((_, j) => j !== i))
                      }
                    >
                      <X />
                    </button>
                  </div>
                ))}
                {existing.length > 0 && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={useSources}
                      onChange={(e) => setUseSources(e.target.checked)}
                    />
                    Use selected notebook materials
                  </label>
                )}
              </section>
            )}
            {step === 1 && (
              <section className="stack reveal-panel">
                <h2>When can you study?</h2>
                <div className="fields">
                  <label>
                    Start date
                    <input
                      required
                      type="date"
                      min={localDate(new Date())}
                      value={config.start}
                      onChange={(e) => patch({ start: e.target.value })}
                    />
                  </label>
                  <label>
                    Preferred time
                    <input
                      required
                      type="time"
                      value={config.at}
                      onChange={(e) => patch({ at: e.target.value })}
                    />
                  </label>
                </div>
                <div className="fields">
                  <label>
                    Plan length
                    <select
                      value={config.weeks}
                      onChange={(e) => patch({ weeks: +e.target.value })}
                    >
                      <option value="1">One week</option>
                      <option value="2">Two weeks</option>
                    </select>
                  </label>
                  <label>
                    Minutes per session
                    <input
                      required
                      type="number"
                      min="5"
                      max="240"
                      value={config.duration}
                      onChange={(e) => patch({ duration: e.target.value })}
                    />
                  </label>
                </div>
                <div className="day-pick">
                  {Array.from({ length: 7 }, (_, j) => {
                    const i = (j + (data.week === "Monday" ? 1 : 0)) % 7;
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={config.days.includes(i)}
                        onClick={() =>
                          patch({
                            days: config.days.includes(i)
                              ? config.days.filter((x) => x !== i)
                              : [...config.days, i],
                          })
                        }
                      >
                        {weekday(i)}
                      </button>
                    );
                  })}
                </div>
                <small>
                  {slots.length} available sessions. Existing events are kept.
                  Start times shift to avoid overlaps.
                </small>
              </section>
            )}
            {step === (plan ? 1 : 0) && (
              <>
                <div className="methods">
                  {[
                    ["ai", "Create with AI"],
                    ...(plan ? [["local", "Auto schedule"]] : []),
                    ["manual", "Manual"],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      disabled={id === "ai" && !ai}
                      aria-pressed={mode === id}
                      onClick={() => {
                        setMode(id);
                        setError("");
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <small>
                  {ai === false ? "AI is offline. " : ""}
                  {mode === "ai"
                    ? "AI uses your prompt and up to four selected excerpts."
                    : mode === "local"
                      ? "Use your goal and topic headings without AI."
                      : "Start with one item. Add more as you go."}
                </small>
              </>
            )}
            {step === 2 && (
              <section className="stack reveal-panel">
                <h2>
                  {plan
                    ? "Review your roadmap"
                    : card
                      ? "Review your flashcards"
                      : "Edit your note"}
                </h2>
                {kind === "note" ? (
                  <textarea
                    aria-label="Note"
                    className="note-preview"
                    required
                    maxLength={20000}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                ) : (
                  rows.map((r, i) => (
                    <div key={i} className="draft-item stack">
                      <div className="line">
                        <b>
                          {plan ? "Session" : "Card"} {i + 1}
                        </b>
                        <button
                          type="button"
                          className="flat"
                          disabled={rows.length === 1}
                          aria-label="Remove item"
                          onClick={() =>
                            setRows((a) => a.filter((_, j) => j !== i))
                          }
                        >
                          <Trash2 />
                        </button>
                      </div>
                      {plan ? (
                        <>
                          <label>
                            Milestone
                            <input
                              required
                              maxLength={240}
                              value={r.title}
                              onChange={(e) =>
                                change(i, { title: e.target.value })
                              }
                            />
                          </label>
                          <label>
                            Task
                            <textarea
                              maxLength={1500}
                              value={r.task}
                              onChange={(e) =>
                                change(i, { task: e.target.value })
                              }
                            />
                          </label>
                          <div className="fields">
                            <label>
                              Date
                              <input
                                required
                                type="date"
                                value={r.d}
                                onChange={(e) =>
                                  change(i, { d: e.target.value })
                                }
                              />
                            </label>
                            <label>
                              Time
                              <input
                                required
                                type="time"
                                value={r.t}
                                onChange={(e) =>
                                  change(i, { t: e.target.value })
                                }
                              />
                            </label>
                            <label>
                              Minutes
                              <input
                                required
                                type="number"
                                min="5"
                                max="240"
                                value={r.len}
                                onChange={(e) =>
                                  change(i, { len: e.target.value })
                                }
                              />
                            </label>
                          </div>
                        </>
                      ) : (
                        <>
                          <label>
                            Question
                            <input
                              required
                              value={r.q}
                              onChange={(e) => change(i, { q: e.target.value })}
                            />
                          </label>
                          <label>
                            Answer
                            <textarea
                              required
                              value={r.a}
                              onChange={(e) => change(i, { a: e.target.value })}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  ))
                )}
                {kind !== "note" && (
                  <button
                    type="button"
                    onClick={() => {
                      const slot =
                        buildSlots(config, [...data.events, ...rows]).at(0) ||
                        slots.find(
                          (x) => !rows.some((y) => y.d === x.d && y.t === x.t),
                        );
                      setRows([
                        ...rows,
                        plan
                          ? { ...(slot || slots[0]), title: "", task: "" }
                          : { q: "", a: "" },
                      ]);
                    }}
                  >
                    <Plus />
                    {plan ? "Add session" : "Add card"}
                  </button>
                )}
              </section>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="line build-actions">
              {step > 0 ? (
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => {
                    setError("");
                    setStep(step === 2 && !plan ? 0 : step - 1);
                  }}
                >
                  <ArrowLeft />
                  Back
                </button>
              ) : (
                <span />
              )}
              <button className="primary" disabled={!!busy || ai === null}>
                {busy ||
                  (step === 2
                    ? plan
                      ? "Save plan"
                      : card
                        ? "Save cards"
                        : "Save note"
                    : step === 0 && plan
                      ? "Continue"
                      : mode === "manual"
                        ? "Start editing"
                        : plan
                          ? "Build my plan"
                          : "Generate")}
                <ArrowRight />
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
