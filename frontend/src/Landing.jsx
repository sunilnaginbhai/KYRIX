import React, { useState } from "react";
import desktopPreview from "./previews/desktop.webp";
import mobilePreview from "./previews/mobile.webp";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Layers,
  MessagesSquare,
  Plus,
  Menu,
  X,
  NotebookPen,
} from "lucide-react";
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
    "Can I use KYRIX without AI?",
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
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function Landing({ auth }) {
  const [days, setDays] = useState([0, 2, 4]);
  const [minutes, setMinutes] = useState(45);
  const [menu, setMenu] = useState(false);
  const total = days.length * minutes;
  const start = () =>
    auth(1, { days: days.map((i) => (i + 1) % 7), duration: minutes });
  const toggle = (i) =>
    setDays((current) =>
      current.includes(i) ? current.filter((d) => d !== i) : [...current, i],
    );
  return (
    <div className="public-page" id="home">
      <a className="skip-to" href="#week">
        Skip to planner
      </a>
      <header className="site-head">
        <a href="#home" className="brand">
          <img src="/kyrix.svg" alt="" />
          KYRIX
        </a>
        <nav
          id="landing-nav"
          aria-label="Main"
          className={menu ? "expanded" : ""}
          onClick={() => setMenu(false)}
        >
          <a href="#how">How it works</a>
          <a href="#week">Study planner</a>
          <a href="#questions">FAQ</a>
        </nav>
        <div className="row">
          <button className="flat" onClick={() => auth(0)}>
            Sign in
          </button>
          <button className="primary" onClick={() => auth(1)}>
            Get started <ArrowRight />
          </button>
          <button
            className="menu-toggle flat"
            aria-controls="landing-nav"
            aria-expanded={menu}
            aria-label={menu ? "Close navigation" : "Open navigation"}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main className="site-content">
        <section className="study-cover">
          <div className="cover-copy">
            <span className="section-label">
              <NotebookPen size={16} /> Study planner
            </span>
            <h1>
              Your study
              <br />
              week, <em>planned.</em>
            </h1>
            <p>
              Turn your notes and free hours into a study plan you can adjust,
              one session at a time.
            </p>
            <div className="cover-actions">
              <button
                className="primary"
                onClick={days.length ? start : () => auth(1)}
              >
                Plan my week <ArrowRight />
              </button>
              <a href="#how">
                How it works <ArrowDown size={16} />
              </a>
            </div>
          </div>
          <div className="paper-wrap">
            <section
              className="plan-sheet"
              id="week"
              aria-labelledby="planner-heading"
            >
              <div className="binding" aria-hidden="true">
                {weekdays.map((d) => (
                  <i key={d} />
                ))}
              </div>
              <div className="sheet-heading">
                <h2 id="planner-heading">Weekly planner</h2>
                <CalendarDays />
              </div>
              <div className="sheet-total">
                <span>Choose study days</span>
                <strong aria-live="polite" aria-atomic="true">
                  <span className="sr-only">Weekly study time </span>
                  {Math.floor(total / 60)}h {total % 60}m
                </strong>
              </div>
              <div
                className="day-chart"
                role="group"
                aria-label="Choose study days"
              >
                {weekdays.map((d, i) => (
                  <button
                    key={d}
                    aria-pressed={days.includes(i)}
                    onClick={() => toggle(i)}
                  >
                    <span className="track">
                      <span
                        className="bar-fill"
                        style={{
                          height: days.includes(i)
                            ? (minutes / 90) * 78 + 20 + "%"
                            : "4px",
                        }}
                      >
                        {days.includes(i) && <Check size={13} />}
                      </span>
                    </span>
                    <span>{d}</span>
                  </button>
                ))}
              </div>
              <label className="duration-control">
                <span>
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
              <button
                disabled={!days.length}
                className="use-schedule"
                onClick={start}
              >
                Use this schedule <ArrowRight size={16} />
              </button>
            </section>
          </div>
        </section>
        <section id="how" className="study-tools">
          <span className="section-label">How it works</span>
          <h2>Inside your study workspace</h2>
          <div className="workspace-previews">
            <figure>
              <img src={desktopPreview} width="1440" height="920" loading="lazy"
                alt="KYRIX dashboard with a biology study roadmap, upcoming sessions and daily progress." />
              <figcaption>Desktop overview</figcaption>
            </figure>
            <figure>
              <img src={mobilePreview} width="390" height="844" loading="lazy"
                alt="Phone planner showing the selected week and today's study sessions with times and tasks." />
              <figcaption>Mobile study planner</figcaption>
            </figure>
          </div>
          <div className="feature-grid">
            {features.map(([Icon, name, detail]) => (
              <section key={name}>
                <span className="feature-icon">
                  <Icon />
                </span>
                <h3>{name}</h3>
                <p>{detail}</p>
              </section>
            ))}
          </div>
        </section>
        <section className="study-faq" id="questions">
          <h2>
            Common <br />
            questions
          </h2>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={20} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="site-foot">
        <div>
          <h2>Make your first plan.</h2>
          <button onClick={() => auth(1)}>
            Get started <ArrowRight />
          </button>
        </div>
        <div>
          <span className="brand">KYRIX</span>
          <a href="#home">Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
