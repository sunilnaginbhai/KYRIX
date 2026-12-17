import { api, apiUrl } from "./api";

export async function generateContent(payload, onUpdate, signal) {
  const response = await fetch(apiUrl("/api/generate"), {
    method: "POST",
    credentials: "include",
    headers: { "X-StudyPilot": "1", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Error(
      data?.error || "Unable to generate. Check your connection and try again.",
    );
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "",
    text = "";
  const items = [];
  try {
    while (true) {
      const part = await reader.read();
      if (part.done)
        throw Error("Generation stopped before completion. Try again.");
      buffer += part.value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.error) throw Error(event.error);
        if (event.done) return { items, text };
        if (event.text) text += event.text;
        if (event.item) items.push(event.item);
        onUpdate({ items: [...items], text });
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export function readable(file) {
  return (
    file.type === "Note" || file.extracted || /\.(txt|md)$/i.test(file.name)
  );
}
export async function readSource(file) {
  if (!file.size || file.size > 10485760)
    throw Error("Choose a nonempty file up to 10 MB.");
  if (/\.(txt|md)$/i.test(file.name))
    return (await file.slice(0, 60000).text()).trim().slice(0, 20000);
  if (!/\.pdf$/i.test(file.name)) return "";
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const loading = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  });
  try {
    const pdf = await loading.promise;
    let body = "";
    for (
      let i = 1;
      i <= Math.min(pdf.numPages, 30) && body.length < 20000;
      i++
    ) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      body +=
        content.items
          .filter((x) => "str" in x)
          .map((x) => x.str + (x.hasEOL ? "\n" : " "))
          .join("") + "\n";
    }
    return body.trim().slice(0, 20000);
  } finally {
    await loading.destroy();
  }
}

export async function storeSource(file, body) {
  const stored = await api("/files", "POST", file);
  return {
    ...stored,
    name: file.name,
    type: /\.pdf$/i.test(file.name) ? "PDF" : "File",
    body: body || file.name,
    extracted: Boolean(body),
    size: (file.size / 1024).toFixed(1) + " KB",
  };
}
export const localDate = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export function buildSlots({ start, days, at, duration, weeks }, events) {
  const len = Number(duration);
  const slots = [];
  const now = new Date();
  const earliest = minutes(at);
  for (let i = 0; i < 7 * weeks; i++) {
    const date = new Date(start + "T12:00");
    date.setDate(date.getDate() + i);
    const d = localDate(date);
    if (!days.includes(date.getDay()) || d < localDate(now)) continue;
    let t = earliest;
    if (d === localDate(now))
      t = Math.max(
        t,
        Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 5) * 5,
      );
    const existing = events
      .filter((e) => e.d === d && e.status !== "Skipped")
      .sort((a, b) => a.t.localeCompare(b.t));
    for (const e of existing) {
      const from = minutes(e.t);
      if (t + len > from && t < from + Number(e.len)) t = from + Number(e.len);
    }
    if (t + len <= 1440)
      slots.push({
        d,
        t:
          String(Math.floor(t / 60)).padStart(2, "0") +
          ":" +
          String(t % 60).padStart(2, "0"),
        len,
      });
  }
  return slots;
}

// Offline planning uses material headings and the student's own list of topics.
export function localRoadmap(goal, sources, count, priority = "Balanced") {
  const fromNotes = sources.flatMap((f) =>
    f.body
      .split(/\r?\n/)
      .map((t) => t.replace(/^[\s#*•-]+/, "").trim())
      .filter((t) => t.length > 2 && t.length <= 100),
  );
  const topics = [
    ...new Set([
      ...goal
        .split(/[,;\n]/)
        .map((t) => t.trim().slice(0, 100))
        .filter(Boolean),
      ...fromNotes,
    ]),
  ];
  if (!topics.length) topics.push(goal.trim().slice(0, 100));
  const actions = [
    [
      "Explore",
      "Read the relevant material. Write three key points and one open question.",
    ],
    [
      "Practise",
      "Work through two examples without notes. Mark anything that needs another attempt.",
    ],
    [
      "Recall",
      "Explain the main idea from memory, then check your notes for gaps.",
    ],
    [
      "Review",
      "Test yourself on the hardest points and record what still needs work.",
    ],
  ];
  if (priority === "Exam preparation")
    actions[0] = [
      "Exam practice",
      "Attempt a timed practice question, then check your working.",
    ];
  if (priority === "Revision")
    actions[0] = [
      "Recall",
      "Write what you remember before checking your notes. Mark gaps to revisit.",
    ];
  return Array.from({ length: count }, (_, i) => {
    const topic = topics[i % topics.length];
    const [title, task] =
      actions[
        count === 1
          ? 0
          : i === count - 1
            ? 3
            : Math.floor((i * 3) / (count - 1))
      ];
    return { title: title + " · " + topic, task: topic + " — " + task };
  });
}
