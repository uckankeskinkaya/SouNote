// Bugün sayfası (Android HomeScreen): sıralanabilir/gizlenebilir modüller, Devam et, hızlı erişim, sınav günü kartı,
// kayıtlı çalışma düzenleri, tanıtım ve Drive'dan toplu indirme.
import {
  cat, daysLeft, driveId, T, Exam, esc, examType, files, fmtDate, header, icon, MONTHS, parseDate, Resource, store, streak, toast, topicById,
  uid, weekOf, weekRange, weekResources, weeks, WEEKDAYS,
} from "./core";
import type { View } from "./main";
import { examRow, resourceRow } from "./study";

interface DocLite { id: string; title: string; type: "pdf" | "notebook"; folder?: string; opened: number; created: number; deleted?: number; template?: string }
const docs = () => store.get<DocLite[]>("docs", []);

// ---------- modüller (Android HomeModule / HomeLayout) ----------
export const MODULES: [string, string][] = [
  ["examday", "Sınav günü kartı"], ["lesson", "Bugün derste / bu hafta"], ["continue", "Devam et"], ["setups", "Çalışma düzenlerim"],
  ["quick", "Hızlı erişim"], ["upcoming", "Yaklaşanlar"], ["start", "Hızlı başla"], ["stats", "Seri ve not ortalaması"],
];
export function homeOrder(): string[] {
  const saved = store.get<string[]>("homeOrder", []).filter((k) => MODULES.some(([m]) => m === k));
  return [...saved, ...MODULES.map(([k]) => k).filter((k) => !saved.includes(k))];
}
export const homeHidden = () => new Set(store.get<string[]>("homeHidden", []));

// ---------- hızlı erişim (Android QuickItem) ----------
export interface Quick { type: "doc" | "note" | "topic" | "week"; id: string; title: string }
export const quickItems = () => store.get<Quick[]>("quickAccess", []);
export const isQuick = (type: Quick["type"], id: string) => quickItems().some((q) => q.type === type && q.id === id);
export function toggleQuick(q: Quick): boolean {
  const has = isQuick(q.type, q.id);
  store.set("quickAccess", has ? quickItems().filter((x) => !(x.type === q.type && x.id === q.id)) : [...quickItems(), q]);
  toast(has ? "Hızlı erişimden çıkarıldı" : "Hızlı erişime eklendi");
  return !has;
}
const quickHref = (q: Quick) => (q.type === "doc" ? `#/belge/${q.id}` : q.type === "note" ? `#/not-yaz/${q.id}` : q.type === "topic" ? `#/konu/${q.id}` : `#/hafta/${q.id}`);
const quickIcon = (q: Quick) => (q.type === "doc" ? "pdf" : q.type === "note" ? "note" : q.type === "topic" ? "book" : "cal");

// ---------- kayıtlı çalışma düzeni (Android StudySetup) ----------
export interface StudySetup { id: string; title: string; doc: string; side?: string }
export const studySetups = () => store.get<StudySetup[]>("studySetups", []);
export function saveStudySetup(s: Omit<StudySetup, "id">) { store.set("studySetups", [...studySetups().filter((x) => !(x.doc === s.doc && x.side === s.side)), { ...s, id: uid() }].slice(-6)); }
export function openStudySetup(s: StudySetup) { if (s.side) store.set("pendingSide", s.side); location.hash = "#/belge/" + s.doc; }

// ---------- son açılanlar (Android recentVisible) ----------
export function recentDocs(n = 4): DocLite[] {
  const cleared = store.get<number>("recentsClearedAt", 0), hidden = store.get<Record<string, number>>("recentHidden", {});
  return docs().filter((d) => !d.deleted && d.opened > cleared && d.opened > (hidden[d.id] ?? 0)).sort((a, b) => b.opened - a.opened).slice(0, n);
}

// ---------- sınav günü (Android examDayTarget: 36 saat kala → başladıktan 2 saat sonrasına) ----------
export function examDayTarget(now = Date.now()): Exam | null {
  const ex = cat.exams.filter((e) => { const t = parseDate(e.date, e.time || "09:00").getTime(); return t - now <= 36 * 3600_000 && now - t <= 2 * 3600_000 && examType(e) !== T.TASK; });
  return ex.sort((a, b) => parseDate(a.date, a.time).getTime() - parseDate(b.date, b.time).getTime())[0] ?? null;
}
function examResources(e: Exam): Resource[] {
  const out: Resource[] = [];
  for (const id of e.topics) { const t = topicById(id); if (t) out.push(...t.topic.resources.filter((r) => r.kind === "pdf" && r.url && !r.missing)); }
  return out;
}

// ---------- Drive'dan toplu indirme (Android downloadWeek) ----------
export const downloaded = () => store.get<Record<string, string>>("dlMap", {});
export async function downloadResources(rs: Resource[], folder: string, onProgress?: (done: number, total: number) => void): Promise<{ ok: number; fail: number; missing: Resource[] }> {
  const list = rs.filter((r) => r.kind === "pdf" && r.url && !r.missing && driveId(r.url));
  let ok = 0, blocked = false;
  const missing: Resource[] = [];
  for (const [i, r] of list.entries()) {
    const id = driveId(r.url)!;
    const map = downloaded();
    if (map[id] && docs().some((d) => d.id === map[id] && !d.deleted)) { ok++; onProgress?.(i + 1, list.length); continue; }
    if (blocked) { missing.push(r); continue; }
    try {
      const res = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download`);
      const b = await res.blob();
      const head = new TextDecoder().decode(new Uint8Array(await b.slice(0, 5).arrayBuffer()));
      if (!res.ok || head !== "%PDF-") throw new Error("PDF değil");
      await addDownloaded(b, r, folder);
      ok++;
    } catch (e) {
      missing.push(r);
      if (e instanceof TypeError) blocked = true; // Drive tarayıcıdan gelen (CORS) isteği reddetti: kalanları denemeye gerek yok
    }
    onProgress?.(i + 1, list.length);
  }
  return { ok, fail: missing.length, missing };
}
async function addDownloaded(b: Blob, r: Resource, folder: string) {
  const docId = uid();
  await files.set("pdf:" + docId, new Blob([b], { type: "application/pdf" }));
  store.set("docs", [...docs(), { id: docId, title: r.title, type: "pdf", folder, created: Date.now(), opened: 0 }]);
  const id = driveId(r.url); if (id) store.set("dlMap", { ...downloaded(), [id]: docId });
}
const norm = (t: string) => t.toLocaleLowerCase("tr").replace(/\.pdf$/i, "").replace(/\(\d+\)$/, "").replace(/[^a-z0-9ğüşöçı]+/gi, "");
/** Drive tarayıcıdan indirmeye izin vermeyince: dosyaları Drive'da açma bağlantıları + indirilenleri tek seferde seçip klasöre koyma. */
export function manualDownloadDialog(missing: Resource[], folder: string, done: () => void) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="sheet"><h3>${missing.length} PDF'i Drive'dan al</h3>
    <p class="s">Drive, tarayıcıdaki sitelerin dosyayı doğrudan indirmesine izin vermiyor. Her birini Drive'da aç → İndir; sonra hepsini aşağıdan tek seferde seç, "${esc(folder)}" klasörüne konur.</p>
    <div class="scroll"><div class="card list">${missing.map((r) => `<a class="row" href="${esc(r.url!)}" target="_blank" rel="noopener">${icon("pdf", "i ri")}<div class="grow"><div class="t">${esc(r.title)}</div></div>${icon("next", "i chev")}</a>`).join("")}</div></div>
    <div class="actions"><button class="btn ghost" id="mdclose">Kapat</button><span class="grow"></span><label class="btn">${icon("upload")}İndirdiklerimi seç<input type="file" id="mdfiles" accept="application/pdf" multiple hidden></label></div></div>`;
  document.body.appendChild(m);
  m.querySelector("#mdclose")!.addEventListener("click", () => m.remove());
  m.addEventListener("click", (e) => { if (e.target === m) m.remove(); });
  m.querySelector<HTMLInputElement>("#mdfiles")!.addEventListener("change", async (e) => {
    const fs = [...((e.target as HTMLInputElement).files ?? [])];
    let n = 0;
    for (const f of fs) {
      const r = missing.find((x) => norm(x.title) === norm(f.name)) ?? { title: f.name.replace(/\.pdf$/i, ""), kind: "pdf" };
      await addDownloaded(f, r, folder); n++;
    }
    m.remove(); toast(`${n} PDF "${folder}" klasörüne eklendi`); done();
  });
}
/** "Hepsini indir" düğmesini bağlar; Drive izin vermezse elle alma penceresini açar. */
export function bindDownloadAll(btn: HTMLButtonElement | null, rs: () => Resource[], folder: string) {
  btn?.addEventListener("click", async () => {
    const list = rs();
    if (!list.some((r) => r.kind === "pdf" && r.url && !r.missing)) { toast("İndirilecek PDF yok"); return; }
    btn.disabled = true;
    const label = btn.innerHTML;
    const r = await downloadResources(list, folder, (d, t) => { btn.textContent = `İndiriliyor ${d}/${t}`; });
    btn.disabled = false;
    if (r.fail) { btn.innerHTML = label; manualDownloadDialog(r.missing, folder, () => { btn.textContent = "Kütüphaneye eklendi"; }); }
    else { btn.textContent = `${r.ok}/${r.ok} PDF kütüphanende`; toast(`${r.ok} PDF "${folder}" klasöründe`); }
  });
}

// ---------- tanıtım (Android OnboardingScreen, 4 sayfa) ----------
export function maybeOnboard() {
  if (store.get("onboarded", false) || document.querySelector(".onboard")) return;
  const m = document.createElement("div"); m.className = "modal onboard";
  let step = 0;
  const pen = store.get<Record<string, unknown>>("pen", {});
  const pages = () => [
    `<h3>SouNote'a hoş geldin</h3><p class="body">Ders PDF'lerin, defterlerin, haftalık kaynaklar, sınav takvimi ve asistan tek yerde. Her şey bu cihazda saklanır.</p>`,
    `<h3>Sana nasıl seslenelim?</h3><label class="field"><span>Adın</span><input id="obname" value="${esc(store.get("userName", ""))}" placeholder="Adın"></label>`,
    `<h3>Nasıl yazacaksın?</h3><div class="card list"><label class="row"><input type="radio" name="obpen" value="pen" ${pen.finger ? "" : "checked"}><div class="grow"><div class="t">Kalemle</div><div class="s">Kalem çizer, parmak kaydırır (avuç içi yazmaz)</div></div></label><label class="row"><input type="radio" name="obpen" value="finger" ${pen.finger ? "checked" : ""}><div class="grow"><div class="t">Parmakla</div><div class="s">Tek parmak çizer, iki parmak kaydırır</div></div></label></div>`,
    `<h3>Görünüm</h3><div class="seg" id="obtheme">${[["system", "Sistem"], ["light", "Açık"], ["dark", "Koyu"]].map(([k, l]) => `<a data-k="${k}" class="${store.get("theme", "system") === k ? "on" : ""}">${l}</a>`).join("")}</div><p class="s">Sonra Ayarlar'dan değiştirebilirsin.</p>`,
  ];
  const draw = () => {
    m.innerHTML = `<div class="sheet"><div class="dots">${pages().map((_, i) => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</div>${pages()[step]}
      <div class="actions">${step ? `<button class="btn ghost" id="obback">Geri</button>` : `<button class="btn ghost" id="obskip">Atla</button>`}<span class="grow"></span><button class="btn" id="obnext">${step === 3 ? "Başla" : "Devam"}</button></div></div>`;
    m.querySelector("#obskip")?.addEventListener("click", finish);
    m.querySelector("#obback")?.addEventListener("click", () => { step--; draw(); });
    m.querySelector("#obnext")!.addEventListener("click", () => {
      const nm = m.querySelector<HTMLInputElement>("#obname"); if (nm) store.set("userName", nm.value.trim());
      const pf = m.querySelector<HTMLInputElement>("input[name=obpen]:checked"); if (pf) store.set("pen", { ...store.get<Record<string, unknown>>("pen", {}), finger: pf.value === "finger" });
      if (step === 3) finish(); else { step++; draw(); }
    });
    m.querySelectorAll<HTMLElement>("#obtheme a").forEach((a) => a.addEventListener("click", async () => { store.set("theme", a.dataset.k); (await import("./core")).applyTheme(); draw(); }));
  };
  function finish() { store.set("onboarded", true); m.remove(); dispatchEvent(new HashChangeEvent("hashchange")); }
  document.body.appendChild(m); draw();
}

// ---------- Bugün ----------
export function homeView(): View {
  const now = new Date();
  const w = weekOf(now);
  const h = now.getHours();
  const name = store.get("userName", "");
  const hello = (h < 6 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : "İyi akşamlar") + (name ? `, ${name}` : "");
  const dayIdx = now.getDay();
  const today = dayIdx >= 1 && dayIdx <= 5 ? weekResources(w).get(dayIdx) ?? [] : [];
  const due = store.get<{ due: number }[]>("cards", []).filter((c) => c.due <= Date.now()).length;
  const maxW = Math.max(...weeks());
  const hidden = homeHidden();
  const ex = examDayTarget();
  const mod: Record<string, () => string> = {
    examday: () => {
      if (!ex) return "";
      const t = examType(ex), d = parseDate(ex.date, ex.time);
      const tops = ex.topics.map(topicById).filter(Boolean) as NonNullable<ReturnType<typeof topicById>>[];
      const pdfs = examResources(ex);
      return `<section><div class="card examday" style="--c:${t.color}"><div class="edh"><span class="badge" style="--c:${t.color}">${icon(t.icon)}</span><div class="grow"><div class="s">Sınav günü</div><div class="t">${esc(ex.title)}</div><div class="s">${fmtDate(d)}${ex.time ? " · " + ex.time : ""}${ex.place ? " · " + esc(ex.place) : ""}</div></div><span class="pill" style="--c:${t.color}">${daysLeft(ex)}</span></div>
        ${tops.length ? `<div class="chips">${tops.map(({ topic }) => `<a class="chip" href="#/konu/${topic.id}">${esc(topic.name)}</a>`).join("")}</div>` : ""}
        <div class="actions">${tops.length ? `<a class="btn" href="#/deneme?sinav=${ex.id}">${icon("quiz")}Deneme sınavı</a>` : ""}<a class="btn ghost" href="#/kart-calis">${icon("cards")}Kart tekrarı${due ? ` (${due})` : ""}</a>${pdfs.length ? `<button class="btn ghost" id="exdl">${icon("download")}${pdfs.length} PDF'i indir</button>` : ""}</div></div></section>`;
    },
    lesson: () => today.length
      ? `<section><div class="sh"><h2>Bugün derste</h2><span class="links"><a href="#/hafta/${w}">Tüm hafta</a> · <a class="more" href="#/calis">Tüm haftalar (1–${maxW})</a></span></div><div class="card list">${today.map((r) => resourceRow(r)).join("")}</div>${today.some((r) => r.kind === "pdf" && r.url) ? `<div class="actions"><button class="btn ghost" id="todaydl">${icon("download")}Bugünün PDF'lerini indir</button></div>` : ""}</section>`
      : w > 0 ? `<section><div class="sh"><h2>Bu hafta</h2><a class="more" href="#/calis">Tüm haftalar (1–${maxW})</a></div><a class="card cta" href="#/hafta/${w}"><div><div class="t">Hafta ${w} kaynakları</div><div class="s">${weekRange(w)}</div></div>${icon("next", "i chev")}</a></section>` : "",
    continue: () => {
      const rs = recentDocs();
      return rs.length ? `<section><div class="sh"><h2>Devam et</h2><button class="link" id="rclear">Temizle</button></div><div class="cont">${rs.map((d) => `<div class="cdoc"><a href="#/belge/${d.id}" class="cover ${d.type === "notebook" ? "tp-" + (d.template ?? "lined") : "pdfc"}" data-thumb="${d.id}">${d.type === "pdf" ? icon("pdf") : ""}</a><a class="t" href="#/belge/${d.id}">${esc(d.title)}</a><button class="x" data-rhide="${d.id}" aria-label="Listeden kaldır">${icon("close")}</button></div>`).join("")}</div></section>` : "";
    },
    setups: () => {
      const ss = studySetups();
      return ss.length ? `<section><div class="sh"><h2>Çalışma düzenlerim</h2></div><div class="chips">${ss.map((s) => `<span class="chip setup"><button data-setup="${s.id}">${icon("book")}${esc(s.title)}</button><button class="x" data-unsetup="${s.id}" aria-label="Sil">${icon("close")}</button></span>`).join("")}</div></section>` : "";
    },
    quick: () => {
      const qs = quickItems();
      return qs.length ? `<section><div class="sh"><h2>Hızlı erişim</h2></div><div class="tiles">${qs.map((q) => `<a class="tile" href="${quickHref(q)}">${icon(quickIcon(q))}<span>${esc(q.title)}</span></a>`).join("")}</div></section>` : "";
    },
    upcoming: () => `<section><div class="sh"><h2>Yaklaşanlar</h2><a href="#/takvim">Takvim</a></div><div class="card list">${upcomingOpen(4).map(examRow).join("") || `<div class="empty">Yaklaşan sınav yok</div>`}</div></section>`,
    start: () => `<section><div class="sh"><h2>Hızlı başla</h2></div><div class="tiles">
    <a class="tile" href="#/deneme">${icon("quiz")}<span>Deneme sınavı</span></a>
    <a class="tile" href="#/alistirma">${icon("task")}<span>Alıştırma</span></a>
    <a class="tile" href="#/asistan">${icon("spark")}<span>Asistan</span></a>
    <a class="tile" href="#/kartlar">${icon("cards")}<span>Bilgi kartları${due ? ` <b class="cnt">${due}</b>` : ""}</span></a>
    <a class="tile" href="#/yazi">${icon("pen")}<span>Yazı stüdyosu</span></a>
    <a class="tile" href="#/kutuphane">${icon("folder")}<span>Kütüphane</span></a>
  </div></section>`,
    stats: () => `<section><div class="grid2">
    <a class="card stat" href="#/istatistik"><span class="badge" style="--c:#B45309">${icon("fire")}</span><div><div class="big">${streak()} gün</div><div class="s">Çalışma serisi</div></div></a>
    <a class="card stat" href="#/not"><span class="badge" style="--c:#3346D3">${icon("calc")}</span><div><div class="big">Not</div><div class="s">Ortalama ve Gateway</div></div></a>
  </div></section>`,
  };
  return {
    html: `${header(hello, `${now.getDate()} ${MONTHS[now.getMonth()]} ${WEEKDAYS[dayIdx]}${w > 0 ? " · Hafta " + w : ""}`, "", `<a class="iconbtn" href="#/ara" aria-label="Ara">${icon("search")}</a><a class="iconbtn" href="#/ayarlar?b=ana" aria-label="Ana sayfayı düzenle">${icon("gear")}</a>`)}
  ${homeOrder().filter((k) => !hidden.has(k)).map((k) => mod[k]?.() ?? "").join("\n")}
  <section class="foot"><a class="card cta" href="../"><div><div class="t">Android'de tam uygulama</div><div class="s">Widget, hatırlatıcı ve el yazısı tanıma Android'de</div></div>${icon("android", "i chev")}</a>
  <p class="note">Katalog güncellemesi: ${esc(cat.updated)}</p></section>`,
    mount(root) {
      const rerender = () => dispatchEvent(new HashChangeEvent("hashchange"));
      maybeOnboard();
      root.querySelectorAll<HTMLElement>("[data-thumb]").forEach(async (el) => {
        const url = await files.get<string>("thumb:" + el.dataset.thumb);
        if (url) { el.innerHTML = `<img src="${url}" alt="">`; el.classList.add("hasthumb"); }
      });
      root.querySelector("#rclear")?.addEventListener("click", () => { if (confirm("Son açılanlar listesi temizlensin mi? (Belgeler silinmez)")) { store.set("recentsClearedAt", Date.now()); rerender(); } });
      root.querySelectorAll<HTMLElement>("[data-rhide]").forEach((b) => b.addEventListener("click", () => { store.set("recentHidden", { ...store.get<Record<string, number>>("recentHidden", {}), [b.dataset.rhide!]: Date.now() }); rerender(); }));
      root.querySelectorAll<HTMLElement>("[data-setup]").forEach((b) => b.addEventListener("click", () => { const s = studySetups().find((x) => x.id === b.dataset.setup); if (s) openStudySetup(s); }));
      root.querySelectorAll<HTMLElement>("[data-unsetup]").forEach((b) => b.addEventListener("click", () => { store.set("studySetups", studySetups().filter((x) => x.id !== b.dataset.unsetup)); rerender(); }));
      if (ex) bindDownloadAll(root.querySelector("#exdl"), () => examResources(ex), ex.title);
      bindDownloadAll(root.querySelector("#todaydl"), () => today, `Hafta ${w}`);
    },
  };
}

/** Tamamlanan (Takvim'de işaretlenen) sınavlar yaklaşanlarda görünmez. */
export function upcomingOpen(n: number): Exam[] {
  const done = new Set(store.get<string[]>("examDone", []));
  const now = Date.now();
  return [...cat.exams].filter((e) => !done.has(e.id) && parseDate(e.date, e.time).getTime() + 2 * 3600_000 > now)
    .sort((a, b) => parseDate(a.date, a.time).getTime() - parseDate(b.date, b.time).getTime()).slice(0, n);
}

/** Ayarlar → Ana sayfa: modülleri gizle/sırala. */
export function homeSettingsHtml(): string {
  const hidden = homeHidden();
  return `<section id="ana"><div class="sh"><h2>Ana sayfa</h2><button class="link" id="hreset">Varsayılan</button></div><div class="card list">${homeOrder().map((k, i, a) => `<div class="row"><label class="grow chkrow"><input type="checkbox" data-hmod="${k}" ${hidden.has(k) ? "" : "checked"}> ${esc(MODULES.find(([m]) => m === k)![1])}</label><button class="iconbtn sm" data-hup="${k}" ${i ? "" : "disabled"} aria-label="Yukarı">↑</button><button class="iconbtn sm" data-hdown="${k}" ${i < a.length - 1 ? "" : "disabled"} aria-label="Aşağı">↓</button></div>`).join("")}</div></section>`;
}
export function mountHomeSettings(root: HTMLElement, rerender: () => void) {
  root.querySelectorAll<HTMLInputElement>("[data-hmod]").forEach((c) => c.addEventListener("change", () => {
    const h = homeHidden(); c.checked ? h.delete(c.dataset.hmod!) : h.add(c.dataset.hmod!); store.set("homeHidden", [...h]);
  }));
  const move = (k: string, d: number) => { const o = homeOrder(); const i = o.indexOf(k); const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; store.set("homeOrder", o); rerender(); };
  root.querySelectorAll<HTMLElement>("[data-hup]").forEach((b) => b.addEventListener("click", () => move(b.dataset.hup!, -1)));
  root.querySelectorAll<HTMLElement>("[data-hdown]").forEach((b) => b.addEventListener("click", () => move(b.dataset.hdown!, 1)));
  root.querySelector("#hreset")?.addEventListener("click", () => { store.del("homeOrder"); store.del("homeHidden"); rerender(); });
}
