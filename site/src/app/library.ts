// Kütüphane (PDF'ler, defterler, klasörler, çöp kutusu) ve yazılı notlar. PDF'ler IndexedDB'de, liste localStorage'da.
import { DAY, esc, files, header, icon, markActive, md, MONTHS, store, toast, uid } from "./core";
import type { View } from "./main";
import { isQuick, toggleQuick } from "./home";

/** Defter kapak renkleri (Android Covers) ve klasör renkleri (UserFolder.color). */
export const COVERS = ["#3346D3", "#0F766E", "#B45309", "#BE185D", "#7C3AED", "#334155"];
const covers = () => store.get<Record<string, string>>("covers", {});
const folderColors = () => store.get<Record<string, string>>("folderColors", {});

export type Template = "blank" | "lined" | "grid" | "dotted" | "cornell" | "mm" | "music" | "iso" | "weekly" | "vocab";
export interface Doc { id: string; title: string; type: "pdf" | "notebook"; template?: Template; pages?: number; landscape?: boolean; canvas?: boolean; paper?: string; folder?: string; tags?: string[]; created: number; opened: number; deleted?: number }
export interface Note { id: string; title: string; body: string; updated: number; pinned?: boolean }
export const TEMPLATES: [Template, string][] = [["blank", "Düz"], ["lined", "Çizgili"], ["grid", "Kareli"], ["dotted", "Noktalı"], ["cornell", "Cornell"], ["mm", "Milimetrik"], ["music", "Müzik"], ["iso", "İzometrik"], ["weekly", "Haftalık"], ["vocab", "Kelime"]];
/** Defter kâğıt rengi (Android PaperColor). */
export const PAPERS: [string, string][] = [["#FFFFFF", "Beyaz"], ["#FBF6E9", "Krem"], ["#EEF1F5", "Gri"], ["#E9F3EC", "Yeşil"], ["#1F2329", "Koyu"]];

export const docs = () => store.get<Doc[]>("docs", []);
export const saveDocs = (d: Doc[]) => store.set("docs", d);
export function touchDoc(id: string, patch: Partial<Doc> = {}) { saveDocs(docs().map((d) => (d.id === id ? { ...d, opened: Date.now(), ...patch } : d))); }
const notes = () => store.get<Note[]>("notes", []);
const saveNotes = (n: Note[]) => store.set("notes", n);
const when = (t: number) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

// 30 günden eski çöp kalıcı silinir
async function purge() {
  const now = Date.now();
  const old = docs().filter((d) => d.deleted && now - d.deleted > 30 * DAY);
  if (!old.length) return;
  for (const d of old) { await files.del("pdf:" + d.id); await files.del("ink:" + d.id); }
  saveDocs(docs().filter((d) => !old.includes(d)));
}

export function libraryView(): View {
  purge();
  const all = docs();
  const sort = store.get<"opened" | "created" | "title">("libSort", "opened");
  const live = all.filter((d) => !d.deleted).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title, "tr") : sort === "created" ? b.created - a.created : b.opened - a.opened);
  const trash = all.filter((d) => d.deleted);
  const folders = [...new Set(live.map((d) => d.folder).filter(Boolean))] as string[];
  const sel = store.get("libFolder", "");
  const tags = [...new Set(live.flatMap((d) => d.tags ?? []))].sort((a, b) => a.localeCompare(b, "tr"));
  const tag = store.get("libTag", "");
  const shown = live.filter((d) => (!sel || d.folder === sel) && (!tag || d.tags?.includes(tag)));
  const ns = notes().sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated - a.updated);
  return {
    html: `${header("Kütüphane", `${live.length} belge · ${ns.length} not`)}
  <div class="actions">
    <label class="btn">${icon("upload")}PDF ekle<input type="file" id="pdf" accept="application/pdf,.sounote,application/zip,application/octet-stream" multiple hidden></label>
    <button class="btn ghost" id="nb">${icon("plus")}Yeni defter</button>
    <button class="btn ghost" id="note">${icon("note")}Yazılı not</button>
  </div>
  <div class="card pad hidden" id="nbbox">
    <label class="field"><span>Defter adı</span><input id="nbname" value="Defter ${live.filter((d) => d.type === "notebook").length + 1}"></label>
    <div class="field"><span>Şablon</span><div class="tpl">${TEMPLATES.map(([k, l], i) => `<label><input type="radio" name="tpl" value="${k}" ${i === 1 ? "checked" : ""}><span class="tp tp-${k}"></span>${l}</label>`).join("")}</div></div>
    <div class="field"><span>Kâğıt</span><div class="papers">${PAPERS.map(([c, l], i) => `<label title="${l}"><input type="radio" name="paper" value="${c}" ${i === 0 ? "checked" : ""}><span class="sw" style="background:${c}"></span></label>`).join("")}</div></div>
    <label class="checks"><label><input type="checkbox" id="land"> Yatay</label><label><input type="checkbox" id="canvas"> Sonsuz tuval (tek büyük sayfa)</label></label>
    <div class="actions"><button class="btn" id="nbok">Oluştur</button></div>
  </div>
  ${folders.length ? `<nav class="seg wrap"><a class="${sel ? "" : "on"}" data-f="">Hepsi</a>${folders.map((f) => `<a class="${f === sel ? "on" : ""}" data-f="${esc(f)}">${folderColors()[f] ? `<i class="dot" style="background:${folderColors()[f]}"></i>` : ""}${esc(f)}</a>`).join("")}</nav>
  ${sel ? `<div class="fcolors"><span class="s">"${esc(sel)}" rengi</span>${["", ...COVERS].map((c) => `<button class="sw ${(folderColors()[sel] ?? "") === c ? "on" : ""}" data-fc="${c}" style="background:${c || "var(--surface)"}" aria-label="${c ? "Klasör rengi" : "Renksiz"}">${c ? "" : "∅"}</button>`).join("")}</div>` : ""}` : ""}
  ${live.length > 1 ? `<div class="libbar"><div class="searchbox">${icon("search")}<input id="lq" type="search" placeholder="Belgelerde ara"></div>
    <select id="sort" aria-label="Sırala"><option value="opened" ${sort === "opened" ? "selected" : ""}>Son açılan</option><option value="created" ${sort === "created" ? "selected" : ""}>Eklenen</option><option value="title" ${sort === "title" ? "selected" : ""}>Ad</option></select></div>` : ""}
  ${tags.length ? `<div class="chips tags"><a class="chip ${tag ? "off" : ""}" data-tag="">Tüm etiketler</a>${tags.map((t) => `<a class="chip ${t === tag ? "" : "off"}" data-tag="${esc(t)}">#${esc(t)}</a>`).join("")}</div>` : ""}
  ${shown.length ? `<div class="docs">${shown.map((d) => `<div class="doc" data-title="${esc(d.title.toLocaleLowerCase("tr"))} ${esc((d.tags ?? []).join(" ").toLocaleLowerCase("tr"))}">${covers()[d.id] ? `<a href="#/belge/${d.id}" class="cover covered" style="--cv:${covers()[d.id]}"><span>${esc(d.title)}</span></a>` : `<a href="#/belge/${d.id}" class="cover ${d.type === "notebook" ? "tp-" + (d.template ?? "lined") : "pdfc"}" data-thumb="${d.id}">${d.type === "pdf" ? icon("pdf") : ""}</a>`}
      <div class="meta"><a href="#/belge/${d.id}" class="t">${esc(d.title)}</a><div class="s">${d.type === "pdf" ? "PDF" : "Defter"} · ${when(d.opened)}${d.folder ? " · " + esc(d.folder) : ""}${(d.tags ?? []).map((t) => ` <span class="tag">#${esc(t)}</span>`).join("")}</div></div>
      <button class="iconbtn sm" data-menu="${d.id}" aria-label="Menü">${icon("more")}</button></div>`).join("")}</div>`
      : `<div class="card pad center"><p class="t">Kütüphanen boş</p><p class="s">Ders PDF'lerini Drive'dan indirip buraya ekle, ya da boş bir defter aç. Hepsi bu cihazda saklanır.</p></div>`}
  ${ns.length ? `<section><div class="sh"><h2>Yazılı notlar</h2></div><div class="card list">${ns.map((n) => `<a class="row" href="#/not-yaz/${n.id}">${icon("note", "i ri")}<div class="grow"><div class="t">${n.pinned ? "📌 " : ""}${esc(n.title || "Başlıksız not")}</div><div class="s">${esc(n.body.replace(/\s+/g, " ").slice(0, 80))}</div></div><span class="left">${when(n.updated)}</span></a>`).join("")}</div></section>` : ""}
  ${trash.length ? `<section><div class="sh"><h2>Çöp kutusu</h2><span class="s">30 gün sonra silinir</span></div><div class="card list">${trash.map((d) => `<div class="row"><div class="grow"><div class="t">${esc(d.title)}</div><div class="s">${Math.max(0, 30 - Math.floor((Date.now() - d.deleted!) / DAY))} gün kaldı</div></div><button class="chip" data-restore="${d.id}">Geri al</button><button class="iconbtn sm" data-purge="${d.id}" aria-label="Kalıcı sil">${icon("trash")}</button></div>`).join("")}</div></section>` : ""}`,
    mount(root) {
      const rerender = () => dispatchEvent(new HashChangeEvent("hashchange"));
      import("./device").then((d) => d.rescanLinked()).then((n) => { if (n) { toast(`Bağlı klasörden ${n} yeni PDF`); rerender(); } }).catch(() => undefined);
      root.querySelector<HTMLInputElement>("#pdf")!.addEventListener("change", async (e) => {
        const fs = [...((e.target as HTMLInputElement).files ?? [])];
        let pdfs = 0;
        for (const f of fs) {
          if (/\.(sounote|zip)$/i.test(f.name) || (!/\.pdf$/i.test(f.name) && new TextDecoder().decode(new Uint8Array(await f.slice(0, 2).arrayBuffer())) === "PK")) { await importPackage(f); continue; }
          pdfs++;
          const id = uid();
          await files.set("pdf:" + id, f);
          saveDocs([...docs(), { id, title: f.name.replace(/\.pdf$/i, ""), type: "pdf", created: Date.now(), opened: Date.now() }]);
        }
        if (pdfs) toast(`${pdfs} PDF eklendi`);
        if (fs.length) rerender();
      });
      root.querySelector("#nb")!.addEventListener("click", () => root.querySelector("#nbbox")!.classList.toggle("hidden"));
      root.querySelector("#nbok")!.addEventListener("click", () => {
        const id = uid();
        const template = (root.querySelector<HTMLInputElement>("input[name=tpl]:checked")?.value ?? "lined") as Template;
        saveDocs([...docs(), { id, title: (root.querySelector<HTMLInputElement>("#nbname")!.value.trim() || "Defter"), type: "notebook", template, paper: root.querySelector<HTMLInputElement>("input[name=paper]:checked")?.value ?? "#FFFFFF", pages: 1, landscape: root.querySelector<HTMLInputElement>("#land")!.checked, ...(root.querySelector<HTMLInputElement>("#canvas")!.checked ? { canvas: true } : {}), created: Date.now(), opened: Date.now() }]);
        location.hash = "#/belge/" + id;
      });
      root.querySelector("#note")!.addEventListener("click", () => {
        const id = uid();
        saveNotes([...notes(), { id, title: "", body: "", updated: Date.now() }]);
        location.hash = "#/not-yaz/" + id;
      });
      root.querySelectorAll<HTMLElement>("[data-tag]").forEach((a) => a.addEventListener("click", () => { store.set("libTag", a.dataset.tag); rerender(); }));
      root.querySelector<HTMLSelectElement>("#sort")?.addEventListener("change", (e) => { store.set("libSort", (e.target as HTMLSelectElement).value); rerender(); });
      root.querySelector<HTMLInputElement>("#lq")?.addEventListener("input", (e) => {
        const q = (e.target as HTMLInputElement).value.trim().toLocaleLowerCase("tr");
        root.querySelectorAll<HTMLElement>(".doc").forEach((el) => { el.hidden = !!q && !el.dataset.title!.includes(q); });
      });
      // kapakta notlar: belgeden çıkarken kaydedilen ilk sayfa görüntüsü
      root.querySelectorAll<HTMLElement>("[data-thumb]").forEach(async (el) => {
        const url = await files.get<string>("thumb:" + el.dataset.thumb);
        if (url) { el.innerHTML = `<img src="${url}" alt="">`; el.classList.add("hasthumb"); }
      });
      root.querySelectorAll<HTMLElement>("[data-fc]").forEach((b) => b.addEventListener("click", () => { const m = folderColors(); if (b.dataset.fc) m[sel] = b.dataset.fc; else delete m[sel]; store.set("folderColors", m); rerender(); }));
      root.querySelectorAll<HTMLElement>("[data-f]").forEach((a) => a.addEventListener("click", () => { store.set("libFolder", a.dataset.f); rerender(); }));
      root.querySelectorAll<HTMLElement>("[data-restore]").forEach((b) => b.addEventListener("click", () => { saveDocs(docs().map((d) => (d.id === b.dataset.restore ? { ...d, deleted: undefined } : d))); rerender(); }));
      root.querySelectorAll<HTMLElement>("[data-purge]").forEach((b) => b.addEventListener("click", async () => {
        if (!confirm("Kalıcı olarak silinsin mi?")) return;
        await files.del("pdf:" + b.dataset.purge); await files.del("ink:" + b.dataset.purge); await files.del("thumb:" + b.dataset.purge);
        saveDocs(docs().filter((d) => d.id !== b.dataset.purge)); rerender();
      }));
      root.querySelectorAll<HTMLElement>("[data-menu]").forEach((b) => b.addEventListener("click", () => docMenu(b.dataset.menu!, rerender)));
    },
  };
}

/** Basit seçim penceresi: tıklanan düğmenin anahtarını döner (kapatınca ""). */
export function choose(title: string, text: string, buttons: [string, string][]): Promise<string> {
  return new Promise((res) => {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div class="sheet"><h3>${esc(title)}</h3><p class="body">${text}</p><div class="actions"><button class="btn ghost" data-k="">Vazgeç</button><span class="grow"></span>${buttons.map(([k, l], i) => `<button class="btn ${i ? "ghost" : ""}" data-k="${k}">${esc(l)}</button>`).join("")}</div></div>`;
    document.body.appendChild(m);
    m.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-k]"); if (e.target === m || b) { m.remove(); res(b?.dataset.k ?? ""); } });
  });
}

/** .sounote paketi (Android ya da web'den): aynı PDF varsa notları birleştir, yoksa yeni belge. */
export async function importPackage(f: Blob) {
  const { readPackage, mergeInk, sha256 } = await import("./sounote");
  let pkg;
  try { pkg = await readPackage(new Uint8Array(await f.arrayBuffer())); } catch (e) { toast((e as Error).message, 4000); return; }
  const shas = store.get<Record<string, string>>("pdfSha", {});
  let same: Doc | undefined;
  for (const d of docs().filter((x) => x.type === "pdf" && !x.deleted)) {
    if (!shas[d.id]) { const b = await files.get<Blob>("pdf:" + d.id); if (!b) continue; shas[d.id] = await sha256(new Uint8Array(await b.arrayBuffer())); }
    if (shas[d.id] === pkg.sha256) { same = d; break; }
  }
  store.set("pdfSha", shas);
  const from = pkg.sender || pkg.title;
  if (same) {
    const k = await choose("Aynı belge kütüphanende", `<b>${esc(same.title)}</b> zaten var. ${esc(from)} kişisinin notlarını ona ekleyebilirsin (yeni katman olarak) ya da ayrı belge açabilirsin.`, [["merge", "Notları birleştir"], ["new", "Ayrı belge"]]);
    if (!k) return;
    if (k === "merge") {
      const ink = ((await files.get<any>("ink:" + same.id)) ?? {});
      ink.pages ??= {}; ink.texts ??= {}; ink.images ??= {}; ink.bookmarks ??= [];
      if (!ink.layers?.length) ink.layers = [{ name: "Katman 1", hidden: false }];
      ink.active ??= 0;
      const r = mergeInk(ink, pkg.ink, `Gelen: ${from}`.slice(0, 40));
      await files.set("ink:" + same.id, ink);
      toast(`${r.strokes} çizgi "${r.layer}" katmanına eklendi`, 4000);
      return;
    }
  }
  const id = uid();
  await files.set("pdf:" + id, new Blob([pkg.pdf as BlobPart], { type: "application/pdf" }));
  await files.set("ink:" + id, pkg.ink);
  shas[id] = pkg.sha256; store.set("pdfSha", shas);
  saveDocs([...docs(), { id, title: pkg.title, type: "pdf", created: Date.now(), opened: Date.now() }]);
  toast(`"${pkg.title}" notlarıyla eklendi${pkg.sender ? ` (${pkg.sender} gönderdi)` : ""}`, 4000);
}

function docMenu(id: string, done: () => void) {
  const d = docs().find((x) => x.id === id)!;
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="sheet"><h3>${esc(d.title)}</h3>
    <label class="field"><span>Ad</span><input id="mt" value="${esc(d.title)}"></label>
    <label class="field"><span>Klasör</span><input id="mf" value="${esc(d.folder ?? "")}" placeholder="Ör. Grammar"></label>
    <label class="field"><span>Etiketler</span><input id="mtag" value="${esc((d.tags ?? []).join(", "))}" placeholder="Ör. quiz2, tekrar (virgülle ayır)"></label>
    <div class="field"><span>Kapak</span><div class="papers">${["", ...COVERS].map((c) => `<label title="${c ? "Kapak rengi" : "Kapaksız (ilk sayfa)"}"><input type="radio" name="cover" value="${c}" ${(covers()[id] ?? "") === c ? "checked" : ""}><span class="sw" style="background:${c || "var(--surface)"}">${c ? "" : "∅"}</span></label>`).join("")}</div></div>
    <label class="checks"><label><input type="checkbox" id="mq" ${isQuick("doc", id) ? "checked" : ""}> Hızlı erişimde göster</label></label>
    <div class="actions"><button class="btn bad" id="del">${icon("trash")}Çöpe at</button><span class="grow"></span><button class="btn ghost" id="cancel">Vazgeç</button><button class="btn" id="ok">Kaydet</button></div></div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  m.querySelector("#cancel")!.addEventListener("click", close);
  m.querySelector("#ok")!.addEventListener("click", () => {
    const t = (m.querySelector("#mt") as HTMLInputElement).value.trim(), f = (m.querySelector("#mf") as HTMLInputElement).value.trim();
    const tg = [...new Set((m.querySelector("#mtag") as HTMLInputElement).value.split(",").map((x) => x.trim().replace(/^#/, "")).filter(Boolean))];
    saveDocs(docs().map((x) => (x.id === id ? { ...x, title: t || x.title, folder: f || undefined, tags: tg.length ? tg : undefined } : x)));
    const cv = covers(), c = (m.querySelector("input[name=cover]:checked") as HTMLInputElement | null)?.value ?? ""; if (c) cv[id] = c; else delete cv[id]; store.set("covers", cv);
    if ((m.querySelector("#mq") as HTMLInputElement).checked !== isQuick("doc", id)) toggleQuick({ type: "doc", id, title: t || d.title });
    close(); done();
  });
  m.querySelector("#del")!.addEventListener("click", () => { saveDocs(docs().map((x) => (x.id === id ? { ...x, deleted: Date.now() } : x))); close(); toast("Çöp kutusuna taşındı"); done(); });
}

// ---------- yazılı not (Markdown benzeri: # başlık, **kalın**, - madde, [ ] yapılacak) ----------
export function textNoteView(id: string): View {
  const n = notes().find((x) => x.id === id);
  if (!n) return { html: `${header("Not bulunamadı", "", "#/kutuphane")}` };
  return {
    html: `${header(n.title || "Yazılı not", "Otomatik kaydedilir", "#/kutuphane", `<button class="iconbtn" id="pin" aria-label="Sabitle">${n.pinned ? "📌" : icon("plus")}</button><button class="iconbtn" id="del" aria-label="Sil">${icon("trash")}</button>`)}
  <input class="ntitle" id="title" placeholder="Başlık" value="${esc(n.title)}">
  <div class="ntools"><button data-ins="# ">Başlık</button><button data-ins="**kalın**">Kalın</button><button data-ins="- ">Madde</button><button data-ins="[ ] ">Yapılacak</button><button data-date>Tarih</button><button id="sketch">${icon("pen")}Çizim</button><button id="hw">${icon("text")}El yazısı</button><button id="prev">Önizle</button><button id="share">${icon("download")}Metin</button><button id="pdfout">${icon("pdf")}PDF</button><button id="tonb">${icon("book")}Deftere çevir</button></div>
  <textarea class="nbody" id="body" placeholder="Yazmaya başla…">${esc(n.body)}</textarea>
  <div class="card pad md hidden" id="preview"></div>`,
    mount(root) {
      const title = root.querySelector<HTMLInputElement>("#title")!, body = root.querySelector<HTMLTextAreaElement>("#body")!;
      const save = () => { saveNotes(notes().map((x) => (x.id === id ? { ...x, title: title.value, body: body.value, updated: Date.now() } : x))); markActive(); };
      title.addEventListener("input", save); body.addEventListener("input", save);
      const ins = (t: string) => { const s = body.selectionStart; const lineStart = body.value.lastIndexOf("\n", s - 1) + 1; const atLine = !t.includes("*"); const pos = atLine ? lineStart : s; body.setRangeText(t, pos, pos, "end"); body.focus(); save(); };
      root.querySelectorAll<HTMLElement>("[data-ins]").forEach((b) => b.addEventListener("click", () => ins(b.dataset.ins!)));
      root.querySelector("[data-date]")!.addEventListener("click", () => { const d = new Date(); body.setRangeText(`${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`, body.selectionStart, body.selectionEnd, "end"); save(); });
      root.querySelector("#prev")!.addEventListener("click", () => {
        const p = root.querySelector<HTMLElement>("#preview")!;
        p.innerHTML = renderNote(body.value);
        p.classList.toggle("hidden"); body.classList.toggle("hidden");
      });
      root.querySelector("#share")!.addEventListener("click", () => {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`${title.value}\n\n${body.value}`], { type: "text/plain" })); a.download = (title.value || "not") + ".txt"; a.click();
      });
      root.querySelector("#sketch")!.addEventListener("click", () => sketchDialog(null, (sid) => { const pos = body.selectionStart; const pre = pos && body.value[pos - 1] !== "\n" ? "\n" : ""; body.setRangeText(`${pre}${SKETCH}${sid}\n`, pos, pos, "end"); save(); toast("Çizim eklendi · Önizle ile görürsün"); }));
      root.querySelector("#hw")!.addEventListener("click", () => handwritingDialog((t) => { const pos = body.selectionStart; body.setRangeText(t, pos, body.selectionEnd, "end"); body.focus(); save(); }));
      root.querySelector("#preview")!.addEventListener("click", (e) => { const im = (e.target as HTMLElement).closest<HTMLElement>("[data-sk]"); if (im) sketchDialog(im.dataset.sk!, () => { root.querySelector<HTMLElement>("#preview")!.innerHTML = renderNote(body.value); }); });
      root.querySelector("#pdfout")!.addEventListener("click", async () => {
        const bytes = await notePdf(title.value, body.value);
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" })); a.download = (title.value || "not") + ".pdf"; a.click();
      });
      root.querySelector("#tonb")!.addEventListener("click", async () => {
        const bytes = await notePdf(title.value, body.value);
        const did = uid();
        await files.set("pdf:" + did, new Blob([bytes as BlobPart], { type: "application/pdf" }));
        saveDocs([...docs(), { id: did, title: title.value || "Yazılı not", type: "pdf", folder: "Notlar", created: Date.now(), opened: Date.now() }]);
        toast("Kütüphaneye PDF olarak eklendi"); location.hash = "#/belge/" + did;
      });
      root.querySelector("#pin")!.addEventListener("click", () => { saveNotes(notes().map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x))); dispatchEvent(new HashChangeEvent("hashchange")); });
      root.querySelector("#del")!.addEventListener("click", () => { if (!confirm("Not silinsin mi?")) return; saveNotes(notes().filter((x) => x.id !== id)); location.hash = "#/kutuphane"; });
      if (!n.body) body.focus();
    },
  };
}

// ---------- yazılı notta çizim alanı (Android: gövdede \uFFFCsketch:<id> satırı) ----------
const SKETCH = "\uFFFCsketch:";
function renderNote(src: string): string {
  return src.split(/\n/).reduce<{ html: string[]; buf: string[] }>((acc, line, i, arr) => {
    const m = line.match(/^\uFFFCsketch:([\w-]+)$/);
    if (!m) acc.buf.push(line);
    if (m || i === arr.length - 1) {
      if (acc.buf.length) acc.html.push(md(acc.buf.join("\n").replace(/^\[x\] /gim, "☑ ").replace(/^\[ \] /gm, "☐ ")));
      acc.buf = [];
      if (m) { const url = store.get<string>("sketch:" + m[1], ""); acc.html.push(url ? `<img class="sketchimg" data-sk="${m[1]}" src="${url}" alt="Çizim">` : ""); }
    }
    return acc;
  }, { html: [], buf: [] }).html.join("");
}
function sketchDialog(existing: string | null, done: (id: string) => void) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="sheet wide"><h3>Çizim</h3><canvas class="sketchpad" width="1000" height="560"></canvas>
    <div class="actions">${["#17181B", "#1E4BF0", "#C2410C", "#15803D"].map((c, i) => `<button class="sw ${i ? "" : "on"}" data-c="${c}" style="background:${c}" aria-label="Renk"></button>`).join("")}<button class="chip" id="skclear">Temizle</button><span class="grow"></span><button class="btn ghost" id="skno">Vazgeç</button><button class="btn" id="skok">Kaydet</button></div></div>`;
  document.body.appendChild(m);
  const cv = m.querySelector("canvas")!, ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
  if (existing) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, cv.width, cv.height); im.src = store.get<string>("sketch:" + existing, ""); }
  let color = "#17181B", last: [number, number] | null = null;
  const pt = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cv.width, ((e.clientY - r.top) / r.height) * cv.height]; };
  cv.addEventListener("pointerdown", (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); last = pt(e); });
  cv.addEventListener("pointermove", (e) => {
    if (!last) return; const p = pt(e);
    ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineWidth = 2 + 4 * (e.pointerType === "pen" ? e.pressure || 0.5 : 0.5);
    ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke(); last = p;
  });
  const up = () => { last = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  m.querySelectorAll<HTMLElement>("[data-c]").forEach((b) => b.addEventListener("click", () => { color = b.dataset.c!; m.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("on", x === b)); }));
  m.querySelector("#skclear")!.addEventListener("click", () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); });
  m.querySelector("#skno")!.addEventListener("click", () => m.remove());
  m.querySelector("#skok")!.addEventListener("click", () => { const id = existing ?? uid(); store.set("sketch:" + id, cv.toDataURL("image/png")); m.remove(); done(id); });
}
/** Yazılı notu A4 PDF'e çevirir (Türkçe harfler için sayfalar tuvale çizilip resim olarak gömülür; çizimler de girer). */
async function notePdf(title: string, body: string): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const W = 1240, H = 1754, M = 110, LH = 42;
  const pages: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D, y = 0;
  const newPage = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; ctx = c.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#17181B"; pages.push(c); y = M; };
  newPage();
  const text = (t: string, font: string, lh: number) => {
    ctx.font = font; const words = t.split(" "); let line = "";
    const flush = () => { if (y + lh > H - M) { newPage(); ctx.font = font; } ctx.fillText(line, M, y + lh * 0.75); y += lh; line = ""; };
    for (const w of words) { const tryL = line ? line + " " + w : w; if (ctx.measureText(tryL).width > W - 2 * M && line) { flush(); line = w; } else line = tryL; }
    flush();
  };
  if (title) { text(title, "bold 52px system-ui, sans-serif", 70); y += 14; }
  for (const raw of body.split("\n")) {
    const sk = raw.match(/^\uFFFCsketch:([\w-]+)$/);
    if (sk) {
      const url = store.get<string>("sketch:" + sk[1], ""); if (!url) continue;
      const im = new Image(); im.src = url; await im.decode().catch(() => undefined);
      const w = W - 2 * M, h = (w * (im.naturalHeight || 560)) / (im.naturalWidth || 1000);
      if (y + h > H - M) newPage();
      ctx.drawImage(im, M, y, w, h); y += h + 16; continue;
    }
    const plain = raw.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/(^|\s)_([^_]+)_/g, "$1$2").replace(/^\[x\] /i, "☑ ").replace(/^\[ \] /, "☐ ").replace(/^- /, "• ");
    const hd = raw.match(/^(#{1,3}) (.*)/);
    if (hd) text(hd[2], `bold ${44 - hd[1].length * 4}px system-ui, sans-serif`, 58);
    else if (!plain.trim()) y += LH / 2;
    else text(plain, "30px system-ui, sans-serif", LH);
  }
  for (const c of pages) {
    const png = await pdf.embedPng(c.toDataURL("image/png"));
    const p = pdf.addPage([595.28, 841.89]); p.drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  return pdf.save();
}

// ---------- kalemle yazma paneli (Android: ML Kit digital ink "tr"; web: Google el yazısı giriş servisi, çizgi verisiyle) ----------
export async function recognizeInk(strokes: number[][][], w: number, h: number, lang = "tr"): Promise<string[]> {
  const res = await fetch("https://inputtools.google.com/request?ime=handwriting&app=sounote&cs=1&oe=UTF-8", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ options: "enable_pre_space", requests: [{ writing_guide: { writing_area_width: w, writing_area_height: h }, ink: strokes, language: lang }] }),
  });
  const j = await res.json();
  if (j[0] !== "SUCCESS") throw new Error("Tanınamadı");
  return (j[1]?.[0]?.[1] ?? []) as string[];
}
function handwritingDialog(insert: (t: string) => void) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="sheet wide"><h3>El yazısı</h3><p class="s">Kalemle ya da parmakla yaz, "Yazıya çevir"e bas, doğru olanı seç.</p><canvas class="sketchpad hwpad" width="1000" height="300"></canvas>
    <div class="chips" id="hwc"></div>
    <div class="actions"><button class="chip" id="hwclear">Temizle</button><span class="grow"></span><button class="btn ghost" id="hwno">Kapat</button><button class="btn" id="hwgo">Yazıya çevir</button></div></div>`;
  document.body.appendChild(m);
  const cv = m.querySelector("canvas")!, ctx = cv.getContext("2d")!;
  const strokes: number[][][] = []; let cur: number[][] | null = null; const t0 = Date.now();
  const clear = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); strokes.length = 0; m.querySelector("#hwc")!.innerHTML = ""; };
  clear();
  const pt = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * cv.width), Math.round(((e.clientY - r.top) / r.height) * cv.height)]; };
  cv.addEventListener("pointerdown", (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); cur = [[x], [y], [Date.now() - t0]]; strokes.push(cur); });
  cv.addEventListener("pointermove", (e) => {
    if (!cur) return; const [x, y] = pt(e); const n = cur[0].length;
    ctx.strokeStyle = "#17181B"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cur[0][n - 1], cur[1][n - 1]); ctx.lineTo(x, y); ctx.stroke();
    cur[0].push(x); cur[1].push(y); cur[2].push(Date.now() - t0);
  });
  const up = () => { cur = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  m.querySelector("#hwclear")!.addEventListener("click", clear);
  m.querySelector("#hwno")!.addEventListener("click", () => m.remove());
  m.querySelector("#hwgo")!.addEventListener("click", async () => {
    if (!strokes.length) { toast("Önce bir şey yaz"); return; }
    const box = m.querySelector<HTMLElement>("#hwc")!; box.innerHTML = `<span class="s">Tanınıyor…</span>`;
    try {
      const c = await recognizeInk(strokes, cv.width, cv.height);
      box.innerHTML = c.length ? c.slice(0, 5).map((t) => `<button class="chip" data-hw="${esc(t)}">${esc(t)}</button>`).join("") : `<span class="s">Tanınamadı, daha büyük yazıp tekrar dene</span>`;
      box.querySelectorAll<HTMLElement>("[data-hw]").forEach((b) => b.addEventListener("click", () => { insert(b.dataset.hw! + " "); clear(); toast("Eklendi · yazmaya devam edebilirsin"); }));
    } catch { box.innerHTML = `<span class="s">Tanıma servisine ulaşılamadı (internet gerekir)</span>`; }
  });
}
