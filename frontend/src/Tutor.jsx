import React, { useState, useRef, useEffect } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Copy,
  Layers,
  Trash2,
  Paperclip,
  Plus,
  Check,
  RotateCcw,
  CircleHelp,
  ListOrdered,
  LoaderCircle,
} from "lucide-react";
import { generateContent, readable } from "./generation";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  NotebookPen,
  PanelLeft,
  Square,
  X,
  MessageSquare,
} from "lucide-react";
import "./tutor.css";

const prompts = [
  ["Explain a concept", "Explain this concept step by step: "],
  ["Quiz me", "Ask me one practice question at a time about "],
  [
    "Solve a problem",
    "Help me solve this problem without giving away the answer: ",
  ],
];
function Answer({ message, onSave, onRetry }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="exchange">
      <div className="question" dir="auto">
        {message.q}
      </div>
      <div className="reply" dir="auto">
        <Markdown
          remarkPlugins={[remarkGfm]}
          skipHtml
          components={{
            img: () => null,
            a: ({ href, children }) => (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ),
          }}
        >
          {message.a}
        </Markdown>
      </div>
      <div className="answer-tools row">
        <button
          className="flat"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(message.a);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            } catch {
              window.prompt("Copy answer", message.a);
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy"}
        </button>
        <button className="flat" onClick={() => onSave(message)}>
          <Layers />
          Save flashcard
        </button>
        {onRetry && (
          <button className="flat" onClick={() => onRetry(message.q)}>
            <RotateCcw />
            Ask again
          </button>
        )}
      </div>
    </section>
  );
}
export default function Tutor({
  data,
  demo,
  books,
  subject,
  bookColor,
  onBack,
  onSelect,
  onNew,
  onSources,
  onSave,
  onBuild,
  onChange,
}) {
  const [mobile, setMobile] = useState(() => innerWidth <= 850);
  const [side, setSide] = useState(() => innerWidth > 850);
  const [partial, setPartial] = useState("");
  const abort = useRef(null);
  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    const query = matchMedia("(max-width: 850px)");
    const resize = () => {
      setSide(!query.matches);
      setMobile(query.matches);
    };
    const escape = (e) => {
      if (query.matches && e.key === "Escape") setSide(false);
    };
    query.addEventListener("change", resize);
    document.addEventListener("keydown", escape);
    return () => {
      query.removeEventListener("change", resize);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const input = useRef(null),
    thread = useRef(null);
  const messages = data.chat.filter((m) => m.s === subject);
  const sources = data.files
    .filter((f) => f.s === subject && !f.off && readable(f))
    .slice(0, 4);
  useEffect(() => {
    if (messages.length || pending || error)
      thread.current.scrollTop = thread.current.scrollHeight;
    else thread.current.scrollTop = 0;
  }, [messages.length, pending, subject, error, partial]);

  useEffect(() => {
    if (!mobile || !window.visualViewport) return;
    const vp = window.visualViewport;
    const shell = thread.current.closest(".tutor-shell");
    function fit() {
      if (vp.scale !== 1) return;
      shell.style.setProperty("--screen", vp.height + "px");
      shell.style.setProperty("--top", vp.offsetTop + "px");
    }
    fit();
    vp.addEventListener("resize", fit);
    vp.addEventListener("scroll", fit);
    return () => {
      vp.removeEventListener("resize", fit);
      vp.removeEventListener("scroll", fit);
      shell.style.removeProperty("--screen");
      shell.style.removeProperty("--top");
    };
  }, [mobile]);
  function fill(text) {
    setDraft(text);
    input.current.focus();
  }
  async function send() {
    const q = draft.trim();
    if (!q || pending) return;
    setPending(q);
    setPartial("");
    abort.current = new AbortController();
    setDraft("");
    setError("");
    try {
      const result = await generateContent(
        {
          kind: "chat",
          question: q,
          subject: books[subject] || "",
          language: data.language?.slice(0, 120),
          sources: sources.map((f) => f.body.slice(0, 3000)),
          history: messages
            .slice(-5)
            .map((m) => ({ q: m.q.slice(0, 2000), a: m.a.slice(0, 4000) })),
        },
        ({ text }) => setPartial(text),
        abort.current.signal,
      );
      data.chat.push({ s: subject, q, a: result.text });
      onChange();
    } catch (e) {
      if (!abort.current?.signal.aborted) setError(e.message);
      setDraft(q);
    } finally {
      abort.current = null;
      setPending("");
      setPartial("");
      input.current?.focus();
    }
  }

  function choose(i) {
    if (pending) return;
    setError("");
    setDraft("");
    onSelect(i);
    if (innerWidth <= 850) setSide(false);
  }
  function build(which) {
    if (innerWidth <= 850) setSide(false);
    onBuild(which);
  }
  return (
    <div className={"tutor-shell " + (side ? "with-rail" : "")}>
      {side && (
        <>
          <button
            className="rail-scrim"
            aria-label="Close notebook drawer"
            onClick={() => setSide(false)}
          />
          <nav className="tutor-rail" aria-label="Tutor workspace">
            <div className="line">
              <button className="flat brand" onClick={onBack}>
                <img src="/kyrix.svg" alt="" />
                KYRIX
              </button>
              <button
                className="flat"
                aria-label="Hide notebooks"
                onClick={() => setSide(false)}
              >
                <X />
              </button>
            </div>
            <button
              disabled={!!pending}
              onClick={() => {
                if (mobile) setSide(false);
                onNew();
              }}
            >
              <Plus />
              New notebook
            </button>
            <small>Conversations</small>
            {[-1, ...books.map((_, i) => i)].map((i) => (
              <button
                key={i}
                className={i === subject ? "on" : "flat"}
                disabled={!!pending}
                onClick={() => choose(i)}
              >
                {i < 0 ? (
                  <MessageSquare />
                ) : (
                  <BookOpen
                    className="book-icon"
                    style={{ backgroundColor: bookColor(i) }}
                  />
                )}
                <span>{books[i] || "General chat"}</span>
              </button>
            ))}
            <small>Create</small>
            <button
              className="flat"
              disabled={!!pending}
              onClick={() => build("plan")}
            >
              <CalendarDays />
              Study plan
            </button>
            <button
              className="flat"
              disabled={!!pending}
              onClick={() => build("note")}
            >
              <NotebookPen />
              Study note
            </button>
            <button
              className="flat"
              disabled={!!pending}
              onClick={() => build("cards")}
            >
              <Layers />
              Flashcards
            </button>
            {subject >= 0 && (
              <>
                <small>Attached materials</small>
                {sources.map((file, i) => (
                  <button
                    key={i}
                    disabled={!!pending}
                    className="flat"
                    onClick={() => {
                      if (mobile) setSide(false);
                      onSources();
                    }}
                  >
                    <Paperclip />
                    <span>{file.name}</span>
                  </button>
                ))}
                <button
                  className="flat blue"
                  disabled={!!pending}
                  onClick={() => {
                    if (mobile) setSide(false);
                    onSources();
                  }}
                >
                  <Plus />
                  Manage sources
                </button>
              </>
            )}
          </nav>
        </>
      )}
      <div className="tutor" inert={mobile && side}>
        <header>
          <div className="row">
            <button
              className="flat back"
              onClick={onBack}
              aria-label="Back to dashboard"
            >
              <ArrowLeft />
            </button>
            {!side && !mobile && (
              <button
                className="flat"
                aria-label="Show notebooks"
                onClick={() => setSide(true)}
              >
                <PanelLeft />
              </button>
            )}
            {!mobile && <b>AI Tutor</b>}
          </div>
          {mobile ? (
            <button
              className="phone-thread flat"
              aria-label="Show notebooks"
              onClick={() => setSide(true)}
            >
              <span>
                <b>AI Tutor</b>
                <small dir="auto">{books[subject] || "General chat"}</small>
              </span>
              <ChevronDown />
            </button>
          ) : (
            <div className="row notebook-select">
              <BookOpen aria-hidden="true" />
              <select
                aria-label="Notebook"
                value={subject}
                disabled={!!pending}
                onChange={(e) => {
                  setError("");
                  setDraft("");
                  onSelect(Number(e.target.value));
                }}
              >
                <option value={-1}>General chat</option>
                {books.map((name, i) => (
                  <option value={i} key={i}>
                    {name}
                  </option>
                ))}
              </select>
              <button
                className="flat"
                title="New notebook"
                aria-label="New notebook"
                disabled={!!pending}
                onClick={onNew}
              >
                <Plus />
              </button>
            </div>
          )}
          <button
            className="flat clear"
            disabled={demo || !!pending || !messages.length}
            aria-label="Clear conversation"
            title="Clear conversation"
            onClick={() => {
              if (confirm("Clear this conversation?")) {
                data.chat = data.chat.filter((m) => m.s !== subject);
                onChange();
              }
            }}
          >
            <Trash2 />
            <span>Clear chat</span>
          </button>
        </header>
        <div
          className="thread"
          ref={thread}
          role="log"
          aria-label="Conversation"
        >
          <div className="reading">
            {!messages.length && !pending && (
              <div className="welcome">
                <img src="/kyrix.svg" alt="" width="70" height="60" />
                <h1>
                  {demo ? "Explore the sample tutor" : "What’s your question?"}
                </h1>
                <p>
                  {demo ? (
                    "Read the sample conversation and save an answer as a flashcard."
                  ) : subject < 0 ? (
                    "Type a question or open a notebook to use your notes."
                  ) : (
                    <>
                      Use your <strong dir="auto">{books[subject]}</strong>{" "}
                      notes or start with a question.
                    </>
                  )}
                </p>
                {demo ? (
                  <button className="sample-link" onClick={() => choose(0)}>
                    Open {books[0]}
                  </button>
                ) : (
                  <div className="starter-list">
                    {prompts.map(([label, prefix], i) => (
                      <button key={label} onClick={() => fill(prefix)}>
                        {i === 0 ? (
                          <BookOpen />
                        ) : i === 1 ? (
                          <CircleHelp />
                        ) : (
                          <ListOrdered />
                        )}
                        {label}
                        {mobile && <ChevronRight />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {messages.map((m, i) => (
              <Answer
                key={i}
                message={m}
                onSave={onSave}
                onRetry={demo ? null : fill}
              />
            ))}
            {pending && (
              <section className="exchange">
                <div className="question" dir="auto">
                  {pending}
                </div>
                <p className="row">
                  <LoaderCircle className="spin" />
                  Thinking…
                </p>
              </section>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
        {demo ? (
          <div className="composer demo-tutor-note">
            Demo conversation · Sign in to your own account to ask new
            questions.
          </div>
        ) : (
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <div className="writing">
              <textarea
                ref={input}
                dir="auto"
                placeholder="Ask a question…"
                aria-label="Message AI Tutor"
                maxLength={4000}
                rows={2}
                value={draft}
                readOnly={!!pending}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    !matchMedia("(pointer: coarse)").matches
                  ) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <div className="line">
                <button
                  className="flat"
                  type="button"
                  disabled={!!pending}
                  onClick={() => {
                    if (mobile) setSide(false);
                    onSources();
                  }}
                >
                  <Paperclip />
                  {sources.length
                    ? sources.length + " attached"
                    : "Attach notes"}
                </button>
                {pending ? (
                  <button
                    className="primary send"
                    type="button"
                    aria-label="Stop generating"
                    onClick={() => abort.current?.abort()}
                  >
                    <Square />
                  </button>
                ) : (
                  <button
                    className="primary send"
                    aria-label="Send message"
                    disabled={!draft.trim() || !!pending}
                  >
                    <ArrowUp />
                  </button>
                )}
              </div>
            </div>
            <small>
              {sources.length
                ? "The tutor can read your selected excerpts."
                : "Check answers against your notes."}
            </small>
          </form>
        )}
      </div>
    </div>
  );
}
