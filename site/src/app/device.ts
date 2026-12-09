// Android'de cihaza bağlı özelliklerin web karşılıkları: uygulama kilidi (PIN), klasör bağlama, klasöre otomatik yedek,
// sınav hatırlatıcıları (bildirim + takvime ekle .ics).
import { cat, Exam, esc, files, icon, parseDate, store, toast, uid } from "./core";

// ---------- yedek (Ayarlar → Yedeği indir ve otomatik yedek ortak) ----------
async function blobToB64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
export async function buildBackup(): Promise<Blob> {
  const data: Record<string, unknown> = { app: "SouNote Web", version: 1, at: new Date().toISOString(), local: {}, files: {} };
  for (const k of store.keys()) if (k !== "assistant" && k !== "appLock") (data.local as Record<string, unknown>)[k] = store.get(k, null);
  for (const k of await files.keys()) {
    if (k.startsWith("handle:")) continue;
    const v = await files.get(k);
    (data.files as Record<string, unknown>)[k] = v instanceof Blob ? { blob: await blobToB64(v), type: v.type } : v;
  }
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

// ---------- uygulama kilidi (Android BiometricPrompt yerine PIN; açılışta ve 60 sn arka plandan sonra) ----------
async function hash(pin: string, salt: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pin));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export const lockOn = () => !!store.get<{ h: string } | null>("appLock", null);
export async function setLock(pin: string | null) {
  if (!pin) { store.del("appLock"); return; }
  const s = uid(); store.set("appLock", { s, h: await hash(pin, s) });
}
let hiddenAt = 0;
export function showLock() {
  const lk = store.get<{ s: string; h: string } | null>("appLock", null);
  if (!lk || document.querySelector(".applock")) return;
  const m = document.createElement("div"); m.className = "modal applock";
  m.innerHTML = `<div class="sheet"><h3>SouNote kilitli</h3><p class="s">Devam etmek için PIN'ini gir.</p><input id="lockpin" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN"><p class="s bad hidden" id="lockerr">PIN yanlış</p><div class="actions"><span class="grow"></span><button class="btn" id="lockok">Aç</button></div></div>`;
  document.body.appendChild(m);
  const inp = m.querySelector<HTMLInputElement>("#lockpin")!;
  const tryOpen = async () => { if ((await hash(inp.value, lk.s)) === lk.h) m.remove(); else { m.querySelector("#lockerr")!.classList.remove("hidden"); inp.value = ""; } };
  m.querySelector("#lockok")!.addEventListener("click", tryOpen);
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") tryOpen(); });
  setTimeout(() => inp.focus(), 50);
}
export function initLock() {
  if (self !== top) return; // yan yana belge çerçevesi
  showLock();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 60_000) showLock();
  });
}

// ---------- klasör bağlama (Android "klasör bağla"; File System Access destekleyen tarayıcılarda kalıcı) ----------
type DirHandle = FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle>; queryPermission?(o: unknown): Promise<string>; requestPermission?(o: unknown): Promise<string> };
const hasFS = () => typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";
export const folderLinkSupported = hasFS;
interface DocLite { id: string; title: string; type: "pdf" | "notebook"; folder?: string; created: number; opened: number; src?: string; deleted?: number }
async function addPdf(f: File, folder: string | undefined, src: string) {
  const docs = store.get<DocLite[]>("docs", []);
  if (docs.some((d) => d.src === src && !d.deleted)) return false;
  const id = uid();
  await files.set("pdf:" + id, f);
  store.set("docs", [...docs, { id, title: f.name.replace(/\.pdf$/i, ""), type: "pdf", folder, src, created: Date.now(), opened: 0 }]);
  return true;
}
async function scanDir(dir: DirHandle, path: string, root: string): Promise<number> {
  let n = 0;
  for await (const h of dir.values()) {
    if (h.kind === "directory") n += await scanDir(h as DirHandle, path ? `${path}/${h.name}` : h.name, root);
    else if (/\.pdf$/i.test(h.name)) n += (await addPdf(await (h as FileSystemFileHandle).getFile(), path.split("/").pop() || undefined, `${root}/${path}/${h.name}`)) ? 1 : 0;
  }
  return n;
}
export async function linkFolder(): Promise<number> {
  const dir = await (window as unknown as { showDirectoryPicker(o?: unknown): Promise<DirHandle> }).showDirectoryPicker({ mode: "read" });
  await files.set("handle:linked", dir);
  store.set("linkedName", dir.name);
  return scanDir(dir, "", dir.name);
}
/** Bağlı klasördeki yeni PDF'leri kütüphaneye alır (izin hâlâ varsa). */
export async function rescanLinked(): Promise<number> {
  const dir = await files.get<DirHandle>("handle:linked").catch(() => undefined);
  if (!dir) return 0;
  if (dir.queryPermission && (await dir.queryPermission({ mode: "read" })) !== "granted") return 0;
  return scanDir(dir, "", dir.name);
}
/** Klasör seçiciyle tek seferlik içe aktarma (File System Access yoksa: <input webkitdirectory>). */
export async function importFolderFiles(list: FileList) {
  let n = 0;
  for (const f of [...list]) {
    if (!/\.pdf$/i.test(f.name)) continue;
    const parts = (f.webkitRelativePath || f.name).split("/");
    n += (await addPdf(f, parts.length > 2 ? parts[parts.length - 2] : undefined, f.webkitRelativePath || f.name)) ? 1 : 0;
  }
  return n;
}

// ---------- otomatik yedek (Android: SAF klasörü, 2 dönüşümlü zip) ----------
export async function chooseBackupFolder() {
  const dir = await (window as unknown as { showDirectoryPicker(o?: unknown): Promise<DirHandle> }).showDirectoryPicker({ mode: "readwrite" });
  await files.set("handle:backup", dir); store.set("autoBackupName", dir.name);
  await autoBackup(true);
}
export async function autoBackup(force = false): Promise<boolean> {
  const dir = await files.get<DirHandle>("handle:backup").catch(() => undefined);
  if (!dir) return false;
  const last = store.get<number>("autoBackupAt", 0);
  if (!force && Date.now() - last < 24 * 3600_000) return false;
  if (dir.queryPermission && (await dir.queryPermission({ mode: "readwrite" })) !== "granted") return false;
  const slot = store.get<number>("autoBackupSlot", 0);
  const fh = await dir.getFileHandle(`SouNote-web-otomatik-yedek-${slot + 1}.json`, { create: true });
  const w = await fh.createWritable(); await w.write(await buildBackup()); await w.close();
  store.set("autoBackupSlot", 1 - slot); store.set("autoBackupAt", Date.now());
  return true;
}

// ---------- hatırlatıcılar (Android AlarmManager: 1 gün önce 19:00, 2 saat önce) ----------
export const remindersOn = () => store.get("reminders", false) && "Notification" in window && Notification.permission === "granted";
function dueReminders(now = Date.now()): [Exam, string, string][] {
  const done = new Set(store.get<string[]>("examDone", [])), sent = new Set(store.get<string[]>("remindSent", []));
  const out: [Exam, string, string][] = [];
  for (const e of cat.exams) {
    if (done.has(e.id)) continue;
    const t = parseDate(e.date, e.time || "09:00").getTime();
    const eve = new Date(t - 24 * 3600_000); eve.setHours(19, 0, 0, 0);
    const marks: [string, number, string][] = [["d1", eve.getTime(), "yarın"], ["h2", t - 2 * 3600_000, "2 saat sonra"]];
    const due = marks.filter(([, at]) => now >= at && now < t);
    const last = due[due.length - 1]; // geç açıldıysa sadece en yakın hatırlatma (eskiler gösterilmeden kapanır)
    if (last && !sent.has(`${e.id}:${last[0]}`)) out.push([e, due.map(([k]) => k).join("+"), last[2]]);
  }
  return out;
}
export function checkReminders() {
  if (!remindersOn()) return;
  const sent = new Set(store.get<string[]>("remindSent", []));
  for (const [e, k, txt] of dueReminders()) {
    try { new Notification(`${e.title} ${txt}`, { body: `${e.time || ""}${e.place ? " · " + e.place : ""}`.trim() || "SouNote", tag: e.id }); } catch { /* bazı tarayıcılar yalnız SW bildirimine izin verir */ navigator.serviceWorker?.ready.then((r) => r.showNotification(`${e.title} ${txt}`, { tag: e.id })).catch(() => undefined); }
    for (const one of k.split("+")) sent.add(`${e.id}:${one}`);
  }
  store.set("remindSent", [...sent]);
}
export async function enableReminders(): Promise<boolean> {
  if (!("Notification" in window)) { toast("Bu tarayıcı bildirim desteklemiyor; sınavı 'Takvime ekle' ile telefon takvimine ekleyebilirsin", 5000); return false; }
  const p = await Notification.requestPermission();
  store.set("reminders", p === "granted");
  if (p !== "granted") toast("Bildirim izni verilmedi");
  return p === "granted";
}
/** Sınavı telefon/bilgisayar takvimine ekler: 1 gün ve 2 saat önce alarm (site kapalıyken de çalar). */
export function examIcs(e: Exam): Blob {
  const d = parseDate(e.date, e.time || "09:00");
  const f = (x: Date) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, "0")}${String(x.getDate()).padStart(2, "0")}T${String(x.getHours()).padStart(2, "0")}${String(x.getMinutes()).padStart(2, "0")}00`;
  const end = new Date(d.getTime() + 50 * 60_000);
  const clean = (s: string) => s.replace(/[\\,;]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  return new Blob([[
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SouNote//Web//TR", "BEGIN:VEVENT", `UID:${e.id}@sounote`, `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(d)}`, `DTEND:${f(end)}`, `SUMMARY:${clean(e.title)}`, `DESCRIPTION:${clean(e.notes || "")}`, ...(e.place ? [`LOCATION:${clean(e.place)}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Yarın sınav", "TRIGGER:-P1D", "END:VALARM",
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:2 saat sonra sınav", "TRIGGER:-PT2H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n")], { type: "text/calendar" });
}

// ---------- Ayarlar → Cihaz ----------
export function deviceSettingsHtml(): string {
  const fs = hasFS();
  return `<section id="cihaz"><div class="sh"><h2>Cihaz</h2></div><div class="card list form">
    <label class="row"><div class="grow"><div class="t">Uygulama kilidi</div><div class="s">${lockOn() ? "Açık · açılışta ve 1 dakika arka plandan sonra PIN sorar" : "Açılışta PIN sor"}</div></div><input type="checkbox" id="lock" ${lockOn() ? "checked" : ""}></label>
    <label class="row"><div class="grow"><div class="t">Sınav hatırlatıcıları</div><div class="s">Bildirim: 1 gün önce 19:00 ve 2 saat önce (site açıkken). Site kapalıyken de çalsın diye sınav sayfasında "Takvime ekle"</div></div><input type="checkbox" id="remind" ${remindersOn() ? "checked" : ""}></label>
    ${fs ? `<button class="row btnrow" id="link">${icon("folder", "i ri")}<div class="grow"><div class="t">Klasör bağla</div><div class="s">${store.get("linkedName", "") ? `Bağlı: ${esc(store.get("linkedName", ""))} · yeni PDF'ler kütüphaneye kendiliğinden gelir` : "Bilgisayardaki ders klasörü; alt klasörler kütüphanede klasör olur"}</div></div></button>`
      : `<label class="row btnrow">${icon("folder", "i ri")}<div class="grow"><div class="t">Klasörden PDF al</div><div class="s">Klasördeki tüm PDF'ler (alt klasörler klasör olur)</div></div><input type="file" id="linkin" webkitdirectory multiple hidden></label>`}
    ${fs ? `<button class="row btnrow" id="abk">${icon("download", "i ri")}<div class="grow"><div class="t">Otomatik yedek</div><div class="s">${store.get("autoBackupName", "") ? `Klasör: ${esc(store.get("autoBackupName", ""))} · günde bir, 2 dönüşümlü dosya` : "Bir klasör seç; her gün oraya yedek yazılır"}</div></div></button>` : ""}
  </div></section>`;
}
export function mountDeviceSettings(root: HTMLElement, rerender: () => void) {
  root.querySelector<HTMLInputElement>("#lock")?.addEventListener("change", async (e) => {
    const c = e.target as HTMLInputElement;
    if (c.checked) {
      const p = prompt("Yeni PIN (en az 4 hane)") ?? "";
      if (p.length < 4 || p !== (prompt("PIN'i tekrar gir") ?? "")) { c.checked = false; toast("PIN ayarlanmadı"); return; }
      await setLock(p); toast("Uygulama kilidi açık");
    } else { await setLock(null); toast("Uygulama kilidi kapalı"); }
    rerender();
  });
  root.querySelector<HTMLInputElement>("#remind")?.addEventListener("change", async (e) => {
    const c = e.target as HTMLInputElement;
    if (c.checked) c.checked = await enableReminders(); else store.set("reminders", false);
    checkReminders();
  });
  root.querySelector("#link")?.addEventListener("click", async () => { try { const n = await linkFolder(); toast(`${n} PDF kütüphaneye eklendi`); rerender(); } catch { /* vazgeçildi */ } });
  root.querySelector<HTMLInputElement>("#linkin")?.addEventListener("change", async (e) => { const n = await importFolderFiles((e.target as HTMLInputElement).files!); toast(`${n} PDF kütüphaneye eklendi`); });
  root.querySelector("#abk")?.addEventListener("click", async () => { try { await chooseBackupFolder(); toast("Yedek yazıldı"); rerender(); } catch { /* vazgeçildi */ } });
}
