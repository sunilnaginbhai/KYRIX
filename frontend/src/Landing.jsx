import React, { useState, useEffect, useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Layers,
  MessagesSquare,
  Clock,
  Plus,
} from "lucide-react";
import { landscape } from "./Valley";
import "./landing.css";

const features = [
  [
    BookOpen,
    "Collect your notes",
    "Keep notes and PDFs together in a notebook for each subject.",
  ],
  [
    CalendarDays,
    "Make a study plan",
    "Choose your study days. Edit the tasks and times before you save.",
  ],
  [
    MessagesSquare,
    "Get help with a topic",
    "Ask the tutor to explain a tricky concept using your notes.",
  ],
  [
    Layers,
    "Test your recall",
    "Turn an answer into a flashcard, then quiz yourself.",
  ],
];
const questions = [
  [
    "Can I use Kivli without AI?",
    "Yes. Make notes and flashcards by hand, or use Auto schedule to plan from your goal and topic headings.",
  ],
  [
    "Which files work with the tutor?",
    "Use notes, TXT, Markdown or a PDF with selectable text. You can upload files up to 10 MB each. Scanned pages need text recognition before you upload them.",
  ],
  [
    "What gets shared with AI?",
    "The provider gets your prompt, subject, language and excerpts from up to four materials. The tutor also sends up to five recent exchanges. Manual work and Auto schedule stay out of AI requests.",
  ],
  [
    "Can I change a plan after saving it?",
    "Open the planner to adjust a session’s date, task or duration. You can also drag sessions to another day, add breaks or export an iCalendar file.",
  ],
];
export default function Landing({ auth }) {
  const [days, setDays] = useState([0, 2, 4]);
  const [minutes, setMinutes] = useState(45);
  const scenery = useMemo(() => ({ __html: landscape() }), []);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.08 },
    );
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  const start = () =>
    auth(1, { days: days.map((i) => (i + 1) % 7), duration: minutes });
  const total = days.length * minutes;
  return (
    <div className="public-page">
      <header>
        <a href="#home" className="brand">
          <img src="/kivli.svg" alt="" />
          Kivli
        </a>
        <nav>
          <a href="#how">How it works</a>
          <a href="#week">Study planner</a>
          <a href="#questions">FAQ</a>
        </nav>
        <div className="row">
          <button className="flat" onClick={() => auth(0)}>
            Sign in
          </button>
          <button className="primary" onClick={() => auth(1)}>
            Get started
          </button>
        </div>
      </header>
      <div className="hero valley" id="home">
        <div className="scenery" dangerouslySetInnerHTML={scenery} />
        <h1>
          Your study week,
          <br />
          <strong>planned.</strong>
        </h1>
        <p>
          Pick a goal and a few free hours. Kivli builds a schedule you can
          edit, one session at a time.
        </p>
        <div className="row cta">
          <button className="primary" onClick={() => auth(1)}>
            Plan my week <ArrowRight />
          </button>
        </div>
      </div>
      <section className="public-block reveal" id="how">
        <h2>How it works</h2>
        <div className="workflow">
          {features.map(([Icon, name, detail], i) => (
            <section key={name}>
              <Icon />
              <h3>{name}</h3>
              <p>{detail}</p>
            </section>
          ))}
        </div>
      </section>
      <section className="public-block reveal" id="week">
        <div>
          <h2>When can you study?</h2>
          <p>Tap your study days and set the length of each session.</p>
          <button disabled={!days.length} className="primary" onClick={start}>
            Use this schedule <ArrowUpRight />
          </button>
        </div>
        <div className="week-sample">
          <div className="line">
            <b>Weekly study time</b>
            <Clock />
          </div>
          <strong aria-live="polite" key={total}>
            {Math.floor(total / 60)}h {total % 60}m
          </strong>
          <div className="sample-days">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
              (name, i) => (
                <button
                  key={name}
                  aria-pressed={days.includes(i)}
                  onClick={() =>
                    setDays(
                      days.includes(i)
                        ? days.filter((j) => j !== i)
                        : [...days, i],
                    )
                  }
                >
                  <span
                    style={{ height: days.includes(i) ? minutes + "%" : "6%" }}
                  />
                  {name}
                </button>
              ),
            )}
          </div>
          <label>
            <span className="line">
              Session length <b>{minutes} min</b>
            </span>
            <input
              type="range"
              min="10"
              max="90"
              step="5"
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            />
          </label>
        </div>
      </section>
      <section className="public-block reveal faq" id="questions">
        <h2>Common questions</h2>
        <div>
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="public-block reveal">
        <img src="/kivli.svg" width="72" alt="" />
        <h2>Make your first plan</h2>
        <button className="primary" onClick={() => auth(1)}>
          Get started <ArrowRight />
        </button>
        <a href="#home">Back to top</a>
      </footer>
    </div>
  );
}
