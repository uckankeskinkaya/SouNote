// Kütüphane (PDF'ler, defterler, klasörler, çöp kutusu) ve yazılı notlar. PDF'ler IndexedDB'de, liste localStorage'da.
import { DAY, esc, files, header, icon, markActive, md, MONTHS, store, toast, uid } from "./core";
import type { View } from "./main";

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
  ${folders.length ? `<nav class="seg wrap"><a class="${sel ? "" : "on"}" data-f="">Hepsi</a>${folders.map((f) => `<a class="${f === sel ? "on" : ""}" data-f="${esc(f)}">${esc(f)}</a>`).join("")}</nav>` : ""}
  ${live.length > 1 ? `<div class="libbar"><div class="searchbox">${icon("search")}<input id="lq" type="search" placeholder="Belgelerde ara"></div>
    <select id="sort" aria-label="Sırala"><option value="opened" ${sort === "opened" ? "selected" : ""}>Son açılan</option><option value="created" ${sort === "created" ? "selected" : ""}>Eklenen</option><option value="title" ${sort === "title" ? "selected" : ""}>Ad</option></select></div>` : ""}
  ${tags.length ? `<div class="chips tags"><a class="chip ${tag ? "off" : ""}" data-tag="">Tüm etiketler</a>${tags.map((t) => `<a class="chip ${t === tag ? "" : "off"}" data-tag="${esc(t)}">#${esc(t)}</a>`).join("")}</div>` : ""}
  ${shown.length ? `<div class="docs">${shown.map((d) => `<div class="doc" data-title="${esc(d.title.toLocaleLowerCase("tr"))} ${esc((d.tags ?? []).join(" ").toLocaleLowerCase("tr"))}"><a href="#/belge/${d.id}" class="cover ${d.type === "notebook" ? "tp-" + (d.template ?? "lined") : "pdfc"}" data-thumb="${d.id}">${d.type === "pdf" ? icon("pdf") : ""}</a>
      <div class="meta"><a href="#/belge/${d.id}" class="t">${esc(d.title)}</a><div class="s">${d.type === "pdf" ? "PDF" : "Defter"} · ${when(d.opened)}${d.folder ? " · " + esc(d.folder) : ""}${(d.tags ?? []).map((t) => ` <span class="tag">#${esc(t)}</span>`).join("")}</div></div>
      <button class="iconbtn sm" data-menu="${d.id}" aria-label="Menü">${icon("more")}</button></div>`).join("")}</div>`
      : `<div class="card pad center"><p class="t">Kütüphanen boş</p><p class="s">Ders PDF'lerini Drive'dan indirip buraya ekle, ya da boş bir defter aç. Hepsi bu cihazda saklanır.</p></div>`}
  ${ns.length ? `<section><div class="sh"><h2>Yazılı notlar</h2></div><div class="card list">${ns.map((n) => `<a class="row" href="#/not-yaz/${n.id}">${icon("note", "i ri")}<div class="grow"><div class="t">${n.pinned ? "📌 " : ""}${esc(n.title || "Başlıksız not")}</div><div class="s">${esc(n.body.replace(/\s+/g, " ").slice(0, 80))}</div></div><span class="left">${when(n.updated)}</span></a>`).join("")}</div></section>` : ""}
  ${trash.length ? `<section><div class="sh"><h2>Çöp kutusu</h2><span class="s">30 gün sonra silinir</span></div><div class="card list">${trash.map((d) => `<div class="row"><div class="grow"><div class="t">${esc(d.title)}</div><div class="s">${Math.max(0, 30 - Math.floor((Date.now() - d.deleted!) / DAY))} gün kaldı</div></div><button class="chip" data-restore="${d.id}">Geri al</button><button class="iconbtn sm" data-purge="${d.id}" aria-label="Kalıcı sil">${icon("trash")}</button></div>`).join("")}</div></section>` : ""}`,
    mount(root) {
      const rerender = () => dispatchEvent(new HashChangeEvent("hashchange"));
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
    <div class="actions"><button class="btn bad" id="del">${icon("trash")}Çöpe at</button><span class="grow"></span><button class="btn ghost" id="cancel">Vazgeç</button><button class="btn" id="ok">Kaydet</button></div></div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  m.querySelector("#cancel")!.addEventListener("click", close);
  m.querySelector("#ok")!.addEventListener("click", () => {
    const t = (m.querySelector("#mt") as HTMLInputElement).value.trim(), f = (m.querySelector("#mf") as HTMLInputElement).value.trim();
    const tg = [...new Set((m.querySelector("#mtag") as HTMLInputElement).value.split(",").map((x) => x.trim().replace(/^#/, "")).filter(Boolean))];
    saveDocs(docs().map((x) => (x.id === id ? { ...x, title: t || x.title, folder: f || undefined, tags: tg.length ? tg : undefined } : x))); close(); done();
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
  <div class="ntools"><button data-ins="# ">Başlık</button><button data-ins="**kalın**">Kalın</button><button data-ins="- ">Madde</button><button data-ins="[ ] ">Yapılacak</button><button data-date>Tarih</button><button id="prev">Önizle</button><button id="share">${icon("download")}İndir</button></div>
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
        p.innerHTML = md(body.value.replace(/^\[x\] /gim, "☑ ").replace(/^\[ \] /gm, "☐ "));
        p.classList.toggle("hidden"); body.classList.toggle("hidden");
      });
      root.querySelector("#share")!.addEventListener("click", () => {
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`${title.value}\n\n${body.value}`], { type: "text/plain" })); a.download = (title.value || "not") + ".txt"; a.click();
      });
      root.querySelector("#pin")!.addEventListener("click", () => { saveNotes(notes().map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x))); dispatchEvent(new HashChangeEvent("hashchange")); });
      root.querySelector("#del")!.addEventListener("click", () => { if (!confirm("Not silinsin mi?")) return; saveNotes(notes().filter((x) => x.id !== id)); location.hash = "#/kutuphane"; });
      if (!n.body) body.focus();
    },
  };
}
