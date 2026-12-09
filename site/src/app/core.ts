// SouNote Web ortak parçaları: katalog, tarih yardımcıları, simgeler, kalıcı depo, yönlendirme.

export interface Resource { title: string; url?: string; kind: string; week?: number; day?: number; order?: number; missing?: boolean }
export interface Topic { id: string; name: string; resources: Resource[] }
export interface Course { id: string; name: string; color: string; topics: Topic[] }
export interface Exam { id: string; title: string; date: string; time: string; slot: string; kind: string; place: string; notes: string; topics: string[] }
export interface WeekItem { week: number; day: number; title: string; kind: string; order: number }
export interface Catalog { updated: string; termStart: string; courses: Course[]; exams: Exam[]; weekItems: WeekItem[] }

export const DAY = 86_400_000;
export const DAYS = ["", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Bu hafta"];
export const WEEKDAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
export const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const KIND: Record<string, string> = { pdf: "PDF", pptx: "Sunum", docx: "Word", audio: "Ses", video: "Video", link: "Bağlantı" };

export let cat: Catalog;
export function setCatalog(c: Catalog) { cat = c; }

// ---------- tarih ----------
export function parseDate(s: string, time = "00:00"): Date {
  const [y, m, d] = s.split("-").map(Number);
  const [h, mi] = (time || "00:00").split(":").map(Number);
  return new Date(y, m - 1, d, h || 0, mi || 0);
}
export const termStart = () => parseDate(cat.termStart);
export function weekOf(t: Date): number {
  const diff = t.getTime() - termStart().getTime();
  return diff < 0 ? 0 : Math.floor(diff / (7 * DAY)) + 1;
}
export function weekRange(w: number): string {
  const a = new Date(termStart().getTime() + (w - 1) * 7 * DAY);
  const b = new Date(a.getTime() + 4 * DAY);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${MONTHS[a.getMonth()]}`
    : `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
}
export const fmtDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
export function dayKey(d = new Date()): string { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

// ---------- katalog yardımcıları ----------
export function weekResources(w: number): Map<number, Resource[]> {
  const all: Resource[] = [];
  for (const c of cat.courses) for (const t of c.topics) for (const r of t.resources) if (r.week === w) all.push(r);
  for (const it of cat.weekItems) if (it.week === w) all.push({ title: it.title, kind: it.kind, week: w, day: it.day, order: it.order, missing: true });
  const seen = new Set<string>();
  const byDay = new Map<number, Resource[]>();
  for (const r of all.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    const key = r.title + (r.url ?? "");
    if (seen.has(key)) continue;
    seen.add(key);
    const d = r.day ?? 6;
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d)!.push(r);
  }
  return byDay;
}
export function weeks(): number[] {
  const s = new Set<number>();
  for (const c of cat.courses) for (const t of c.topics) for (const r of t.resources) if (r.week) s.add(r.week);
  for (const it of cat.weekItems) s.add(it.week);
  return [...s].sort((a, b) => a - b);
}
export function topicById(id: string): { course: Course; topic: Topic } | null {
  for (const c of cat.courses) for (const t of c.topics) if (t.id === id) return { course: c, topic: t };
  return null;
}
export const studyCourses = () => cat.courses.filter((c) => c.id !== "auto");
export function driveId(url?: string): string | null { return url?.match(/\/d\/([^/]+)/)?.[1] ?? null; }

// ---------- sınav türü (Android ExamKind.kt ile aynı) ----------
export type ExamType = { label: string; color: string; icon: string };
export const T: Record<string, ExamType> = {
  QUIZ: { label: "Sınav", color: "#C2410C", icon: "quiz" },
  WRITING: { label: "Writing", color: "#BE185D", icon: "pen" },
  SPEAKING: { label: "Speaking", color: "#0369A1", icon: "mic" },
  PRESENTATION: { label: "Sunum", color: "#7C3AED", icon: "slides" },
  LISTENING: { label: "Listening", color: "#B45309", icon: "headphones" },
  TASK: { label: "Ödev", color: "#15803D", icon: "check" },
  FINAL: { label: "Kur atlama", color: "#374151", icon: "trophy" },
};
function typeOf(text: string, kind: string): ExamType | null {
  const t = text.toLocaleLowerCase("tr");
  const has = (...w: string[]) => w.some((x) => t.includes(x));
  if (has("kur atlama", "yeterlik", "proficiency", "final", "gateway")) return T.FINAL;
  if (kind === "presentation" || has("sunum", "presentation")) return T.PRESENTATION;
  if (has("speaking", "konuşma", "sözlü", "video")) return T.SPEAKING;
  if (has("writing", "essay", "yazma", "paragraph")) return T.WRITING;
  if (has("listening", "dinleme")) return T.LISTENING;
  if (has("quiz", "progress test", "telafi", "sınav")) return T.QUIZ;
  if (kind === "task") return T.TASK;
  return null;
}
/** Tür önce sınavın adından çıkarılır; ad bir şey söylemiyorsa açıklamaya bakılır. */
export const examType = (e: Exam): ExamType => typeOf(e.title, e.kind) ?? typeOf(e.notes, e.kind) ?? T.QUIZ;
export function upcoming(limit: number): Exam[] {
  const now = Date.now();
  return cat.exams
    .filter((e) => parseDate(e.date, e.time).getTime() + 2 * 3600_000 > now)
    .sort((a, b) => parseDate(a.date, a.time).getTime() - parseDate(b.date, b.time).getTime())
    .slice(0, limit);
}
export function daysLeft(e: Exam): string {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = parseDate(e.date); day.setHours(0, 0, 0, 0);
  const n = Math.round((day.getTime() - today.getTime()) / DAY);
  return n < 0 ? "Geçti" : n === 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün`;
}

// ---------- simgeler ----------
const ICONS: Record<string, string> = {
  lasso: '<path d="M12 4c4.4 0 8 2.2 8 5s-3.6 5-8 5-8-2.2-8-5 3.6-5 8-5z" stroke-dasharray="2.5 2.5"/><path d="M7 13.5c-1 1.5-.5 3.5 1.5 3.5s2 2.5 0 3.5"/>',
  shape: '<rect x="3.5" y="11" width="9" height="9" rx="1"/><circle cx="16" cy="8" r="4.5"/>',
  tape: '<rect x="3" y="9" width="18" height="6" rx="1.5"/><path d="M7 9v6M11 9v6M15 9v6"/>',
  laser: '<path d="M4 20 14 10"/><circle cx="17" cy="7" r="2.5"/><path d="M17 2v1.5M22 7h-1.5M20.5 3.5l-1 1"/>',
  stamp: '<path d="M9 4h6l-1 7h4l1 4H5l1-4h4z"/><path d="M5 19h14"/>',
  layers: '<path d="m12 4 8 4.5-8 4.5-8-4.5z"/><path d="m4 12.5 8 4.5 8-4.5M4 16.5l8 4.5 8-4.5"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
  bookmark: '<path d="M7 4h10v16l-5-3.5L7 20z"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  book: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
  pdf: '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5"/>',
  audio: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  slides: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>',
  headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 21h6M10 17h4"/>',
  android: '<path d="M7 9h10v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1zM7 9a5 5 0 0 1 10 0M9 6 8 4M15 6l1-2"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
  task: '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 5V5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11h.1a2 2 0 1 1 0 4z"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  play: '<path d="M7 5v14l12-7z"/>',
  pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  note: '<path d="M5 4h10l4 4v12H5z"/><path d="M8 11h8M8 15h6"/>',
  map: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8 7l3 9M16 7l-3 9M8.5 6h7"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  fire: '<path d="M12 21c-4 0-7-3-7-7 0-3 2-5 3-7 1 2 2 3 3 3 0-3 1-5 3-7 1 3 5 6 5 11 0 4-3 7-7 7z"/>',
  download: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 19V8m0 0L7.5 12.5M12 8l4.5 4.5M5 4.5h14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  eraser: '<path d="M7 21h10M5.5 14.5l7-7 5 5-7 7H8z"/><path d="m12.5 7.5 3-3 5 5-3 3"/>',
  highlighter: '<path d="M9 15 4 20h5l1.5-1.5M9 15l6-11 5 3-6 11-5-3z"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-1V4.5a1.5 1.5 0 0 1 3 0V12m0-6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.6A5.5 5.5 0 0 1 5 18l-2.4-4.3a1.5 1.5 0 0 1 2.6-1.5L8 15"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
};
export const icon = (n: string, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] ?? ICONS.pdf}</svg>`;
export const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const kindIcon = (k: string) => (k === "audio" ? "audio" : k === "video" ? "video" : k === "link" ? "link" : "pdf");

export function header(title: string, sub = "", back = "", actions = ""): string {
  return `<header class="top">${back ? `<a class="iconbtn" href="${back}" aria-label="Geri">${icon("back")}</a>` : ""}<div class="grow"><h1>${esc(title)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div>${actions}</header>`;
}

// ---------- kalıcı depo (localStorage, hata vermez) ----------
export const store = {
  get<T>(key: string, def: T): T {
    try { const v = localStorage.getItem("sn:" + key); return v == null ? def : (JSON.parse(v) as T); } catch { return def; }
  },
  set(key: string, val: unknown) {
    try { localStorage.setItem("sn:" + key, JSON.stringify(val)); } catch { toast("Kaydedilemedi: tarayıcı depolaması dolu ya da kapalı"); }
  },
  del(key: string) { try { localStorage.removeItem("sn:" + key); } catch { /* yok */ } },
  keys(): string[] { try { return Object.keys(localStorage).filter((k) => k.startsWith("sn:")).map((k) => k.slice(3)); } catch { return []; } },
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- IndexedDB (PDF ve büyük dosyalar) ----------
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open("sounote", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("files"); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
export const files = {
  async get<T = unknown>(key: string): Promise<T | undefined> {
    const d = await db();
    return new Promise((res, rej) => { const q = d.transaction("files").objectStore("files").get(key); q.onsuccess = () => { const v = q.result; res((v && v.__blob instanceof ArrayBuffer ? new Blob([v.__blob], { type: v.type }) : v) as T); }; q.onerror = () => rej(q.error); });
  },
  async set(key: string, val: unknown): Promise<void> {
    // Blob yerine ArrayBuffer: Safari (özellikle gizli sekme) IndexedDB'de Blob saklayamıyor.
    if (val instanceof Blob) val = { __blob: await val.arrayBuffer(), type: val.type };
    const d = await db();
    return new Promise((res, rej) => { const t = d.transaction("files", "readwrite"); t.objectStore("files").put(val, key); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
  },
  async del(key: string): Promise<void> {
    const d = await db();
    return new Promise((res) => { const t = d.transaction("files", "readwrite"); t.objectStore("files").delete(key); t.oncomplete = () => res(); t.onerror = () => res(); });
  },
  async keys(): Promise<string[]> {
    const d = await db();
    return new Promise((res) => { const q = d.transaction("files").objectStore("files").getAllKeys(); q.onsuccess = () => res(q.result as string[]); q.onerror = () => res([]); });
  },
};

// ---------- küçük arayüz yardımcıları ----------
export function toast(msg: string, ms = 2600) {
  let el = document.getElementById("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout((el as any)._t);
  (el as any)._t = setTimeout(() => el!.classList.remove("on"), ms);
}
export function $(sel: string, root: ParentNode = document): HTMLElement | null { return root.querySelector(sel); }
export function on(root: ParentNode, sel: string, ev: string, fn: (e: Event, el: HTMLElement) => void) {
  root.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener(ev, (e) => fn(e, el)));
}
/** Basit Markdown: başlık, kalın, italik, kod, liste. Önce kaçışlanır, HTML enjekte edilemez. */
export function md(src: string): string {
  const lines = esc(src).split("\n");
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  const inline = (s: string) => s.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>").replace(/(^|\s)_([^_\n]+)_/g, "$1<i>$2</i>");
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const l of lines) {
    const ul = l.match(/^\s*[-*•]\s+(.*)/), ol = l.match(/^\s*\d+[.)]\s+(.*)/), h = l.match(/^(#{1,4})\s+(.*)/);
    if (ul || ol) { const want = ul ? "ul" : "ol"; if (list !== want) { close(); out.push(`<${want}>`); list = want; } out.push(`<li>${inline((ul ?? ol)![1])}</li>`); continue; }
    close();
    if (h) out.push(`<h4>${inline(h[2])}</h4>`);
    else if (l.trim()) out.push(`<p>${inline(l)}</p>`);
  }
  close();
  return out.join("");
}
/** Çalışma serisi: bugünü etkin gün olarak işaretler (Android activeDays gibi). */
export function markActive() {
  const days = store.get<string[]>("activeDays", []);
  const k = dayKey();
  if (!days.includes(k)) { days.push(k); store.set("activeDays", days.slice(-400)); }
}
export function streak(): number {
  const days = new Set(store.get<string[]>("activeDays", []));
  let n = 0; const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------- tema (Android: sistem/açık/koyu + vurgu rengi) ----------
export const ACCENTS: [string, string, string, string][] = [
  ["electric", "Elektrik", "#3346D3", "#8C9BFF"], ["sapphire", "Safir", "#1D5FAF", "#8DB9F2"], ["silver", "Gümüş", "#4B5563", "#B8C0CC"],
  ["emerald", "Zümrüt", "#0F7A55", "#6FD3A8"], ["rose", "Gül", "#BE1E5A", "#F48FB6"],
];
export function applyTheme() {
  const theme = store.get<"system" | "light" | "dark">("theme", "system");
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", theme);
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const a = ACCENTS.find((x) => x[0] === store.get("accent", "electric")) ?? ACCENTS[0];
  const c = dark ? a[3] : a[2];
  root.style.setProperty("--accent", c);
  root.style.setProperty("--accentSoft", `color-mix(in srgb, ${c} ${dark ? 22 : 12}%, ${dark ? "#1A1D24" : "#FFFFFF"})`);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", theme === "system" ? (m.getAttribute("media")?.includes("dark") ? "#111318" : "#F6F6F3") : dark ? "#111318" : "#F6F6F3"));
}
