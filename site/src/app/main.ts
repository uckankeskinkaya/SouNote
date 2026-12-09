// SouNote Web: Android uygulamasının ders kataloğunu (haftalar, dersler, sınav takvimi) ve not ortalaması hesabını
// tarayıcıda gösterir. iPhone/iPad'de "Ana ekrana ekle" ile uygulama gibi açılır, çevrimdışı da çalışır (sw.js).
import "./app.css";

// ---------- Katalog ----------
interface Resource { title: string; url?: string; kind: string; week?: number; day?: number; order?: number; missing?: boolean }
interface Topic { id: string; name: string; resources: Resource[] }
interface Course { id: string; name: string; color: string; topics: Topic[] }
interface Exam { id: string; title: string; date: string; time: string; slot: string; kind: string; place: string; notes: string; topics: string[] }
interface WeekItem { week: number; day: number; title: string; kind: string; order: number }
interface Catalog { updated: string; termStart: string; courses: Course[]; exams: Exam[]; weekItems: WeekItem[] }

const DAY = 86_400_000;
const DAYS = ["", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Bu hafta"];
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const KIND: Record<string, string> = { pdf: "PDF", pptx: "Sunum", docx: "Word", audio: "Ses", video: "Video", link: "Bağlantı" };

let cat: Catalog;
const app = document.getElementById("app")!;

function parseDate(s: string, time = "00:00"): Date {
  const [y, m, d] = s.split("-").map(Number);
  const [h, mi] = (time || "00:00").split(":").map(Number);
  return new Date(y, m - 1, d, h || 0, mi || 0);
}
function termStart(): Date { return parseDate(cat.termStart); }
function weekOf(t: Date): number {
  const diff = t.getTime() - termStart().getTime();
  return diff < 0 ? 0 : Math.floor(diff / (7 * DAY)) + 1;
}
function weekRange(w: number): string {
  const a = new Date(termStart().getTime() + (w - 1) * 7 * DAY);
  const b = new Date(a.getTime() + 4 * DAY);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${MONTHS[a.getMonth()]}`
    : `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
}
function fmtDate(d: Date): string { return `${d.getDate()} ${MONTHS[d.getMonth()]}`; }

/** Haftanın kaynakları gün gün: katalogdaki dosyalar + Drive'da olmayan yer tutucular. */
function weekResources(w: number): Map<number, Resource[]> {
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
function weeks(): number[] {
  const s = new Set<number>();
  for (const c of cat.courses) for (const t of c.topics) for (const r of t.resources) if (r.week) s.add(r.week);
  for (const it of cat.weekItems) s.add(it.week);
  return [...s].sort((a, b) => a - b);
}
function topicById(id: string): { course: Course; topic: Topic } | null {
  for (const c of cat.courses) for (const t of c.topics) if (t.id === id) return { course: c, topic: t };
  return null;
}

// ---------- Sınav türü (Android ExamKind.kt ile aynı) ----------
type ExamType = { label: string; color: string; icon: string };
const T: Record<string, ExamType> = {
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
/** Tür önce sınavın adından çıkarılır; ad bir şey söylemiyorsa açıklamaya bakılır ("reading ve writing yok" gibi notlar adı ezmesin). */
function examType(e: Exam): ExamType {
  return typeOf(e.title, e.kind) ?? typeOf(e.notes, e.kind) ?? T.QUIZ;
}

// ---------- Simgeler ----------
const ICONS: Record<string, string> = {
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  book: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10"/>',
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
  share: '<path d="M12 3v12M8 7l4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  android: '<path d="M7 9h10v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1zM7 9a5 5 0 0 1 10 0M9 6 8 4M15 6l1-2M9.5 7.5h.01M14.5 7.5h.01"/>',
};
const icon = (n: string, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] ?? ICONS.pdf}</svg>`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function kindIcon(k: string): string {
  return k === "audio" ? "audio" : k === "video" ? "video" : k === "link" ? "link" : "pdf";
}
function resourceRow(r: Resource): string {
  const k = KIND[r.kind] ?? r.kind.toUpperCase();
  if (r.missing || !r.url)
    return `<div class="row muted">${icon(kindIcon(r.kind), "i ri")}<div class="grow"><div class="t">${esc(r.title)}</div><div class="s">${r.kind === "link" ? "Derste" : "Drive'da yok · kitap/çalışma kitabı"}</div></div></div>`;
  return `<a class="row" href="${esc(r.url)}" target="_blank" rel="noopener">${icon(kindIcon(r.kind), "i ri k-" + r.kind)}<div class="grow"><div class="t">${esc(r.title)}</div><div class="s">${k}</div></div>${icon("next", "i chev")}</a>`;
}

// ---------- Ekranlar ----------
function header(title: string, sub = "", back = ""): string {
  return `<header class="top">${back ? `<a class="iconbtn" href="${back}" aria-label="Geri">${icon("back")}</a>` : ""}<div><h1>${esc(title)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div></header>`;
}

function upcoming(limit: number): Exam[] {
  const now = Date.now();
  return cat.exams
    .filter((e) => parseDate(e.date, e.time).getTime() + 2 * 3600_000 > now)
    .sort((a, b) => parseDate(a.date, a.time).getTime() - parseDate(b.date, b.time).getTime())
    .slice(0, limit);
}
function daysLeft(e: Exam): string {
  const d = parseDate(e.date, e.time);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const n = Math.round((day.getTime() - today.getTime()) / DAY);
  return n < 0 ? "Geçti" : n === 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün`;
}
function examRow(e: Exam): string {
  const t = examType(e);
  const d = parseDate(e.date, e.time);
  const left = daysLeft(e);
  return `<a class="row" href="#/sinav/${e.id}"><span class="badge" style="--c:${t.color}">${icon(t.icon)}</span><div class="grow"><div class="t">${esc(e.title)}</div><div class="s">${fmtDate(d)}${e.slot ? " · " + esc(e.slot) : e.time ? " · " + e.time : ""} · ${t.label}</div></div><span class="${left === "Bugün" ? "pill" : "left"}" style="--c:${t.color}">${left}</span></a>`;
}

function homeView(): string {
  const now = new Date();
  const w = weekOf(now);
  const h = now.getHours();
  const hello = h < 6 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : "İyi akşamlar";
  const dayIdx = now.getDay(); // 0 pazar
  const today = dayIdx >= 1 && dayIdx <= 5 ? weekResources(w).get(dayIdx) ?? [] : [];
  const ups = upcoming(4);
  return `${header(hello, `${now.getDate()} ${MONTHS[now.getMonth()]} ${["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"][dayIdx]}${w > 0 ? " · Hafta " + w : ""}`)}
  ${today.length ? `<section><div class="sh"><h2>Bugün derste</h2><a href="#/hafta/${w}">Tüm hafta</a></div><div class="card list">${today.map(resourceRow).join("")}</div></section>` :
    w > 0 ? `<section><div class="sh"><h2>Bu hafta</h2></div><a class="card cta" href="#/hafta/${w}"><div><div class="t">Hafta ${w} kaynakları</div><div class="s">${weekRange(w)}</div></div>${icon("next", "i chev")}</a></section>` : ""}
  <section><div class="sh"><h2>Yaklaşanlar</h2><a href="#/takvim">Takvim</a></div><div class="card list">${ups.map(examRow).join("") || `<div class="empty">Yaklaşan sınav yok</div>`}</div></section>
  <section><div class="sh"><h2>Hızlı başla</h2></div><div class="tiles">
    <a class="tile" href="#/calis">${icon("book")}<span>Haftalar</span></a>
    <a class="tile" href="#/dersler">${icon("pdf")}<span>Dersler</span></a>
    <a class="tile" href="#/not">${icon("calc")}<span>Not ortalaması</span></a>
  </div></section>
  <section class="foot"><a class="card cta" href="../" ><div><div class="t">Android'de tam uygulama</div><div class="s">PDF'e kalemle not, bilgi kartları, asistan</div></div>${icon("android", "i chev")}</a>
  <p class="note">Katalog güncellemesi: ${esc(cat.updated)}</p></section>`;
}

function weeksView(): string {
  const now = weekOf(new Date());
  const ws = weeks().filter((w) => w > 0).reverse();
  return `${header("Çalış", "Haftanın kaynakları gün gün")}
  <nav class="seg"><a class="on" href="#/calis">Haftalar</a><a href="#/dersler">Dersler</a></nav>
  <div class="card list">${ws.map((w) => {
    const n = [...weekResources(w).values()].reduce((a, b) => a + b.filter((r) => !r.missing).length, 0);
    return `<a class="row" href="#/hafta/${w}"><span class="num${w === now ? " cur" : ""}">${w}</span><div class="grow"><div class="t">Hafta ${w}${w === now ? " · bu hafta" : ""}</div><div class="s">${weekRange(w)} · ${n} kaynak</div></div>${icon("next", "i chev")}</a>`;
  }).join("")}</div>`;
}

function weekView(w: number): string {
  const by = weekResources(w);
  const order = [1, 2, 3, 4, 5, 6, 0];
  return `${header(`Hafta ${w}`, weekRange(w), "#/calis")}
  ${order.filter((d) => by.has(d)).map((d) => `<section><div class="sh"><h2>${d === 0 ? "Kendi çalışman" : DAYS[d]}</h2></div><div class="card list">${by.get(d)!.map(resourceRow).join("")}</div></section>`).join("")}`;
}

function coursesView(): string {
  return `${header("Çalış", "Konu konu kaynaklar")}
  <nav class="seg"><a href="#/calis">Haftalar</a><a class="on" href="#/dersler">Dersler</a></nav>
  ${cat.courses.filter((c) => c.id !== "auto").map((c) => `<section><div class="sh"><h2><i class="dot" style="background:${c.color}"></i>${esc(c.name)}</h2></div><div class="card list">${c.topics.map((t) => `<a class="row" href="#/konu/${t.id}"><div class="grow"><div class="t">${esc(t.name)}</div><div class="s">${t.resources.length} kaynak</div></div>${icon("next", "i chev")}</a>`).join("")}</div></section>`).join("")}`;
}

function topicView(id: string): string {
  const f = topicById(id);
  if (!f) return notFound();
  const res = [...f.topic.resources].sort((a, b) => (a.week ?? 99) - (b.week ?? 99));
  return `${header(f.topic.name, f.course.name, "#/dersler")}<div class="card list">${res.map((r) => resourceRow(r).replace('<div class="s">', `<div class="s">${r.week ? "Hafta " + r.week + " · " : ""}`)).join("")}</div>`;
}

function calendarView(): string {
  const now = Date.now();
  const sorted = [...cat.exams].sort((a, b) => parseDate(a.date, a.time).getTime() - parseDate(b.date, b.time).getTime());
  const next = sorted.filter((e) => parseDate(e.date, e.time).getTime() + 2 * 3600_000 > now);
  const past = sorted.filter((e) => !next.includes(e)).reverse();
  const legend = Object.values(T).map((t) => `<span class="lg"><i style="background:${t.color}"></i>${t.label}</span>`).join("");
  return `${header("Takvim", "Sınavlar, sunumlar ve ödevler")}
  <div class="legend">${legend}</div>
  <section><div class="sh"><h2>Yaklaşanlar</h2></div><div class="card list">${next.map(examRow).join("") || `<div class="empty">Yaklaşan yok</div>`}</div></section>
  ${past.length ? `<section><div class="sh"><h2>Geçmiş</h2></div><div class="card list past">${past.map(examRow).join("")}</div></section>` : ""}`;
}

function examView(id: string): string {
  const e = cat.exams.find((x) => x.id === id);
  if (!e) return notFound();
  const t = examType(e);
  const d = parseDate(e.date, e.time);
  const topics = e.topics.map(topicById).filter(Boolean) as { course: Course; topic: Topic }[];
  return `${header(e.title, `${fmtDate(d)} ${d.getFullYear()}${e.time ? " · " + e.time : ""}${e.slot ? " · " + e.slot : ""}`, "#/takvim")}
  <div class="card hero" style="--c:${t.color}"><span class="badge big" style="--c:${t.color}">${icon(t.icon)}</span><div><div class="t">${t.label}</div><div class="cd">${daysLeft(e)}</div></div></div>
  ${e.notes ? `<p class="body">${esc(e.notes)}</p>` : ""}
  ${topics.length ? `<section><div class="sh"><h2>Konular</h2></div><div class="card list">${topics.map(({ course, topic }) => `<a class="row" href="#/konu/${topic.id}"><i class="dot" style="background:${course.color}"></i><div class="grow"><div class="t">${esc(topic.name)}</div><div class="s">${esc(course.name)} · ${topic.resources.length} kaynak</div></div>${icon("next", "i chev")}</a>`).join("")}</div></section>` : ""}`;
}

// ---------- Not ortalaması (Ankara Ü. YDYO şablonu, Android GradesDialog ile aynı) ----------
const TERM: [string, string, number][] = [
  ["q1", "Kısa sınav 1 (Quiz 1)", 10], ["w1", "Yazma 1", 10], ["p1", "Ara sınav 1 (Progress Test 1)", 20], ["s1", "Sözlü 1", 10],
  ["s2", "Sözlü 2", 10], ["q2", "Kısa sınav 2 (Quiz 2)", 10], ["p2", "Ara sınav 2 (Progress Test 2)", 20], ["w2", "Yazma 2", 10],
];
const KEY = "sounote-web-grades";
function loadGrades(): Record<string, string> { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } }
function saveGrades(g: Record<string, string>) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* özel pencere */ } }

function gradesView(): string {
  const g = loadGrades();
  return `${header("Not ortalaması", "Kur içi %40 + Kur Atlama Sınavı %60 · geçme 70")}
  <section><div class="sh"><h2>Kur içi notlar</h2></div><div class="card list form">${TERM.map(([k, n, w]) => `<label class="row"><div class="grow"><div class="t">${n}</div><div class="s">%${w}</div></div><input inputmode="decimal" data-k="${k}" value="${esc(g[k] ?? "")}" placeholder="–"></label>`).join("")}</div></section>
  <section><div class="card result" id="res"></div></section>
  <section><div class="sh"><h2>Kur Atlama Sınavı (isteğe bağlı)</h2></div><div class="card list form"><label class="row"><div class="grow"><div class="t">Gateway notu</div><div class="s">Girersen final notunu hesaplar</div></div><input inputmode="decimal" data-k="kas" value="${esc(g.kas ?? "")}" placeholder="–"></label></div></section>
  <p class="note">Notlar sadece bu cihazda, tarayıcıda saklanır. Kaynak: YDYO Öğrenci El Kitabı 2026-2027.</p>`;
}
function computeGrades() {
  const g = loadGrades();
  let got = 0, done = 0;
  for (const [k, , w] of TERM) {
    const v = parseFloat((g[k] ?? "").replace(",", "."));
    if (!isNaN(v)) { got += (v * w) / 100; done += w; }
  }
  const el = document.getElementById("res");
  if (!el) return;
  if (!done) { el.innerHTML = `<div class="s">Notlarını gir, ortalaman ve Gateway'de gereken not hesaplansın.</div>`; return; }
  const pct = (got / done) * 100;
  const left = 100 - done;
  const kas = parseFloat((g.kas ?? "").replace(",", "."));
  const need = (term: number) => Math.max(0, (70 - 0.4 * term) / 0.6);
  const lines: string[] = [];
  lines.push(`<div class="big">${got.toFixed(1)} <span>/ ${done}</span></div><div class="s">Notlanan kısımda başarı: <b>%${pct.toFixed(1)}</b>${left ? ` · notlanmamış: %${left}` : ""}</div>`);
  if (left > 0) {
    const scen = [60, 75, 90].map((a) => { const term = got + (a * left) / 100; return `<tr><td>Kalanlar ${a}</td><td>${term.toFixed(1)}</td><td>${need(term).toFixed(1)}</td></tr>`; }).join("");
    lines.push(`<table><tr><th>Kalanların ortalaması</th><th>Kur içi</th><th>Gateway'de gereken</th></tr>${scen}</table>`);
  } else {
    lines.push(`<div class="s">Kur içi notun <b>${got.toFixed(1)}</b> · Gateway'de gereken: <b>${need(got).toFixed(1)}</b></div>`);
  }
  if (!isNaN(kas) && left === 0) {
    const fin = 0.4 * got + 0.6 * kas;
    lines.push(`<div class="final ${fin >= 70 ? "ok" : "bad"}">Final: ${fin.toFixed(1)} · ${fin >= 70 ? "Geçiyorsun" : "70'in altında"}</div>`);
  } else if (!isNaN(kas)) {
    const minTerm = (70 - 0.6 * kas) / 0.4;
    lines.push(`<div class="s">Gateway ${kas} alırsan kur içi notunun en az <b>${Math.max(0, minTerm).toFixed(1)}</b> olması yeter; bunun için kalanlardan ortalama <b>${Math.max(0, ((minTerm - got) / left) * 100).toFixed(0)}</b> gerekir.</div>`);
  }
  el.innerHTML = lines.join("");
}

function notFound(): string { return `${header("Bulunamadı", "", "#/")}<p class="body">Bu sayfa yok.</p>`; }

// ---------- Yönlendirme ----------
const NAV: [string, string, string, string[]][] = [
  ["#/", "Bugün", "home", ["", "/"]],
  ["#/calis", "Çalış", "book", ["/calis", "/hafta", "/dersler", "/konu"]],
  ["#/takvim", "Takvim", "cal", ["/takvim", "/sinav"]],
  ["#/not", "Not", "calc", ["/not"]],
];
function render() {
  const path = location.hash.replace(/^#/, "") || "/";
  const [, a, b] = path.split("/");
  let html: string;
  if (!a) html = homeView();
  else if (a === "calis") html = weeksView();
  else if (a === "hafta") html = weekView(Number(b));
  else if (a === "dersler") html = coursesView();
  else if (a === "konu") html = topicView(b);
  else if (a === "takvim") html = calendarView();
  else if (a === "sinav") html = examView(b);
  else if (a === "not") html = gradesView();
  else html = notFound();
  const active = NAV.find(([, , , ps]) => ps.some((p) => (p === "" || p === "/" ? !a : path.startsWith(p))))?.[0];
  app.innerHTML = `<nav class="nav">${NAV.map(([h, l, i]) => `<a href="${h}" class="${h === active ? "on" : ""}">${icon(i)}<span>${l}</span></a>`).join("")}</nav><main>${html}</main>`;
  window.scrollTo(0, 0);
  if (a === "not") {
    computeGrades();
    app.querySelectorAll<HTMLInputElement>("input[data-k]").forEach((inp) =>
      inp.addEventListener("input", () => { const g = loadGrades(); g[inp.dataset.k!] = inp.value.trim(); saveGrades(g); computeGrades(); }),
    );
  }
}

async function boot() {
  app.innerHTML = `<div class="loading">SouNote yükleniyor…</div>`;
  try {
    const res = await fetch("catalog.json", { cache: "no-cache" });
    cat = await res.json();
  } catch {
    app.innerHTML = `<div class="loading">Katalog yüklenemedi. İnternet bağlantını kontrol et.</div>`;
    return;
  }
  window.addEventListener("hashchange", render);
  render();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => undefined);
}
boot();
