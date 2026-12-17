import Landing from "./Landing";
import { Tour, panel } from "./Panel";
import { Builder } from "./Builder";
import { readSource, storeSource } from "./generation";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
const Tutor = React.lazy(() => import("./Tutor"));
import { mount } from "./StudyView";
import { bind, paint } from "./StudyView";
import "./utilities.css";
import "./design.css";
import "./studio.css";
import "./phone.css";
import "./landing.css";
import { api, apiUrl } from "./api";

let root;
const pageRoutes = [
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
let routerNavigate = () => {},
  routerPath = "/";
const box = document.querySelector("dialog"),
  toast = document.getElementById("toast");
let account = false,
  version = 0,
  pending = Promise.resolve(),
  previous = "",
  failed = false;
function save() {
  if (!account) return;
  const snapshot = JSON.stringify(D);
  if (snapshot === previous) return;
  previous = snapshot;
  pending = pending
    .then(async () => {
      if (failed) return;
      const result = await api("/workspace", "PUT", {
        version,
        state: JSON.parse(snapshot),
      });
      version = result.version;
    })
    .catch((e) => {
      failed = true;
      msg("Changes unsaved. " + e.message);
    });
}
let signupPrefs = {};
let demo = false;
function enter(user) {
  account = true;
  demo = user.demo === true;
  version = user.version;

  D = {
    ...blank(),
    ...user.state,
    name: user.state?.name || user.name,
  };
  // Previous releases stored user notebooks after five reserved slots.
  if (!user.state?.notebooks) {
    const used = [
      ...new Set(
        [...D.events, ...D.files, ...D.chat, ...D.scores]
          .map((x) => x.s)
          .filter((i) => i >= 0 && i < 5),
      ),
    ].sort();
    const indexes = [...used, ...(D.extra || []).map((_, i) => 5 + i)];
    const legacy = [
      "Data Structures",
      "Database Management Systems",
      "Digital Fundamentals",
      "Discrete Mathematics",
      "Object-Oriented Programming",
    ];
    D.notebooks = indexes.map((i) => (i < 5 ? legacy[i] : D.extra[i - 5]));
    for (const item of [...D.events, ...D.files, ...D.chat, ...D.scores])
      item.s = indexes.indexOf(item.s);
    D.hard = Math.max(0, indexes.indexOf(+D.hard));
    D.messages = [];
    if (user.state) D.alerts = [0, 1, 2];
    delete D.extra;
  }
  subjects = D.notebooks;
  if (!user.state) {
    Object.assign(D, signupPrefs);
    D.onboarding = "setup";
  }
  go(Math.max(0, pageRoutes.indexOf(routerPath)), 0);
  if (D.onboarding === "setup") builder("plan", true);
  else if (D.onboarding === "tour") tour();
}
async function boot() {
  try {
    const user = await api("/me");
    if (user) return enter(user);
  } catch {
    msg("Unable to reach the server. Please reconnect.");
  }
  render();
}
async function login(o, f) {
  if (box.querySelector('[aria-busy="true"]')) return;
  const submit = f.querySelector(".primary");
  submit.disabled = true;
  submit.setAttribute("aria-busy", "true");
  try {
    enter(await api(o.name ? "/auth/register" : "/auth/login", "POST", o));
  } catch (e) {
    submit.disabled = false;
    submit.removeAttribute("aria-busy");
    let err = f.querySelector(".auth-error");
    err.textContent = e.message;
  }
}
async function logout() {
  await pending;
  if (failed && !confirm("Unsaved changes will be lost. Sign out?")) return;
  try {
    if (account) await api("/logout", "POST");
    location.reload();
  } catch (e) {
    msg(e.message);
  }
}
async function files(list) {
  const el = $("uploading"),
    s = sub;
  el.textContent = "Uploading…";
  try {
    for (const file of Array.from(list)) {
      const body = await readSource(file);
      D.files.push({ ...(await storeSource(file, body)), s });
      save();
    }
    el.textContent = "Upload complete";
    if ($("uploads")) paint($("uploads"), fileList());
    if (page === 5) render();
    else if ($("files")) paint($("files"), fileList());
  } catch (e) {
    el.textContent = e.message;
  }
}

const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  I = (n) => (n ? `<i data-lucide="${n}"></i>` : ""),
  B = (s, a, i = "", c = "", title = s) =>
    `<button type=button title="${esc(title)}" aria-label="${esc(title)}" class="${c}" data-click="${bind(a)}">${I(i)}${s}</button>`,
  P = (s, a, i) => B(s, a, i, "primary"),
  X = (i, a, t) => B("", a, i, "flat", t),
  map = (a, f) => a.map(f).join(""),
  range = (n) => Array.from({ length: n }, (_, i) => i),
  logo = `<div class=brand><img src="/kyrix.svg" alt=""><span>KYRIX</span></div>`,
  names =
    "Overview|My Notebooks|Study Planner|Calendar|My Sources|AI Tutor|Flashcards|Practice Quizzes|Revision Center|Progress Analytics|Wellbeing|Notifications|Settings".split(
      "|",
    ),
  ico =
    "layout-dashboard library calendar-check calendar-days folder-open messages-square layers list-checks history chart-no-axes-column heart-pulse bell settings".split(
      " ",
    ),
  prefs = ["Today’s sessions", "Upcoming exams", "Revision reminders"],
  days = range(7).map((i) =>
    new Date(2023, 0, 1 + i).toLocaleDateString(undefined, {
      weekday: "short",
    }),
  ),
  date = (d = new Date()) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, 0),
      String(d.getDate()).padStart(2, 0),
    ].join("-"),
  today = date(),
  dt = (d) => new Date(d + "T12:00"),
  add = (n, d = today) => {
    let x = dt(d);
    x.setDate(x.getDate() + n);
    return date(x);
  },
  fmt = (d) =>
    dt(d).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    }),
  time = (m) =>
    String(Math.floor(m / 60) % 24).padStart(2, "0") +
    ":" +
    String(m % 60).padStart(2, "0"),
  mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3),
  ev = (s, d, t, k = "Study", len = 45, title = subjects[s]) => ({
    id: crypto.randomUUID(),
    s,
    d,
    t,
    k,
    len,
    title,
    p: s ? "Medium" : "High",
    status: "Pending",
  });
function blank() {
  return {
    name: "",
    course: "",
    level: "",
    language: new Intl.DisplayNames([navigator.language], {
      type: "language",
    }).of(navigator.language.split("-")[0]),
    theme: "System",
    size: 16,
    days: [1, 2, 3, 4, 5],
    hours: 2,
    start: "09:00",
    duration: 45,
    rest: 10,
    hard: 0,
    priority: "Balanced",
    alerts: [0, 1, 2],
    week:
      new Intl.Locale(navigator.language).getWeekInfo?.().firstDay === 7
        ? "Sunday"
        : "Monday",
    events: [],
    files: [],
    messages: [],
    chat: [],
    scores: [],
    deck: [],
    notebooks: [],
  };
}
let D = blank(),
  subjects = D.notebooks,
  page = 0,
  sub = 0,
  mini = false,
  drawer = false,
  cursor = today,
  view = "Week",
  sf = -1,
  pf = "",
  index = 0,
  flip = false,
  score = 0,
  period = 7,
  timer = 1500,
  running = false,
  mode = "Study",
  end,
  timeout;
function msg(t) {
  clearTimeout(timeout);
  toast.textContent = t;
  timeout = setTimeout(() => (toast.textContent = ""), 3000);
}
function closeBox() {
  if (box.open) box.close();
}
box.oncancel = closeBox;
box.onclose = () => {
  if (page === 5 && !box.open) render();
};
function modal(t, h) {
  closeBox();
  paint(
    box,
    `<div class=stack><div class=line><h2 style="margin:0">${t}</h2>${X(
      "x",
      (event) => {
        closeBox();
      },
      "Close",
    )}</div>${h}</div>`,
  );
  box.showModal();
}
function go(n, s = sub, updateRoute = true) {
  closeBox();
  if (!account) return auth(0);
  page = n;
  if (updateRoute) {
    const path = pageRoutes[n] || "/";
    if (path !== routerPath) {
      routerPath = path;
      routerNavigate(path);
    }
  }
  sub = n === 5 && (!subjects.length || s < 0) ? -1 : Math.max(0, +s);
  drawer = false;
  index = score = 0;
  choices = [];
  flip = false;
  sf = -1;
  pf = "";
  cursor = today;
  view = n === 3 ? "Month" : n === 2 && phone.matches ? "Week" : "Day";

  render();
  if (phone.matches)
    root.querySelector(".shell")?.classList.add("screen-enter");
  scrollTo(0, 0);
}
function render() {
  save();
  document.body.className =
    (D.theme === "Dark" ||
    (D.theme === "System" && matchMedia("(prefers-color-scheme:dark)").matches)
      ? "dark "
      : "") + (D.reduce ? "reduce" : "");
  document.documentElement.style.fontSize = D.size + "px";

  if (account && page === 5) {
    mount(
      root,
      <React.Suspense
        fallback={
          <div className="app-loading" role="status">
            Opening tutor…
          </div>
        }
      >
        <Tutor
          bookColor={bookColor}
          subject={sub}
          books={subjects}
          data={D}
          demo={demo}
          onSelect={(i) => go(5, i)}
          onBack={() => go(0)}
          onNew={() => newBook()}
          onSources={() =>
            sub < 0 ? newBook(() => openSources()) : openSources()
          }
          onSave={(m) => (sub < 0 ? newBook(() => addCard(m)) : addCard(m))}
          onBuild={builder}
          onChange={render}
        />
      </React.Suspense>,
    );
    return;
  }
  if (account) paint(root, shell());
  else mount(root, <Landing auth={auth} />);
}
function openSources() {
  modal(
    "Notebook sources",
    upload() +
      "<p>Up to four selected notes, text files or text PDFs are used in chat. Other uploads are stored for download.</p><div id=uploads>" +
      fileList() +
      "</div>" +
      P("Done", refreshFiles),
  );
}

function tour() {
  mini = drawer = false;
  render();
  panel(
    (close) => <Tour close={close} />,
    () => {
      D.onboarding = "done";
      render();
    },
    "tour-dialog",
  );
}
function builder(kind = "plan", first = false) {
  closeBox();
  panel(
    (close) => (
      <Builder
        data={D}
        subject={sub}
        kind={kind}
        first={first}
        close={() => close()}
        commit={close}
      />
    ),
    (result) => {
      if (first) D.onboarding = "tour";
      if (result) {
        const { book, goal, rows, text, files, config } = result;
        let s = subjects.findIndex(
          (n) => n.toLocaleLowerCase() === book.toLocaleLowerCase(),
        );
        if (s < 0) s = subjects.push(book) - 1;
        D.files.push(...files.map((f) => ({ ...f, s })));
        if (kind === "plan") {
          const id = crypto.randomUUID();
          D.plans ??= [];
          D.plans.unshift({ id, s, goal });
          D.events.push(
            ...rows.map((r) => ({
              ...ev(s, r.d, r.t, "Study", Number(r.len), r.title.trim()),
              plan: id,
              task: r.task.trim(),
            })),
          );
          if (first) {
            D.priority = config.priority;
            D.days = config.days;
            D.start = config.at;
            D.duration = Number(config.duration);
            D.hours = Math.max(D.hours, Math.ceil(D.duration / 60));
          }
          go(first ? 0 : 2, s);
          if (!first) {
            cursor = rows.map((r) => r.d).sort()[0];
            view = "Week";
            render();
          }
        } else if (kind === "cards") {
          D.deck.push(...rows.map((r) => ({ ...r, s })));
          go(6, s);
        } else {
          D.files.push({
            s,
            name: goal.trim().slice(0, 48),
            body: text,
            type: "Note",
          });
          go(4, s);
        }
      } else render();
      if (first) tour();
    },
  );
}

function editGoal(plan) {
  modal(
    "Edit study goal",
    form(
      '<label>Learning goal<textarea name="goal" required maxlength=2500 dir=auto>' +
        esc(plan.goal) +
        "</textarea></label>",
      ({ goal }) => {
        if (!goal.trim()) return;
        D.plans.find((p) => p.id === plan.id).goal = goal.trim();
        closeBox();
        render();
      },
      "Save goal",
    ),
  );
}
function roadmap() {
  const plans = (D.plans || [])
    .map((plan) => ({
      ...plan,
      items: list(D.events.filter((e) => e.plan === plan.id)),
    }))
    .filter((p) => p.items.length);
  if (!plans.length) return "";
  return `<section class="card roadmap stack"><div class=line><h3>Learning roadmap</h3>${B("New plan", () => builder(), "plus", "flat blue")}</div>${map(plans, (plan, i) => `<details ${i === 0 ? "open" : ""}><summary><span>${esc(plan.goal)}</span><small>${done(plan.items).length} / ${plan.items.length}</small></summary><progress value="${done(plan.items).length}" max="${plan.items.length}"></progress><div class="row plan-tools">${B("Edit goal", () => editGoal(plan), "pen", "flat")}${B("Add task", () => edit("", today, "Study", false, plan), "plus", "flat blue")}</div>${map(plan.items, (e) => `<div class="milestone row" style="--subject:${bookColor(e.s)}"><button class="flat ${e.status === "Done" ? "complete" : ""}" data-click="${bind(() => mark(e.id))}" aria-label="${e.status === "Done" ? "Undo task" : "Complete task"}">${I(e.status === "Done" ? "circle-check" : "check")}</button><button class="grow flat left" data-click="${bind(() => edit(e.id))}"><small>${fmt(e.d)} &middot; ${e.t} &middot; ${e.len} min</small><b>${esc(e.title)}</b><span>${esc(e.task)}</span></button>${X("pen", () => edit(e.id), "Edit session")}</div>`)}</details>`)}</section>`;
}

const phone = matchMedia("(max-width: 850px)");
phone.addEventListener("change", () => {
  drawer = false;
  if (account && page !== 5) render();
});
const accents = [
  ["Cobalt", "#2455D8"],
  ["Orange", "#DC5909"],
  ["Green", "#098454"],
  ["Violet", "#7344CC"],
  ["Teal", "#007F81"],
  ["Rose", "#D02F63"],
  ["Sky", "#1275BB"],
  ["Ochre", "#A86505"],
  ["Indigo", "#514AC8"],
  ["Coral", "#CE4132"],
  ["Plum", "#9F3995"],
  ["Olive", "#5D7727"],
];
function bookColor(s) {
  return accents[D.bookColors?.[s]]?.[1] || accents[s % accents.length][1];
}
function pickColor(s) {
  const current = D.bookColors?.[s] ?? s % accents.length;
  modal(
    "Notebook color",
    `<p dir="auto">${esc(subjects[s])}</p><div class="swatches">${map(
      accents,
      ([name, color], i) =>
        `<button type="button" aria-label="${name}" aria-pressed="${i === current}" title="${name}" style="background:${color}" data-click="${bind(
          () => {
            D.bookColors ??= {};
            D.bookColors[s] = i;
            closeBox();
            render();
          },
        )}">${i === current ? I("check") : ""}</button>`,
    )}</div>`,
  );
}
function phoneTabs() {
  const links = [
    [0, "Today", "house"],
    [2, "Planner", "calendar-days"],
    [5, "Tutor", "messages-square"],
    [1, "Books", "library"],
    [9, "Progress", "chart-no-axes-column"],
  ];
  const active = page === 3 ? 2 : page === 4 ? 1 : page;
  return `<nav class="phone-tabs" aria-label="Main">${map(
    links,
    ([n, label, icon]) =>
      `<button type=button ${n === active ? 'aria-current="page"' : ""} data-click="${bind(() => go(n))}">${I(icon)}<span>${label}</span></button>`,
  )}</nav>`;
}
function pocketSchedule(entries, day) {
  if (!entries.length)
    return `<div class="schedule-free"><p>${sf >= 0 || pf ? "No sessions match these filters." : "Nothing scheduled for " + (day === today ? "today" : fmt(day)) + "."}</p>${B("Schedule a session", () => edit("", day), "plus", "blue flat")}</div>`;
  return `<div class="agenda">${map(entries, (e) => {
    const finished = e.status === "Done",
      skipped = e.status === "Skipped";
    return `<div class="agenda-item ${finished ? "checked" : ""}" style="--subject:${bookColor(e.s)}">
 <button class="agenda-body" aria-label="Edit ${esc(e.title)}" data-click="${bind(() => edit(e.id))}">
 <span class="agenda-time">${e.t}<small>${e.len} min</small></span>
 <span class="agenda-copy"><small>${esc(subjects[e.s])}${e.k === "Study" ? "" : " · " + e.k}</small><b dir="auto">${esc(e.title)}</b>${e.task ? `<span dir="auto">${esc(e.task)}</span>` : ""}</span></button>
 ${skipped ? X("calendar-days", () => suggest(e.id), "Reschedule") : B(I("check"), () => mark(e.id), "", "flat task-check", finished ? "Undo completion" : "Mark completed")}
 </div>`;
  }).trim()}</div>`;
}
function phoneDashboard() {
  const tasks = daily(),
    completed = done(tasks),
    value = pct(tasks);
  const dateLabel = dt(today).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const sessions = list(D.events.filter((e) => e.d === today));
  const tools = [
    [6, "Cards", "layers", 3],
    [7, "Quiz", "list-checks", 1],
    [10, "Focus", "timer", 2],
    [4, "Sources", "folder-open", 6],
  ];
  return `<section class="day-summary">
 <div class="summary-copy"><small>${dateLabel}</small><h1>Hi, ${esc(D.name.trim().split(/\s+/)[0])}</h1><p>${tasks.length ? `${completed.length} of ${tasks.length} sessions done` : "Plan your next session"}</p></div>
 <div class="cycle" style="--fill:${value}%"><b>${value}%</b></div>
 <div class="summary-actions">${B("Build a plan", () => builder(), "calendar-check") + B("Add session", () => edit(), "plus")}</div></section>
 <div class="tool-belt">${map(tools, ([n, label, icon, c]) => B(`<span style="--tool:${accents[c][1]}">${I(icon)}</span>${label}`, () => go(n), "", "flat", names[n]))}</div>
 <section class="pocket-list"><div class=line><h2>Today’s schedule</h2>${B("Planner", () => go(2), "arrow-right", "blue flat", "View planner")}</div>${pocketSchedule(sessions, today)}</section>
 ${roadmap()}
 <section class="pocket-list"><div class=line><h2>Notebooks</h2>${B("All books", () => go(1), "arrow-right", "blue flat")}</div>${map(subjects.slice(0, 3), (s, i) => B(tile(i) + `<b>${esc(s)}</b>` + I("chevron-right"), () => go(5, i), "", "book-row flat", s))}</section>
 ${exam().length ? exams() : ""}`;
}

function phonePlanner() {
  const month = view === "Month",
    x = dt(cursor);
  const first = month ? cursor.slice(0, 8) + "01" : cursor;
  const offset = (dt(first).getDay() + (D.week === "Monday" ? 6 : 0)) % 7;
  const count = month
    ? Math.ceil(
        (offset + new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()) / 7,
      ) * 7
    : 7;
  const dates = range(count).map((i) => add(i - offset, first));
  const filtered = D.events.filter(
    (e) => (sf < 0 || sf === e.s) && (!pf || pf === e.p),
  );
  function options() {
    modal(
      "Planner options",
      `<div class="stack">${
        filters() +
        sel("Priority", "pf", ["All", "High", "Medium", "Low"], pf, (e) => {
          pf = e.target.selectedIndex ? e.target.value : "";
          render();
        }) +
        B("Study preferences", preferences, "sliders-horizontal") +
        B("Add break", () => edit("", cursor, "Break"), "clock") +
        B(
          "Export calendar",
          () => {
            ics();
            closeBox();
          },
          "download",
        ) +
        P("Done", closeBox)
      }</div>`,
    );
  }
  return `<section class="pocket-calendar">
 <div class="month-bar">${X("chevron-left", () => move(-1), "Previous")}<h2>${x.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>${X("chevron-right", () => move(1), "Next")}</div>
 <div class="period-switch"><div>${map(["Week", "Month"], (v) =>
   B(
     v,
     () => {
       view = v;
       render();
     },
     "",
     view === v ? "on" : "",
   ),
 )}</div>${
   B(
     "Today",
     () => {
       cursor = today;
       render();
     },
     "",
     "flat blue",
   ) + X("sliders-horizontal", options, "Planner options")
 }</div>
 <div class="week phone-grid">
 ${map(dates.slice(0, 7), (d) => `<small>${dt(d).toLocaleDateString(undefined, { weekday: "narrow" })}</small>`)}
 ${map(dates, (d) => {
   const items = filtered.filter((e) => e.d === d);
   return `<button type=button aria-label="${fmt(d)}, ${items.length} events" ${d === cursor ? 'aria-pressed="true"' : ""} class="${d === today ? "current-day" : ""} ${month && d.slice(0, 7) !== cursor.slice(0, 7) ? "outside" : ""}" data-click="${bind(
     () => {
       cursor = d;
       render();
     },
   )}">${dt(d).getDate()}<span>${map(items.slice(0, 3), (e) => `<i style="background:${bookColor(e.s)}"></i>`)}</span></button>`;
 })}</div></section>
 <div class="phone-actions">${B("Build a plan", () => builder(), "calendar-check") + P("Add event", () => edit("", cursor), "plus")}</div>
 <section class="pocket-list"><div class=line><h2>${cursor === today ? "Today" : fmt(cursor)}</h2>${
   sf >= 0 || pf
     ? B(
         "Clear filters",
         () => {
           sf = -1;
           pf = "";
           render();
         },
         "x",
         "flat blue",
       )
     : ""
 }</div>${pocketSchedule(list(filtered.filter((e) => e.d === cursor)), cursor)}</section>
 ${roadmap()}${exam().length ? exams() : ""}`;
}
function shell() {
  const n = page;
  const needsBook = [2, 3, 4, 6, 7, 8].includes(n);
  const content =
    needsBook && !subjects.length
      ? startHere()
      : [
          dashboard,
          books,
          planner,
          planner,
          sources,
          null,
          cards,
          quiz,
          revision,
          analytics,
          well,
          notifications,
          settings,
        ][n]();

  return `<div data-page="${page}" class="shell ${mini ? "mini" : ""} ${drawer ? "drawer" : ""}">${
    drawer
      ? `<div class=veil data-click="${bind(() => {
          drawer = false;
          render();
        })}"></div>`
      : ""
  }<aside><div class="line drawer-brand">${logo}${phone.matches ? X("x", collapse, "Close menu") : ""}</div>${map(
    names,
    (s, i) =>
      ([0, 5, 9].includes(i)
        ? `<small>${{ 0: "Workspace", 5: "Learning", 9: "Personal" }[i]}</small>`
        : "") +
      B(
        "<span>" + s + "</span>",
        (event) => {
          go(i);
        },
        ico[i],
        n === i ? "on" : "",
        s,
      ),
  )}${B(
    "<span>" + esc(D.name) + "</span>",
    (event) => {
      go(12);
    },
    "circle-user",
    "",
    "Profile",
  )}${B("<span>Take a tour</span>", tour, "play", "", "Take a tour")}${B(
    "<span>Switch theme</span>",
    (event) => {
      theme();
    },
    "moon",
    "",
    "Theme",
  )}${B(
    "<span>Sign out</span>",
    (event) => {
      logout();
    },
    "log-out",
    "",
    "Sign out",
  )}</aside><article><header><div class=row>${X(
    phone.matches ? "menu" : "panel-left",
    (event) => {
      collapse();
    },
    "Toggle sidebar",
  )}${phone.matches && n === 0 ? logo : `<b>${names[n]}</b>`}</div><div class=row>${B(
    "<span class=desktop>Search　 Ctrl K</span>",
    (event) => {
      search();
    },
    "search",
    "flat",
    "Search",
  )}${B(
    reminders().filter((m) => !m.read).length
      ? `<span class="unread">${reminders().filter((m) => !m.read).length}</span>`
      : "",
    (event) => {
      go(11);
    },
    "bell",
    "flat",
    "Notifications",
  )}${B(
    esc(Array.from(D.name).slice(0, 2).join("").toUpperCase()),
    (event) => {
      go(12);
    },
    "",
    "avatar",
    "Profile",
  )}</div></header><main class=stack>${demo ? `<div class="demo-notice"><span>Demo workspace · Alex’s study week</span>${B("Exit demo", logout, "log-out", "flat")}</div>` : ""}${content}</main></article>${phone.matches ? phoneTabs() : ""}</div>`;
}
function collapse() {
  if (phone.matches) {
    drawer = !drawer;
    mini = false;
    const shell = document.querySelector(".shell");
    shell.classList.toggle("drawer", drawer);
    shell.classList.remove("mini");
    shell.querySelector("article").inert = drawer;
    shell.querySelector(".phone-tabs").inert = drawer;
    if (drawer) {
      const veil = document.createElement("div");
      veil.className = "veil";
      veil.onclick = collapse;
      shell.prepend(veil);
      shell.querySelector("aside button").focus();
    } else {
      shell.querySelector(".veil")?.remove();
      shell.querySelector('[aria-label="Toggle sidebar"]').focus();
    }
    return;
  }
  mini = !mini;
  render();
}
function theme() {
  D.theme = document.body.classList.contains("dark") ? "Light" : "Dark";
  render();
}

const tile = (s) =>
    `<span class=tile style="--subject:${bookColor(s)};color:var(--subject)">${I("book-open")}</span>`,
  empty = "<p class=muted>Nothing here yet.</p>",
  head = (s, h = "") =>
    `<div class="line page-title"><h1>${s}</h1><div class=row>${h}</div></div>`,
  list = (a) => a.slice().sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t)),
  daily = (d = today) =>
    list(D.events.filter((e) => e.d === d && !["Break", "Exam"].includes(e.k))),
  done = (a) => a.filter((e) => e.status === "Done"),
  pct = (a) => Math.round((done(a).length * 100) / (a.length || 1)),
  sum = (a) => a.reduce((n, e) => n + +e.len, 0),
  exam = () => list(D.events.filter((e) => e.k === "Exam" && e.d >= today)),
  up = () =>
    daily().find((e) => e.status === "Pending") ||
    list(D.events).find(
      (e) => e.d >= today && e.status === "Pending" && e.k === "Study",
    ),
  find = (id) => D.events.find((e) => e.id === id);
function eventRow(e) {
  let id = e.id,
    ok = e.status === "Done";
  return `<div class=event data-contextmenu="${bind((event) => {
    event.preventDefault();
    edit(id);
  })}">${tile(e.s)}<div class=grow><b>${esc(e.title)}</b>${e.task ? `<p>${esc(e.task)}</p>` : ""}<br><small>${esc(subjects[e.s])} · ${e.k}</small><br><small>${e.d === today ? "" : fmt(e.d) + " · "}${e.t} – ${time(mins(e.t) + +e.len)} · ${e.len} min · ${e.p}</small></div>${
    ok
      ? B(
          "Done",
          (event) => {
            mark(id);
          },
          "circle-check",
          "flat",
          "Undo completion",
        )
      : e.status === "Skipped"
        ? "<small>Skipped</small>"
        : (e.k === "Break"
            ? B("Break", (event) => {
                go(10);
              })
            : B(
                "Start",
                (event) => {
                  go(5, e.s);
                },
                "play",
                up() === e ? "primary" : "",
              )) +
          X(
            "check",
            (event) => {
              mark(id);
            },
            "Mark completed",
          )
  }${X(
    "ellipsis",
    (event) => {
      edit(id);
    },
    "Edit, skip or reschedule",
  )}</div>`;
}
function exams() {
  return `<div class="card stack"><h3>Upcoming exams</h3>${
    map(exam().slice(0, 5), (e) =>
      B(
        esc(e.title) + " · " + fmt(e.d),
        (event) => {
          edit(e.id);
        },
        "calendar-days",
        "left flat",
      ),
    ) || empty
  }</div>`;
}
function chart(a) {
  if (!a.length) return "";
  let dates = [...new Set(a.map((e) => e.d))].sort(),
    values = dates.map((d) => sum(done(a.filter((e) => e.d === d))));

  if (phone.matches) {
    const active = dates
      .map((day, i) => ({ day, minutes: values[i] }))
      .filter((entry) => entry.minutes > 0);
    const peak = Math.max(1, ...values);
    return (
      '<section class="card study-bars"><h3>Study activity</h3>' +
      (map(active, (entry) =>
        B(
          esc(fmt(entry.day)) +
            "<b>" +
            entry.minutes +
            ' min</b><span><i style="width:' +
            (100 * entry.minutes) / peak +
            '%"></i></span>',
          () => {
            go(3);
            view = "Week";
            cursor = entry.day;
            render();
          },
          "",
          "flat",
          fmt(entry.day) + ", " + entry.minutes + " minutes",
        ),
      ) || "<p>Complete a study session to see your time here.</p>") +
      "</section>"
    );
  }
  return `<div class="card stack"><h3>Study activity</h3><div class=row style="height:115px;flex-wrap:nowrap;gap:4px">${map(
    values,
    (v, i) =>
      `<button style="height:${(v * 100) / Math.max(1, ...values)}%" class=bar data-click="${bind(
        (event) => {
          go(3);
          view = "Day";
          cursor = dates[i];
          render();
        },
      )}" title="${fmt(dates[i])} · ${v} min"></button>`,
  )}</div><small>${dates.length ? fmt(dates[0]) + " – " + fmt(dates.at(-1)) : "No sessions"} · ${sum(done(a))} min completed</small></div>`;
}
function weekData() {
  return range(7).flatMap((i) => daily(add(i - 6)));
}
function dashboard() {
  if (!subjects.length) return startHere();
  if (phone.matches) return phoneDashboard();
  let a = daily(),
    v = pct(a),
    u = up();
  return `<div class="line desktop-summary"><div><h1>Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, ${esc(D.name.split(" ")[0])}!</h1><span class=muted>${dt(today).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</span></div><div class=row>${B("Build a plan", () => builder(), "calendar-check")}${P(
    "Add session",
    (event) => {
      edit();
    },
    "plus",
  )}</div></div>${roadmap()}<div class=cols><div class=stack><div class="card stack"><div class=line><h3>Today’s schedule</h3>${B(
    "View planner",
    (event) => {
      go(2);
    },
    "arrow-up-right",
    "flat blue",
  )}</div>${map(a, eventRow) || empty}</div><div class=card><h3>Recent notebooks</h3>${map(
    subjects.slice(0, 3),
    (s, i) =>
      B(
        tile(i) + esc(s),
        (event) => {
          go(5, i);
        },
        "",
        "flat wide left",
      ),
  )}</div>${revision()}</div><div class=stack><div class=card><h3>Daily progress</h3><div class=ring style="background:conic-gradient(var(--positive) ${v}%,var(--b) 0)"><div><h1 style="margin:0">${v}%</h1><small>${done(a).length} of ${a.length} sessions</small></div></div><div class=line><small>Study time</small><b>${sum(done(a))} / ${sum(a)} min</b></div></div>${
    u
      ? `<div class="card stack"><span class=blue>Up next · ${u.t}</span><b>${esc(u.title)}</b>${P(
          "Start studying",
          (event) => {
            go(5, u.s);
          },
          "play",
        )}</div>`
      : ""
  }${chart(weekData())}${exams()}<div class=card>Study plan completion · ${pct(D.events.filter((e) => e.k === "Study"))}%</div></div></div>`;
}
function revision() {
  return `<div class=card><h3>Pending revision</h3>${map(list(D.events.filter((e) => e.k === "Revision" && e.status === "Pending")), eventRow) || empty}${B(
    "Schedule revision",
    (event) => {
      edit("", today, "Revision");
    },
    "plus",
  )}</div>`;
}
const field = (l, k, v = "", type = "text", extra = "required") =>
    `<label>${l}<input name="${k}" type="${type}" value="${esc(v)}" ${extra}></label>`,
  sel = (l, k, a, v, change = "", idx = false) =>
    `<label>${l}<select name="${k}" data-change="${bind(change)}">${map(a, (x, i) => `<option value="${esc(idx ? i : x)}" ${(idx ? i : x) == v ? "selected" : ""}>${esc(x)}</option>`)}</select></label>`,
  form = (h, fn, s) =>
    `<form class=stack data-submit="${bind((event) => {
      event.preventDefault();
      const f = event.currentTarget;
      fn(Object.fromEntries(new FormData(f)), f);
    })}">${h}<button class=primary>${s}</button></form>`,
  subject = (s = sub, fn = "") => sel("Subject", "s", subjects, s, fn, true),
  check = (a, k, v) =>
    map(
      a,
      (x, i) =>
        `<label class=row><input type=checkbox name="${k}" value="${i}" ${v.includes(i) ? "checked" : ""}>${x}</label>`,
    );
function edit(id = "", d = today, k = "Study", proposal = false, plan = null) {
  let e =
    find(id) ||
    ev(
      plan?.s ?? sub,
      d,
      D.start,
      k,
      k === "Break" ? D.rest : D.duration,
      k === "Break" ? "Break" : subjects[plan?.s ?? sub],
    );
  modal(
    proposal ? "Adjust missed session" : id ? "Edit event" : "Add event",
    (proposal
      ? `<p>You missed ${esc(e.title)}. Move it from ${fmt(e.d)} at ${e.t} to ${fmt(d)} at ${e.t}? Adjust the proposal below.</p>`
      : "") +
      form(
        `<input type=hidden name=id value="${id}">` +
          subject(e.s, (event) => {
            event.currentTarget.form.elements.title.value =
              subjects[event.currentTarget.value];
          }) +
          field("Topic", "title", e.title) +
          `<label>Task<textarea name="task" dir=auto maxlength=1500>${esc(e.task)}</textarea></label>` +
          sel(
            "Type",
            "k",
            ["Study", "Revision", "Exam", "Break"],
            e.k,
            (event) => {
              if (event.currentTarget.value === "Break")
                event.currentTarget.form.elements.title.value = "Break";
            },
          ) +
          field("Date", "d", proposal ? d : e.d, "date") +
          `<div class=row>${field("Start", "t", e.t, "time") + field("Minutes", "len", e.len, "number", "required min=1 max=720")}</div>` +
          sel("Priority", "p", ["High", "Medium", "Low"], e.p),
        (o) => saveEvent(o, plan),
        proposal ? "Accept proposal" : "Save event",
      ) +
      (id
        ? `<div class=row>${
            proposal
              ? B("Reject", (event) => {
                  closeBox();
                })
              : B("Skip", (event) => {
                  skip(id);
                }) +
                B("Reschedule", (event) => {
                  suggest(id);
                }) +
                B(
                  "Delete",
                  (event) => {
                    removeEvent(id);
                  },
                  "trash-2",
                )
          }</div>`
        : ""),
  );
}
function saveEvent(o, plan) {
  if (plan) o.plan = plan.id;
  o.s = +o.s;
  o.len = +o.len;
  if (o.id) {
    const current = find(o.id);
    Object.assign(current, o, {
      status: current.status === "Done" ? "Done" : "Pending",
    });
  } else D.events.push({ ...o, id: crypto.randomUUID(), status: "Pending" });
  cursor = o.d;
  closeBox();
  render();
  msg("Schedule updated");
}
function removeEvent(id) {
  if (confirm("Delete this event?")) {
    D.events = D.events.filter((e) => e.id !== id);
    closeBox();
    render();
  }
}
function mark(id) {
  let e = find(id);
  e.status = e.status === "Done" ? "Pending" : "Done";
  render();
  msg(e.status);
}
function skip(id) {
  find(id).status = "Skipped";
  render();
  suggest(id);
}
function suggest(id) {
  let e = find(id),
    d = add(1, e.d < today ? today : e.d);
  while (D.days.length && !D.days.includes(dt(d).getDay())) d = add(1, d);
  edit(id, d, e.k, true);
}
function filters() {
  return sel(
    "Subject",
    "sf",
    ["All subjects", ...subjects],
    sf + 1,
    (event) => {
      sf = event.currentTarget.selectedIndex - 1;
      render();
    },
    true,
  );
}
function planner() {
  if (phone.matches) return phonePlanner();
  let x = dt(cursor),
    m = view === "Month",
    w = view === "Week",
    first = m ? cursor.slice(0, 8) + "01" : cursor,
    offset = (dt(first).getDay() + (D.week === "Monday" ? 6 : 0)) % 7,
    dates =
      m || w
        ? range(
            m
              ? Math.ceil(
                  (offset +
                    new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()) /
                    7,
                ) * 7
              : 7,
          ).map((i) => add(i - offset, first))
        : [cursor];
  return (
    head(
      names[page],
      B(
        "Export calendar",
        (event) => {
          ics();
        },
        "download",
      ) +
        P(
          "Add event",
          (event) => {
            edit("", cursor);
          },
          "plus",
        ),
    ) +
    roadmap() +
    `<div class="card stack calendar-surface"><div class=line><div class=row>${
      B(
        D.hours + " h / day",
        (event) => {
          preferences();
        },
        "clock",
      ) +
      B(
        "Build a plan",
        (event) => {
          builder();
        },
        "calendar-check",
      ) +
      B("Add break", (event) => {
        edit("", cursor, "Break");
      })
    }</div><div class=row>${
      filters() +
      sel("Priority", "pf", ["All", "High", "Medium", "Low"], pf, (event) => {
        pf = event.currentTarget.selectedIndex ? event.currentTarget.value : "";
        render();
      })
    }</div></div><div class=line><div class=row>${
      X(
        "chevron-left",
        (event) => {
          move(-1);
        },
        "Previous",
      ) +
      B("Today", (event) => {
        cursor = today;
        render();
      }) +
      X(
        "chevron-right",
        (event) => {
          move(1);
        },
        "Next",
      )
    }<b>${x.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</b></div><div class=row>${map(
      ["Day", "Week", "Month"],
      (a) =>
        B(
          a,
          (event) => {
            view = a;
            render();
          },
          "",
          view === a ? "on" : "",
        ),
    )}</div></div><div class="${m || w ? "week calendar-days" : ""}">${map(dates, (d) => {
      let events = list(
        D.events.filter(
          (e) => e.d === d && (sf < 0 || sf === e.s) && (!pf || pf === e.p),
        ),
      );
      return `<div class="day ${d === today ? "on" : ""}" data-dragover="${bind(
        (event) => {
          event.preventDefault();
        },
      )}" data-drop="${bind((event) => {
        dropEvent(event, d);
      })}">${B(
        fmt(d),
        (event) => {
          cursor = d;
          view = "Day";
          render();
        },
        "",
        "flat",
      )}${
        map(events, (e) =>
          m || w
            ? `<button draggable=true data-dragstart="${bind((event) => {
                event.dataTransfer.setData("text/plain", e.id);
              })}" data-click="${bind((event) => {
                edit(e.id);
              })}" class="calendar-event"><span class="event-time">${e.status === "Done" ? "✓ " : ""}${e.t} · ${esc(e.k)}</span><span>${esc(e.title)}</span></button>`
            : eventRow(e),
        ) || (!w && !m ? empty : "")
      }</div>`;
    })}</div></div>${exams()}`
  );
}
function dropEvent(event, d) {
  event.preventDefault();
  let e = find(event.dataTransfer.getData("text/plain"));
  if (e) {
    e.d = d;
    render();
  }
}
function move(n) {
  let x = dt(cursor);
  if (view === "Month") {
    x.setDate(1);
    x.setMonth(x.getMonth() + n);
    cursor = date(x);
  } else cursor = add(n * (view === "Week" ? 7 : 1), cursor);
  render();
}
function ics() {
  let stamp = (d, t) => d.replaceAll("-", "") + "T" + t.replace(":", "") + "00",
    a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//KYRIX//EN",
          ...D.events.flatMap((e) => [
            "BEGIN:VEVENT",
            "UID:" + e.id + "@studypilot",
            "DTSTAMP:" +
              new Date().toISOString().replace(/[-:]/g, "").split(".")[0] +
              "Z",
            "DTSTART:" + stamp(e.d, e.t),
            "DTEND:" +
              stamp(
                add(Math.floor((mins(e.t) + e.len) / 1440), e.d),
                time(mins(e.t) + e.len),
              ),
            "SUMMARY:" + e.k + " - " + e.title.replace(/[,;\\]/g, "\\$&"),
            "END:VEVENT",
          ]),
          "END:VCALENDAR",
          "",
        ].join("\r\n"),
      ],
      { type: "text/calendar" },
    ),
  );
  a.download = "KYRIX.ics";
  a.click();
}
function auth(n, prefs = {}) {
  signupPrefs = prefs;
  modal(
    n ? "Create account" : "Sign in",
    form(
      (n ? field("Name", "name", "") : "") +
        field("Email", "email", "", "email", "required autocomplete=email") +
        field(
          "Password",
          "password",
          "",
          "password",
          "required minlength=8 maxlength=256 autocomplete=" +
            (n ? "new-password" : "current-password"),
        ) +
        (n ? "<small>Use at least 8 characters.</small>" : "") +
        '<small class="auth-error" role="alert"></small>',
      login,
      "Continue",
    ) +
      B(
        n ? "Sign in" : "Sign up",
        (event) => {
          auth(1 - n, prefs);
        },
        "",
        "flat",
      ) +
      `<section class="demo-entry"><h3>Explore a student workspace</h3><p>Try Alex’s planner, notes and quizzes in a private four-hour demo.</p>${B("Try the demo", openDemo, "arrow-right")}</section>`,
  );
}
async function openDemo(event) {
  const button = event.currentTarget;
  if (box.querySelector('[aria-busy="true"]')) return;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try {
    enter(await api("/demo", "POST", { today }));
  } catch (error) {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    const errorText = box.querySelector(".auth-error");
    if (errorText) errorText.textContent = error.message;
  }
}
function personal() {
  return (
    field("Student name", "name", D.name) +
    field("Education level (optional)", "level", D.level, "text", "") +
    field("Course or degree (optional)", "course", D.course, "text", "") +
    field("Preferred language", "language", D.language)
  );
}
function study() {
  return (
    field("Daily hours", "hours", D.hours, "number", "min=1 max=16 required") +
    field("Preferred start", "start", D.start, "time") +
    field(
      "Session minutes",
      "duration",
      D.duration,
      "number",
      "min=5 max=240 required",
    ) +
    field("Break minutes", "rest", D.rest, "number", "min=1 max=60 required") +
    "Study days<div class=row>" +
    check(days, "days", D.days) +
    "</div>" +
    (subjects.length
      ? sel("Focus subject", "hard", subjects, D.hard, null, true)
      : "") +
    sel(
      "Academic priority",
      "priority",
      ["Exam preparation", "Revision", "Balanced"],
      D.priority,
    )
  );
}

function update(o, f) {
  for (let k of ["days", "alerts"])
    if (f.querySelector("[name=" + k + "]"))
      o[k] = new FormData(f).getAll(k).map(Number);
  if (o.days && !o.days.length) return alert("Choose a study day.");
  if (
    o.hours &&
    (+o.duration > o.hours * 60 || mins(o.start) + +o.duration > 1440)
  )
    return alert(
      "Choose a session that fits your available time before midnight.",
    );
  Object.assign(D, o);
  save();
  return true;
}

function preferences() {
  modal("Study preferences", form(study(), apply, "Save preferences"));
}
function apply(o, f) {
  if (update(o, f)) {
    closeBox();
    render();
    msg("Preferences saved");
  }
}

function sourceCount(i) {
  const n = D.files.filter((f) => f.s === i).length;
  return n === 1 ? "1 source" : n + " sources";
}
function books() {
  if (!subjects.length) return startHere();
  return (
    head(
      "My Notebooks",
      P(
        "New notebook",
        (event) => {
          newBook();
        },
        "plus",
      ),
    ) +
    '<div class="grid notebook-grid">' +
    map(
      subjects,
      (s, i) =>
        `<div class="card stack book-card" style="--subject:${bookColor(i)}"><div class=line>${tile(i)}${X("palette", () => pickColor(i), "Change color for " + s)}</div><h3>${esc(s)}</h3><small>${sourceCount(i)}</small>${B(
          "Open notebook",
          (event) => {
            go(5, i);
          },
          "arrow-right",
        )}</div>`,
    ) +
    "</div>"
  );
}

function startHere() {
  return `<div class="start-here"><div>${I("book-open")}<h1>What are you studying?</h1><p>Tell us your goal for a study plan, or create a notebook for one subject.</p>${P("Build a study plan", () => builder(), "calendar-check")}<small>Or create a notebook</small>${bookForm()}${B("Open tutor", () => go(5, -1), "messages-square", "flat blue")}</div></div>`;
}
function bookForm(next) {
  return form(
    field(
      "Subject or course",
      "book",
      "",
      "text",
      "required maxlength=120 dir=auto",
    ),
    ({ book }, f) => {
      const value = book.trim();
      if (
        !value ||
        subjects.some(
          (x) => x.toLocaleLowerCase() === value.toLocaleLowerCase(),
        )
      ) {
        const el = f.elements.book;
        el.setCustomValidity(
          value ? "This notebook already exists." : "Enter a subject.",
        );
        el.reportValidity();
        el.oninput = () => el.setCustomValidity("");
        return;
      }
      subjects.push(value);
      sub = subjects.length - 1;
      if (next) {
        go(5, sub);
        next();
      } else {
        go(page === 1 || page === 5 ? 5 : page, sub);
        if (page !== 5) msg("Notebook created");
      }
    },
    "Create notebook",
  );
}
function newBook(next) {
  modal("New notebook", bookForm(next));
}

function upload() {
  return `<label class=drop data-dragover="${bind((event) => {
    event.preventDefault();
  })}" data-drop="${bind((event) => {
    event.preventDefault();
    files(event.dataTransfer.files);
  })}">Drop materials or choose files<input multiple type=file accept=".pdf,.doc,.docx,.ppt,.pptx,image/*,.txt,.md" data-change="${bind(
    (event) => {
      files(event.currentTarget.files);
    },
  )}"></label><div id=uploading></div><div class=row>${
    B(
      "Text note",
      (event) => {
        note();
      },
      "pen",
    ) +
    B(
      "Website",
      (event) => {
        note(true);
      },
      "link",
    )
  }</div>`;
}

function note(link = false) {
  modal(
    link ? "Save a website" : "New note",
    form(
      link
        ? field("Website address", "text", "", "url")
        : "<label>Note<textarea name=text dir=auto required maxlength=20000 autofocus></textarea></label>",
      ({ text }) => {
        text = text.trim();
        if (!text) return;
        D.files.push({
          s: sub,
          name: link ? text : text.slice(0, 48),
          type: link ? "Website" : "Note",
          body: text,
        });
        refreshFiles();
        msg("Saved to notebook");
      },
      "Save",
    ),
  );
}

function fileList(all = false) {
  return (
    map(D.files, (f, i) =>
      all || f.s === sub
        ? `<div class="row source" data-type="${f.type}"><input type=checkbox aria-label="Select source" ${f.off ? "" : "checked"} data-change="${bind(
            (event) => {
              D.files[i].off = !event.currentTarget.checked;
              save();
            },
          )}"><button type=button class="grow left flat" style="overflow-wrap:anywhere" data-click="${bind(
            (event) => {
              preview(i);
            },
          )}">${I(f.type === "Website" ? "link" : "file-text")}<span style="min-width:0">${esc(f.name)}<br><small>${esc(f.type)}${f.size ? " · " + esc(f.size) : ""}</small></span></button>${X(
            "trash-2",
            (event) => {
              delFile(i);
            },
            "Remove",
          )}</div>`
        : "",
    ) || empty
  );
}
function refreshFiles() {
  save();
  closeBox();
  render();
}
function delFile(i) {
  if (confirm("Remove this source?")) {
    const [file] = D.files.splice(i, 1);
    refreshFiles();
    if (file.key)
      pending
        .then(() => {
          if (!failed) return api("/files/" + file.key, "DELETE");
        })
        .catch((e) => msg(e.message));
  }
}
function preview(i) {
  let f = D.files[i];
  modal(
    esc(f.name),
    `<div class=card><small>${esc(f.type)}${f.size ? " · " + esc(f.size) : ""}</small>${f.key ? `<a class="block py-2 underline" href="${esc(apiUrl("/api/files/" + f.key))}" download="${esc(f.name)}">Download original</a>` : ""}<h2>${esc(subjects[f.s])}</h2>${esc(f.body)}</div>${
      B("Rename", (event) => {
        renameFile(i);
      }) +
      B("Back", (event) => {
        refreshFiles();
      })
    }`,
  );
}
function renameFile(i) {
  D.files[i].name = prompt("Rename", D.files[i].name) || D.files[i].name;
  refreshFiles();
}
function filterFiles() {
  document
    .querySelectorAll(".source")
    .forEach(
      (x) =>
        (x.style.display =
          x.innerText.toLowerCase().includes($("query").value.toLowerCase()) &&
          (!$("kind").selectedIndex || x.dataset.type === $("kind").value)
            ? ""
            : "none"),
    );
}
function sources() {
  return `<div class=stack><h3>Sources</h3>${
    page === 4
      ? subject(sub, (event) => {
          sub = +event.currentTarget.value;
          render();
        })
      : ""
  }${
    P(
      "Add sources",
      (event) => {
        modal("Add sources", upload() + B("Done", refreshFiles));
      },
      "plus",
    ) +
    B(
      "Create note",
      (event) => {
        note();
      },
      "pen",
    )
  }${B("Draft a note", () => builder("note"), "file-text")}<input id=query placeholder="Search sources" aria-label="Search sources" data-input="${bind(
    (event) => {
      filterFiles();
    },
  )}"><select aria-label="Filter sources" id=kind data-change="${bind(
    (event) => {
      filterFiles();
    },
  )}"><option>All types</option><option>PDF</option><option>Note</option><option>File</option><option>Website</option></select><label class=row><input type=checkbox data-change="${bind(
    (event) => {
      D.files
        .filter((f) => f.s === sub)
        .forEach((f) => (f.off = !event.currentTarget.checked));
      render();
    },
  )}">Select all</label><div id=files>${fileList()}</div></div>`;
}

function addCard(m = {}) {
  modal(
    "Save flashcard",
    form(
      `<label>Question<textarea name=q dir=auto required maxlength=4000>${esc(m.q)}</textarea></label><label>Answer<textarea name=a dir=auto required maxlength=18000>${esc(m.a)}</textarea></label>`,
      ({ q, a }) => {
        if (!q.trim() || !a.trim()) return;
        D.deck.push({ s: sub, q: q.trim(), a: a.trim() });
        closeBox();
        render();
        msg("Flashcard saved");
      },
      "Save flashcard",
    ),
  );
}
function practiceHeader() {
  return (
    head(
      names[page],
      B("Generate cards", () => builder("cards"), "layers") +
        P("New flashcard", () => addCard(), "plus"),
    ) + subject(sub, (e) => go(page, e.currentTarget.value))
  );
}
function cards() {
  const deck = D.deck.filter((c) => c.s === sub),
    card = deck[index];
  if (!card)
    return (
      practiceHeader() +
      "<p>Write your first card or save a tutor reply.</p>" +
      B("Open AI Tutor", () => go(5))
    );
  function move(step) {
    index = (index + step + deck.length) % deck.length;
    flip = false;
    render();
  }
  return (
    practiceHeader() +
    `<div class=line><small>${index + 1} of ${deck.length}</small>${X(
      "trash-2",
      () => {
        if (confirm("Delete flashcard?")) {
          D.deck.splice(D.deck.indexOf(card), 1);
          go(6);
        }
      },
      "Delete flashcard",
    )}</div>` +
    B(
      esc(flip ? card.a : card.q),
      () => {
        flip = !flip;
        render();
      },
      "",
      "card flip",
      "Flip flashcard",
    ) +
    `<div class=line>${B("Previous", () => move(-1), "arrow-left")}<small>Tap to flip</small>${B("Next", () => move(1), "arrow-right")}</div>`
  );
}
let choices = [];
function quiz() {
  const deck = D.deck.filter((c) => c.s === sub),
    answers = [...new Set(deck.map((c) => c.a))];
  if (answers.length < 2)
    return (
      practiceHeader() +
      "<p>Save at least two flashcards with different answers in this notebook to start a quiz.</p>" +
      B("View flashcards", () => go(6))
    );
  const card = deck[index];
  if (!card)
    return (
      practiceHeader() +
      `<h2>${score} of ${deck.length} correct</h2>` +
      P("Try again", () => go(7))
    );
  if (!choices.length) {
    const alternatives = answers.filter((x) => x !== card.a);
    choices = [card.a];
    while (choices.length < 4 && alternatives.length)
      choices.splice(
        Math.floor(Math.random() * (choices.length + 1)),
        0,
        alternatives.splice(
          Math.floor(Math.random() * alternatives.length),
          1,
        )[0],
      );
  }
  return (
    practiceHeader() +
    `<section class="card stack"><small>Question ${index + 1} of ${deck.length}</small><h2 dir=auto>${esc(card.q)}</h2><div class=stack id=options>${map(
      choices,
      (x) =>
        B(
          esc(x),
          () => {
            const ok = x === card.a;
            score += Number(ok);
            D.scores.push({ s: sub, d: today, ok });
            save();
            paint(
              $("options"),
              (ok ? "Correct" : "Correct answer: " + esc(card.a)) +
                P(
                  index + 1 === deck.length ? "Show score" : "Next question",
                  () => {
                    index++;
                    choices = [];
                    render();
                  },
                ),
            );
          },
          "",
          "left",
        ),
    )}</div></section>`
  );
}

function analytics() {
  let match = (e) =>
      e.d >= add(1 - period) && e.d <= today && (sf < 0 || e.s === sf),
    a = D.events.filter((e) => match(e) && ["Study", "Revision"].includes(e.k)),
    q = D.scores.filter(match),
    all = D.events.filter((e) => e.k === "Study" && (sf < 0 || e.s === sf));
  return (
    head("Progress Analytics", filters()) +
    `<div class=row>${map([1, 7, 30], (v, i) =>
      B(
        ["Today", "7 days", "30 days"][i],
        (event) => {
          period = v;
          render();
        },
        "",
        v === period ? "on" : "",
      ),
    )}</div><div class="grid stats-grid">${map(["Hours studied", "Completed", "Pending", "Quiz correct", "Revisions", "Active days", "Plan completed"], (x, i) => `<div class=card><p>${x}</p><h2>${[(sum(done(a)) / 60).toFixed(1), done(a).length, a.length - done(a).length, q.filter((e) => e.ok).length + " / " + q.length, done(a).filter((e) => e.k === "Revision").length, new Set(done(a).map((e) => e.d)).size, pct(all) + "%"][i]}</h2></div>`)}</div>${chart(a)}<div class="card stack"><h3>Subject progress</h3>${map(subjects, (s, i) => (sf < 0 || sf === i ? `<label>${esc(s)} · ${pct(a.filter((e) => e.s === i))}%<progress max=100 value="${pct(a.filter((e) => e.s === i))}"></progress></label>` : ""))}</div>`
  );
}
function clock() {
  return (
    String(Math.floor(timer / 60)).padStart(2, "0") +
    ":" +
    String(timer % 60).padStart(2, "0")
  );
}
function reset(n = mode === "Study" ? 25 : +D.rest) {
  timer = n * 60;
  running = false;
  render();
}
function well() {
  return (
    head(
      "Wellbeing",
      B(
        "Adjust workload",
        (event) => {
          preferences();
        },
        "sliders-horizontal",
      ),
    ) +
    `<div class=cols><div class="card stack"><h3>Pomodoro focus timer</h3><div class=row>${map(
      ["Study", "Break"],
      (x) =>
        B(
          x,
          (event) => {
            mode = x;
            reset();
          },
          "",
          x === mode ? "on" : "",
        ),
    )}</div><center id=clock style="font-size:4rem;font-weight:650">${clock()}</center><div class="row cta">${
      P(
        running ? "Pause" : "Start",
        (event) => {
          running = !running;
          end = Date.now() + timer * 1000;
          render();
        },
        running ? "pause" : "play",
      ) +
      B("Reset", (event) => {
        reset();
      }) +
      B(
        "Custom",
        (event) => {
          customTime();
        },
        "clock",
      )
    }</div></div><div class="card stack"><h3>Daily workload</h3>${sum(daily())} min planned · ${sum(done(daily()))} min studied<progress value="${sum(daily())}" max="${D.hours * 60}"></progress>Try a ${D.rest}-minute break after each session.<h3>How do you feel?</h3><div class=row>${map(
      ["Tired", "Okay", "Focused"],
      (x) =>
        B(
          x,
          (event) => {
            D.mood = x;
            render();
          },
          "",
          D.mood === x ? "on" : "",
        ),
    )}</div>${
      D.mood === "Tired"
        ? B("Take a break", (event) => {
            mode = "Break";
            reset();
          })
        : ""
    }</div></div>${chart(weekData())}`
  );
}
function customTime() {
  let n = Number(prompt("Minutes (1–180)"));
  if (n >= 1 && n <= 180) reset(Math.round(n));
}
setInterval(() => {
  if (running) {
    timer = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    if ($("clock")) $("clock").textContent = clock();
    if (!timer) {
      running = false;
      msg("Session finished. Time to pause.");
      render();
    }
  }
}, 500);

function reminders() {
  return list(
    D.events.filter(
      (e) =>
        e.status === "Pending" &&
        e.d >= today &&
        (e.k === "Exam"
          ? D.alerts.includes(1) && e.d <= add(7)
          : e.d === today &&
            ((e.k === "Study" && D.alerts.includes(0)) ||
              (e.k === "Revision" && D.alerts.includes(2)))),
    ),
  ).map((e) => ({ ...e, read: D.messages.some((m) => m.id === e.id) }));
}
function notifications() {
  const items = reminders();
  return (
    head(
      "Notifications",
      items.some((e) => !e.read)
        ? B("Mark all as read", () => {
            D.messages = items.map(({ id }) => ({ id }));
            render();
          })
        : "",
    ) +
    (map(items, (e) =>
      B(
        esc(e.title) + " · " + fmt(e.d) + " " + e.t,
        () => {
          if (!e.read) D.messages.push({ id: e.id });
          save();
          edit(e.id);
        },
        e.read ? "check" : "bell",
        "left",
      ),
    ) ||
      "<p>Today’s sessions and exams in the next seven days will appear here.</p>")
  );
}
function settings() {
  return (
    head("Settings") +
    form(
      `<div class=grid><div class="card stack"><h3>Profile</h3>${personal()}${sel("Appearance", "theme", ["Light", "Dark", "System"], D.theme)}${field("Text size", "size", D.size, "number", "min=14 max=21 required")}${sel("Week starts", "week", ["Monday", "Sunday"], D.week)}<label class=row><input type=checkbox name=reduce ${D.reduce ? "checked" : ""}>Reduced motion</label></div><div class="card stack"><h3>Study preferences</h3>${study()}</div><div class="card stack"><h3>Reminders</h3>${check(prefs, "alerts", D.alerts)}<h3>Privacy</h3>AI requests share your prompt, selected excerpts and up to five recent messages with the provider.${B(
        "Clear conversations",
        (event) => {
          D.chat = [];
          save();
          msg("Chat cleared");
        },
      )}</div></div>`,
      saveSettings,
      "Save settings",
    ) +
    B("Sign out", (event) => {
      logout();
    })
  );
}
function saveSettings(o, f) {
  o.reduce = !!o.reduce;
  apply(o, f);
}

function search() {
  modal(
    "Search KYRIX",
    `<input id=searchbox autofocus placeholder="Pages, subjects, topics…" data-input="${bind(
      (event) => {
        results(event.currentTarget.value);
      },
    )}"><div id=results></div>`,
  );
  results("");
}
function results(q) {
  paint(
    $("results"),
    map([...names, ...subjects, ...D.events.map((e) => e.title)], (s, i) =>
      s.toLowerCase().includes(q.toLowerCase())
        ? B(
            esc(s),
            () =>
              i < 13
                ? go(i)
                : i < 13 + subjects.length
                  ? go(5, i - 13)
                  : edit(D.events[i - 13 - subjects.length].id),
            "",
            "wide flat left",
          )
        : "",
    ) || empty,
  );
}
document.onkeydown = (e) => {
  if (
    account &&
    page !== 5 &&
    !document.querySelector("dialog[open]") &&
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "k"
  ) {
    e.preventDefault();
    search();
  }
  if (e.key === "Escape" && drawer && !document.querySelector("dialog[open]")) {
    collapse();
  }
};

function App() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const routeIndex = pageRoutes.indexOf(pathname);

  React.useEffect(() => {
    root = document.getElementById("app-content");
    routerNavigate = navigate;
    if (routeIndex < 0) {
      routerPath = "/";
      return;
    }
    routerPath = pathname;
    if (account && page !== routeIndex) go(routeIndex, sub, false);
  }, [navigate, pathname]);

  React.useEffect(() => {
    boot();
  }, []);

  if (routeIndex < 0) return <Navigate to="/" replace />;

  return (
    <div id="app-content">
      <div className="app-loading" role="status">
        Opening KYRIX…
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Routes>
      <Route path="*" element={<App />} />
    </Routes>
  </BrowserRouter>,
);
