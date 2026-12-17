import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, ArrowLeft } from "lucide-react";

export function panel(render, done, style = "build-dialog") {
  const dialog = document.createElement("dialog");
  dialog.className = style;
  dialog.setAttribute(
    "aria-label",
    style === "tour-dialog" ? "KYRIX feature tour" : "Create study content",
  );
  document.body.append(dialog);
  const root = createRoot(dialog);
  function close(value) {
    if (!dialog.isConnected) return;
    dialog.close();
    root.unmount();
    dialog.remove();
    done(value);
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    if (!dialog.querySelector('[aria-busy="true"]')) close();
  };
  dialog.showModal();
  root.render(render(close));
}

const steps = [
  [
    "Study Planner",
    "Plan your week",
    "Build a plan or add sessions yourself. Tap a session to change its task or time.",
  ],
  [
    "My Sources",
    "Keep your materials together",
    "Add notes or upload a file. Choose which sources to share with the tutor.",
  ],
  [
    "AI Tutor",
    "Ask the tutor",
    "Choose a notebook, ask a question and save answers as flashcards.",
  ],
  [
    "Flashcards",
    "Practise what you’ve learned",
    "Write your own cards or generate a set from a prompt. Two distinct answers unlock a practice quiz.",
  ],
  [
    "Progress Analytics",
    "See where your time goes",
    "Mark sessions done as you study. Check your study time, quiz results and progress by subject here.",
  ],
];
export function Tour({ close }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [label, title, body] = steps[index];
  const card = useRef(null);
  useLayoutEffect(() => {
    document.body.classList.add("touring");
    const target = document.querySelector(
      'aside button[aria-label="' + label + '"]',
    );
    if (!target) return;
    function measure() {
      const rail = target.closest("aside");
      rail.scrollTop = target.offsetTop - Math.min(innerHeight * 0.32, 250);
      const { x, y, width, height } = target.getBoundingClientRect();
      const w = Math.min(356, innerWidth - 28),
        h = card.current.offsetHeight;
      const side = innerWidth > 650;
      const top = side
        ? y - 30
        : y + height + 20 + h < innerHeight
          ? y + height + 18
          : y - 18 - h;
      setRect({
        x,
        y,
        width,
        height,
        top: Math.max(10, Math.min(innerHeight - h - 10, top)),
        left: side ? x + width + 32 : 14,
        w,
      });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card.current);
    observer.observe(target);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      document.body.classList.remove("touring");
    };
  }, [label]);
  useEffect(() => {
    card.current.querySelector(".primary").focus();
  }, [index]);
  return (
    <>
      {rect && (
        <div
          className="spotlight"
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}
      <section
        ref={card}
        className="tour-card stack"
        style={
          rect
            ? { left: rect.left, top: rect.top, width: rect.w }
            : { visibility: "hidden" }
        }
        aria-live="polite"
      >
        <div className="line">
          <small>
            {index + 1} of {steps.length}
          </small>
          <button className="flat" onClick={() => close()}>
            Skip
          </button>
        </div>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="line">
          <button disabled={!index} onClick={() => setIndex(index - 1)}>
            <ArrowLeft />
            Back
          </button>
          <button
            className="primary"
            onClick={() =>
              index === steps.length - 1 ? close() : setIndex(index + 1)
            }
          >
            {index === steps.length - 1 ? "Finish" : "Next"}
            <ArrowRight />
          </button>
        </div>
      </section>
    </>
  );
}
