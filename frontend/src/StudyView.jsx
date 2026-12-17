import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import parse, { attributesToProps, domToReact } from "html-react-parser";
import {
  House,
  Menu,
  Palette,
  Timer,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleUser,
  Clock,
  Download,
  Ellipsis,
  FileText,
  FolderOpen,
  HeartPulse,
  History,
  Layers,
  LayoutDashboard,
  Library,
  Link,
  ListChecks,
  LogOut,
  MessagesSquare,
  Moon,
  PanelLeft,
  Pause,
  Pen,
  Play,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
const icons = {
  House,
  Menu,
  Palette,
  Timer,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleUser,
  Clock,
  Download,
  Ellipsis,
  FileText,
  FolderOpen,
  HeartPulse,
  History,
  Layers,
  LayoutDashboard,
  Library,
  Link,
  ListChecks,
  LogOut,
  MessagesSquare,
  Moon,
  PanelLeft,
  Pause,
  Pen,
  Play,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  X,
};
const roots = new WeakMap(),
  actions = new Map();
let serial = 0;
export function bind(fn) {
  if (!fn) return "";
  const id = String(++serial);
  actions.set(id, fn);
  return id;
}
const events = {
  click: "onClick",
  submit: "onSubmit",
  change: "onChange",
  contextmenu: "onContextMenu",
  dragover: "onDragOver",
  dragstart: "onDragStart",
  drop: "onDrop",
  input: "onInput",
};
function StudyView({ markup, handlers }) {
  const options = {
    replace(node) {
      if (!node.attribs) return;
      const attrs = node.attribs;
      if (attrs["data-lucide"]) {
        const Icon =
          icons[
            attrs["data-lucide"]
              .split("-")
              .map((x) => x[0].toUpperCase() + x.slice(1))
              .join("")
          ];
        return Icon ? <Icon data-lucide={attrs["data-lucide"]} /> : <i />;
      }
      if (
        node.name === "select" ||
        Object.keys(attrs).some((k) => k.startsWith("data-"))
      ) {
        const props = attributesToProps(attrs, node.name);
        for (const [event, key] of Object.entries(events)) {
          const id = attrs["data-" + event];
          if (id) props[key] = handlers.get(id);
          delete props["data-" + event];
        }
        if (node.name === "select") {
          props.defaultValue = node.children.find(
            (c) => c.attribs?.selected !== undefined,
          )?.attribs.value;
          for (const c of node.children)
            if (c.attribs) delete c.attribs.selected;
        }
        return React.createElement(
          node.name,
          props,
          node.children.length ? domToReact(node.children, options) : undefined,
        );
      }
    },
  };
  return parse(markup, options);
}
export function paint(element, markup) {
  if (!roots.has(element)) roots.set(element, createRoot(element));
  const handlers = new Map(actions);
  actions.clear();
  flushSync(() =>
    roots
      .get(element)
      .render(<StudyView key={++serial} markup={markup} handlers={handlers} />),
  );
}

export function mount(element, component) {
  if (!roots.has(element)) roots.set(element, createRoot(element));
  flushSync(() => roots.get(element).render(component));
}
