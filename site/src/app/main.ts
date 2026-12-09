// SouNote Web: Android uygulamasının web sürümü. iPhone/iPad'de "Ana ekrana ekle" ile uygulama gibi açılır, çevrimdışı da çalışır (sw.js).
import "./app.css";
import { homeSettingsHtml, homeView, mountHomeSettings } from "./home";
import { assistantView, mountSetup, setupCard } from "./assistant";
import { cardsView, studyView } from "./cards";
import { ACCENTS, applyTheme, esc, header, icon, setCatalog, store, toast, files } from "./core";
import { pill as pomoPill, pomodoroView, tick as pomoTick } from "./pomodoro";
import { exerciseRunView, exerciseSetupView, practiceRunView, practiceSetupView } from "./practice";
import { calendarView, coursesView, examView, gradesView, mapView, notFound, topicView, weeksView, weekView } from "./study";

export interface View { html: string; mount?: (root: HTMLElement) => void; full?: boolean }

const app = document.getElementById("app")!;
const NAV: [string, string, string, RegExp][] = [
  ["#/", "Bugün", "home", /^\/?$/],
  ["#/kutuphane", "Kütüphane", "folder", /^\/(kutuphane|belge|not-yaz)/],
  ["#/calis", "Çalış", "book", /^\/(calis|hafta|dersler|konu|harita|deneme|alistirma|kart|yazi|konusma|dinle|pomodoro)/],
  ["#/takvim", "Takvim", "cal", /^\/(takvim|sinav)/],
  ["#/asistan", "Asistan", "spark", /^\/asistan/],
];
type Route = [RegExp, (m: RegExpMatchArray, q: URLSearchParams) => View | Promise<View>];
const lazy = (load: () => Promise<{ default: (m: RegExpMatchArray, q: URLSearchParams) => View | Promise<View> }>) =>
  async (m: RegExpMatchArray, q: URLSearchParams) => (await load()).default(m, q);
const ROUTES: Route[] = [
  [/^\/?$/, () => homeView()],
  [/^\/calis$/, () => weeksView()],
  [/^\/hafta\/(\d+)$/, (m) => weekView(Number(m[1]))],
  [/^\/dersler$/, () => coursesView()],
  [/^\/konu\/([\w-]+)$/, (m) => topicView(m[1])],
  [/^\/harita$/, () => mapView()],
  [/^\/takvim$/, () => calendarView()],
  [/^\/sinav\/([\w-]+)$/, (m) => examView(m[1])],
  [/^\/not$/, () => gradesView()],
  [/^\/asistan$/, (_m, q) => assistantView(q)],
  [/^\/deneme(?:\/([\w-]+))?$/, (m, q) => practiceSetupView(m[1] ?? "", q)],
  [/^\/deneme-coz$/, () => practiceRunView()],
  [/^\/alistirma(?:\/([\w-]+))?$/, (m) => exerciseSetupView(m[1] ?? "")],
  [/^\/alistirma-coz$/, () => exerciseRunView()],
  [/^\/kartlar$/, () => cardsView()],
  [/^\/kart-calis$/, () => studyView()],
  [/^\/ayarlar$/, (_m, q) => settingsView(q.get("b") ?? "")],
  [/^\/pomodoro$/, () => pomodoroView()],
  [/^\/kutuphane$/, lazy(() => import("./library").then((m) => ({ default: () => m.libraryView() })))],
  [/^\/belge\/([\w-]+)(\/yan)?$/, lazy(() => import("./viewer").then((m) => ({ default: (mm: RegExpMatchArray) => m.viewerView(mm[1], !!mm[2]) })))],
  [/^\/not-yaz\/([\w-]+)$/, lazy(() => import("./library").then((m) => ({ default: (mm: RegExpMatchArray) => m.textNoteView(mm[1]) })))],
  [/^\/yazi(?:\/([\w-]+))?$/, lazy(() => import("./writing").then((m) => ({ default: (mm: RegExpMatchArray) => m.writingView(mm[1] ?? "") })))],
  [/^\/konusma$/, lazy(() => import("./writing").then((m) => ({ default: () => m.speakingView() })))],
  [/^\/dinle\/(.+)$/, lazy(() => import("./listening").then((m) => ({ default: (mm: RegExpMatchArray) => m.listeningView(decodeURIComponent(mm[1])) })))],
  [/^\/ara$/, lazy(() => import("./search").then((m) => ({ default: () => m.searchView() })))],
  [/^\/istatistik$/, lazy(() => import("./search").then((m) => ({ default: () => m.statsView() })))],
];

let seq = 0;
async function render() {
  const raw = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = raw.split("?");
  const q = new URLSearchParams(qs ?? "");
  const my = ++seq;
  let view: View = notFound();
  for (const [re, fn] of ROUTES) {
    const m = path.match(re);
    if (m) {
      try { view = await fn(m, q); }
      catch (e) { console.error(e); view = { html: `${header("Bir sorun oldu", "", "#/")}<p class="body">${esc((e as Error).message)}</p>` }; }
      break;
    }
  }
  if (my !== seq) return; // bu arada başka sayfaya geçildi
  const active = NAV.find(([, , , re]) => re.test(path))?.[0];
  document.body.classList.toggle("full", !!view.full);
  app.innerHTML = `<nav class="nav">${NAV.map(([h, l, i]) => `<a href="${h}" class="${h === active ? "on" : ""}">${icon(i)}<span>${l}</span></a>`).join("")}<a href="#/ayarlar" class="rail-only ${path === "/ayarlar" ? "on" : ""}">${icon("gear")}<span>Ayarlar</span></a></nav><main>${view.html}</main><div id="pomoslot"></div>`;
  window.scrollTo(0, 0);
  view.mount?.(app.querySelector("main")!);
}

// ---------- ayarlar ----------
function settingsView(jump = ""): View {
  const name = store.get("userName", "");
  return {
    html: `${header("Ayarlar", "SouNote Web")}
  <div class="searchbox">${icon("search")}<input id="sq" type="search" placeholder="Ayarlarda ara"></div>
  <section><div class="sh"><h2>Profil</h2></div><div class="card list form"><label class="row"><div class="grow"><div class="t">Adın</div><div class="s">Karşılamada görünür</div></div><input id="name" value="${esc(name)}" placeholder="Adın" style="width:140px"></label></div></section>
  <section><div class="sh"><h2>Görünüm</h2></div><div class="card list form">
    <div class="row"><div class="grow"><div class="t">Tema</div></div><div class="seg mini" id="theme">${[["system", "Sistem"], ["light", "Açık"], ["dark", "Koyu"]].map(([k, l]) => `<a data-k="${k}" class="${store.get("theme", "system") === k ? "on" : ""}">${l}</a>`).join("")}</div></div>
    <div class="row"><div class="grow"><div class="t">Vurgu rengi</div><div class="s">${esc((ACCENTS.find((a) => a[0] === store.get("accent", "electric")) ?? ACCENTS[0])[1])}</div></div><div class="accents">${ACCENTS.map(([k, l, c]) => `<button class="sw ${store.get("accent", "electric") === k ? "on" : ""}" data-acc="${k}" title="${l}" aria-label="${l}" style="background:${c}"></button>`).join("")}</div></div>
  </div></section>
  <section><div class="sh"><h2>Asistan</h2></div>${setupCard()}</section>
  ${homeSettingsHtml()}
  <section><div class="sh"><h2>Yedekleme</h2></div><div class="card list">
    <button class="row btnrow" id="export">${icon("download", "i ri")}<div class="grow"><div class="t">Yedeği indir</div><div class="s">Kartlar, notlar, defterler, PDF'ler ve ayarlar tek dosyada</div></div></button>
    <label class="row btnrow">${icon("upload", "i ri")}<div class="grow"><div class="t">Yedekten geri yükle</div><div class="s">Bu cihazdaki verilerin üstüne yazar</div></div><input type="file" id="import" accept=".json,application/json" hidden></label>
  </div></section>
  <section><div class="sh"><h2>Uygulama</h2></div><div class="card list">
    <div class="row"><div class="grow"><div class="t">Ana ekrana ekle</div><div class="s">iPhone/iPad: Safari → Paylaş → "Ana Ekrana Ekle". Android: menü → "Uygulamayı yükle".</div></div></div>
    <a class="row" href="../">${icon("android", "i ri")}<div class="grow"><div class="t">Android uygulaması</div><div class="s">Widget, hatırlatıcı ve el yazısı tanıma</div></div>${icon("next", "i chev")}</a>
    <button class="row btnrow" id="wipe">${icon("trash", "i ri")}<div class="grow"><div class="t">Bu cihazdaki verileri sil</div><div class="s">Kartlar, notlar, defterler, ayarlar</div></div></button>
  </div></section>`,
    mount(root) {
      mountSetup(root);
      mountHomeSettings(root, () => dispatchEvent(new HashChangeEvent("hashchange")));
      if (jump) setTimeout(() => root.querySelector("#" + jump)?.scrollIntoView({ block: "start" }), 50);
      root.querySelector<HTMLInputElement>("#sq")!.addEventListener("input", (e) => {
        const q = (e.target as HTMLInputElement).value.trim().toLocaleLowerCase("tr");
        root.querySelectorAll<HTMLElement>("section").forEach((sec) => {
          let any = false;
          sec.querySelectorAll<HTMLElement>(".row").forEach((r) => { const hit = !q || (sec.querySelector("h2")?.textContent + " " + r.textContent).toLocaleLowerCase("tr").includes(q); r.hidden = !hit; any ||= hit; });
          sec.hidden = !!q && !any;
        });
      });
      root.querySelectorAll<HTMLElement>("#theme a").forEach((a) => a.addEventListener("click", () => { store.set("theme", a.dataset.k); applyTheme(); dispatchEvent(new HashChangeEvent("hashchange")); }));
      root.querySelectorAll<HTMLElement>("[data-acc]").forEach((b) => b.addEventListener("click", () => { store.set("accent", b.dataset.acc); applyTheme(); dispatchEvent(new HashChangeEvent("hashchange")); }));
      root.querySelector<HTMLInputElement>("#name")!.addEventListener("change", (e) => store.set("userName", (e.target as HTMLInputElement).value.trim()));
      root.querySelector("#export")!.addEventListener("click", async () => {
        const data: Record<string, unknown> = { app: "SouNote Web", version: 1, at: new Date().toISOString(), local: {}, files: {} };
        for (const k of store.keys()) if (k !== "assistant") (data.local as Record<string, unknown>)[k] = store.get(k, null);
        for (const k of await files.keys()) {
          const v = await files.get(k);
          (data.files as Record<string, unknown>)[k] = v instanceof Blob ? { blob: await blobToB64(v), type: v.type } : v;
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
        a.download = `SouNote-web-yedek-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        toast("Yedek indirildi");
      });
      root.querySelector<HTMLInputElement>("#import")!.addEventListener("change", async (e) => {
        const f = (e.target as HTMLInputElement).files?.[0];
        if (!f) return;
        try {
          const data = JSON.parse(await f.text());
          if (data.app !== "SouNote Web") throw new Error("Bu bir SouNote Web yedeği değil");
          for (const [k, v] of Object.entries(data.local ?? {})) store.set(k, v);
          for (const [k, v] of Object.entries<any>(data.files ?? {})) await files.set(k, v && v.blob ? b64ToBlob(v.blob, v.type) : v);
          toast("Yedek geri yüklendi");
          location.hash = "#/";
        } catch (err) { toast((err as Error).message, 5000); }
      });
      root.querySelector("#wipe")!.addEventListener("click", async () => {
        if (!confirm("Bu cihazdaki tüm SouNote Web verileri silinsin mi? (Geri alınamaz)")) return;
        for (const k of store.keys()) store.del(k);
        for (const k of await files.keys()) await files.del(k);
        toast("Veriler silindi");
        location.hash = "#/";
      });
    },
  };
}
async function blobToB64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
function b64ToBlob(b64: string, type: string): Blob {
  const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return new Blob([u], { type });
}

applyTheme();
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
async function boot() {
  app.innerHTML = `<div class="loading">SouNote yükleniyor…</div>`;
  try {
    const res = await fetch("catalog.json", { cache: "no-cache" });
    let c = await res.json();
    // Yeni gelenler: CI'nın Drive'dan ürettiği liste (yoksa katalog olduğu gibi)
    try { const d = await fetch("drive-auto.json", { cache: "no-cache" }); if (d.ok) { const { mergeDriveAuto } = await import("./driveauto"); c = mergeDriveAuto(c, (await d.json()).weeks ?? []); } } catch { /* liste yoksa sorun değil */ }
    setCatalog(c);
  } catch {
    app.innerHTML = `<div class="loading">Katalog yüklenemedi. İnternet bağlantını kontrol et.</div>`;
    return;
  }
  window.addEventListener("hashchange", render);
  render();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => undefined);
}
boot();
// pomodoro her sayfada sürer: evre geçişi + köşedeki kalan süre
if (self !== top) document.documentElement.classList.add("embedded"); // yan yana belge bölmesi
setInterval(() => { pomoTick(); const s = document.getElementById("pomoslot"); if (s) s.innerHTML = location.hash.startsWith("#/pomodoro") ? "" : pomoPill(); }, 1000);
