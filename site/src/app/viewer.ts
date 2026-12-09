// Belge ekranı: PDF (pdf.js) ya da defter sayfaları + kalemle not (Apple Pencil basıncı), fosforlu, silgi, yazı, geri al/ileri al,
// yakınlaştırma, notlu PDF dışa aktarma (pdf-lib). Notlar sayfa noktası (pt, sol üst köşe) cinsinden IndexedDB'de (Android InkStore gibi).
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { esc, files, header, icon, markActive, store, toast } from "./core";
import { docs, Template, touchDoc } from "./library";
import type { View } from "./main";

type Tool = "pen" | "hl" | "eraser" | "text" | "hand";
interface Stroke { t: "pen" | "hl"; c: string; w: number; pts: number[] }
interface TextBox { x: number; y: number; s: number; c: string; text: string }
interface Ink { pages: Record<number, Stroke[]>; texts: Record<number, TextBox[]> }
interface PageSize { w: number; h: number }

const COLORS = ["#17181B", "#1E4BF0", "#C2410C", "#15803D", "#7C3AED", "#BE185D"];
const HL_COLORS = ["#FACC15", "#4ADE80", "#60A5FA", "#F472B6"];
const A4 = { w: 595, h: 842 };

export async function viewerView(id: string): Promise<View> {
  const doc = docs().find((d) => d.id === id && !d.deleted);
  if (!doc) return { html: `${header("Belge bulunamadı", "", "#/kutuphane")}` };
  touchDoc(id);
  const ink: Ink = (await files.get<Ink>("ink:" + id)) ?? { pages: {}, texts: {} };
  ink.pages ??= {}; ink.texts ??= {};
  let pdf: any = null;
  let sizes: PageSize[] = [];
  if (doc.type === "pdf") {
    const blob = await files.get<Blob>("pdf:" + id);
    if (!blob) return { html: `${header(doc.title, "", "#/kutuphane")}<p class="body">PDF dosyası bu cihazda yok.</p>` };
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    for (let i = 1; i <= pdf.numPages; i++) { const vp = (await pdf.getPage(i)).getViewport({ scale: 1 }); sizes.push({ w: vp.width, h: vp.height }); }
  } else {
    const s = doc.landscape ? { w: A4.h, h: A4.w } : A4;
    sizes = Array.from({ length: doc.pages ?? 1 }, () => ({ ...s }));
  }
  const prefs = store.get("pen", { tool: "pen" as Tool, color: COLORS[0], hl: HL_COLORS[0], width: 1.6, finger: false });
  return {
    full: true,
    html: `<div class="vbar">
      <a class="iconbtn" href="#/kutuphane" aria-label="Geri">${icon("back")}</a>
      <div class="vtitle">${esc(doc.title)}<span id="pg"></span></div>
      <div class="tools">
        ${(["pen", "hl", "eraser", "text", "hand"] as Tool[]).map((t) => `<button class="tool" data-tool="${t}" aria-label="${{ pen: "Kalem", hl: "Fosforlu", eraser: "Silgi", text: "Yazı", hand: "Kaydır" }[t]}">${icon({ pen: "pen", hl: "highlighter", eraser: "eraser", text: "text", hand: "hand" }[t])}</button>`).join("")}
        <span class="sep"></span>
        <button class="tool" id="undo" aria-label="Geri al">${icon("undo")}</button><button class="tool" id="redo" aria-label="İleri al">${icon("redo")}</button>
        <button class="tool" id="menu" aria-label="Menü">${icon("more")}</button>
      </div></div>
    <div class="vsub" id="sub"></div>
    <div class="pages" id="pages">${sizes.map((_, i) => `<div class="page" data-p="${i}"><canvas class="bg"></canvas><canvas class="ink"></canvas></div>`).join("")}</div>
    ${doc.type === "notebook" ? `<div class="center"><button class="btn ghost" id="addpage">${icon("plus")}Sayfa ekle</button></div>` : ""}
    <div class="zoom"><button id="zout" aria-label="Uzaklaş">−</button><span id="zv">100%</span><button id="zin" aria-label="Yakınlaş">+</button></div>`,
    mount(root) {
      const pagesEl = root.querySelector<HTMLElement>("#pages")!;
      const pageEls = () => [...pagesEl.querySelectorAll<HTMLElement>(".page")];
      let zoom = 1;
      let tool: Tool = prefs.tool;
      const undo: { p: number; before: string }[] = [], redo: { p: number; before: string }[] = [];
      const snap = (p: number) => JSON.stringify({ s: ink.pages[p] ?? [], t: ink.texts[p] ?? [] });
      const restore = (p: number, s: string) => { const o = JSON.parse(s); ink.pages[p] = o.s; ink.texts[p] = o.t; };
      let saveT: ReturnType<typeof setTimeout>;
      const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { files.set("ink:" + id, ink); markActive(); }, 400); };
      const record = (p: number) => { undo.push({ p, before: snap(p) }); if (undo.length > 100) undo.shift(); redo.length = 0; };
      const savePrefs = () => store.set("pen", prefs);

      // ---------- yerleşim ----------
      const baseScale = () => Math.min(pagesEl.clientWidth - 16, 1100) / Math.max(...sizes.map((s) => s.w));
      const scale = () => baseScale() * zoom;
      const rendered = new Map<number, number>(); // sayfa → çizildiği ölçek
      function layout() {
        const s = scale();
        pageEls().forEach((el, i) => {
          const { w, h } = sizes[i];
          el.style.width = w * s + "px"; el.style.height = h * s + "px";
          const ic = el.querySelector<HTMLCanvasElement>(".ink")!;
          const dpr = Math.min(devicePixelRatio || 1, 2);
          ic.width = Math.round(w * s * dpr); ic.height = Math.round(h * s * dpr);
          drawInk(i);
        });
        rendered.clear();
        (root.querySelector("#zv") as HTMLElement).textContent = Math.round(zoom * 100) + "%";
        renderVisible();
      }
      async function renderBg(i: number) {
        const el = pageEls()[i]; if (!el) return;
        const s = scale();
        if (rendered.get(i) === s) return;
        rendered.set(i, s);
        const c = el.querySelector<HTMLCanvasElement>(".bg")!;
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const W = Math.round(sizes[i].w * s * dpr), H = Math.round(sizes[i].h * s * dpr);
        if (pdf) {
          const page = await pdf.getPage(i + 1);
          const vp = page.getViewport({ scale: s * dpr });
          const off = document.createElement("canvas"); off.width = W; off.height = H;
          await page.render({ canvas: off, canvasContext: off.getContext("2d")!, viewport: vp }).promise;
          if (rendered.get(i) !== s) return;
          c.width = W; c.height = H; c.getContext("2d")!.drawImage(off, 0, 0);
        } else {
          c.width = W; c.height = H;
          drawTemplate(c.getContext("2d")!, doc!.template ?? "lined", sizes[i], s * dpr);
        }
      }
      let io: IntersectionObserver | null = null;
      function renderVisible() {
        io?.disconnect();
        io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && renderBg(Number((e.target as HTMLElement).dataset.p))), { rootMargin: "600px 0px" });
        pageEls().forEach((el) => io!.observe(el));
      }
      const pg = root.querySelector<HTMLElement>("#pg")!;
      const onScroll = () => {
        const mid = innerHeight / 2;
        const i = pageEls().findIndex((el) => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
        if (i >= 0) pg.textContent = ` · ${i + 1}/${sizes.length}`;
      };
      addEventListener("scroll", onScroll, { passive: true });

      // ---------- çizim ----------
      function drawStroke(ctx: CanvasRenderingContext2D, st: Stroke, k: number) {
        const p = st.pts; if (p.length < 3) return;
        ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = st.c;
        if (st.t === "hl") {
          ctx.globalAlpha = 0.35; ctx.lineWidth = st.w * k; ctx.beginPath(); ctx.moveTo(p[0] * k, p[1] * k);
          for (let i = 3; i < p.length; i += 3) ctx.lineTo(p[i] * k, p[i + 1] * k);
          ctx.stroke(); ctx.globalAlpha = 1; return;
        }
        if (p.length === 3) { ctx.fillStyle = st.c; ctx.beginPath(); ctx.arc(p[0] * k, p[1] * k, (st.w * k * (0.55 + 0.9 * p[2])) / 2, 0, 7); ctx.fill(); return; }
        for (let i = 3; i < p.length; i += 3) {
          const x0 = p[i - 3], y0 = p[i - 2], x1 = p[i], y1 = p[i + 1];
          const pr = (p[i - 1] + p[i + 2]) / 2;
          ctx.lineWidth = Math.max(0.6, st.w * k * (0.55 + 0.9 * pr));
          ctx.beginPath();
          if (i >= 6) { const mx = (p[i - 6] + x0) / 2, my = (p[i - 5] + y0) / 2; ctx.moveTo(mx * k, my * k); ctx.quadraticCurveTo(x0 * k, y0 * k, ((x0 + x1) / 2) * k, ((y0 + y1) / 2) * k); }
          else { ctx.moveTo(x0 * k, y0 * k); ctx.lineTo(((x0 + x1) / 2) * k, ((y0 + y1) / 2) * k); }
          ctx.stroke();
        }
        const n = p.length; ctx.beginPath(); ctx.moveTo(((p[n - 6] + p[n - 3]) / 2) * k, ((p[n - 5] + p[n - 2]) / 2) * k); ctx.lineTo(p[n - 3] * k, p[n - 2] * k); ctx.stroke();
      }
      function drawInk(i: number, live?: Stroke) {
        const c = pageEls()[i]?.querySelector<HTMLCanvasElement>(".ink"); if (!c) return;
        const ctx = c.getContext("2d")!; ctx.clearRect(0, 0, c.width, c.height);
        const k = c.width / sizes[i].w;
        const all = [...(ink.pages[i] ?? []), ...(live ? [live] : [])];
        for (const st of all.filter((s) => s.t === "hl")) drawStroke(ctx, st, k);
        for (const st of all.filter((s) => s.t === "pen")) drawStroke(ctx, st, k);
        for (const tb of ink.texts[i] ?? []) {
          ctx.fillStyle = tb.c; ctx.font = `${tb.s * k}px system-ui, sans-serif`; ctx.textBaseline = "top";
          tb.text.split("\n").forEach((l, j) => ctx.fillText(l, tb.x * k, (tb.y + j * tb.s * 1.25) * k));
        }
      }

      // ---------- girdi ----------
      const pointers = new Map<number, { x: number; y: number }>();
      let penDown = false; let pinch: { d: number; z: number } | null = null;
      let cur: { page: number; st: Stroke } | null = null;
      const toPt = (el: HTMLElement, e: PointerEvent, page: number) => { const r = el.getBoundingClientRect(); const k = r.width / sizes[page].w; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
      const capture = (el: HTMLElement, e: PointerEvent) => { try { el.setPointerCapture(e.pointerId); } catch { /* bazı tarayıcılarda yakalanamaz */ } };
      const draws = (e: PointerEvent) => tool !== "hand" && (e.pointerType === "pen" || e.pointerType === "mouse" || (e.pointerType === "touch" && prefs.finger));
      function erase(page: number, x: number, y: number) {
        const r = 9 / zoom; const list = ink.pages[page] ?? [];
        const keep = list.filter((st) => { for (let i = 0; i < st.pts.length; i += 3) if (Math.hypot(st.pts[i] - x, st.pts[i + 1] - y) < r + st.w) return false; return true; });
        const tkeep = (ink.texts[page] ?? []).filter((t) => !(x >= t.x && x <= t.x + t.s * t.text.length * 0.55 && y >= t.y && y <= t.y + t.s * 1.3 * t.text.split("\n").length));
        if (keep.length !== list.length || tkeep.length !== (ink.texts[page] ?? []).length) { ink.pages[page] = keep; ink.texts[page] = tkeep; drawInk(page); save(); }
      }
      pageEls().forEach((el, page) => {
        el.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "touch" && penDown) return; // avuç içi
          if (!draws(e)) { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); capture(el, e); return; }
          e.preventDefault(); capture(el, e);
          const [x, y] = toPt(el, e, page);
          if (tool === "text") { addText(page, x, y); return; }
          record(page);
          if (tool === "eraser") { penDown = true; cur = { page, st: { t: "pen", c: "", w: 0, pts: [] } }; erase(page, x, y); return; }
          penDown = e.pointerType === "pen";
          const pr = e.pointerType === "pen" ? e.pressure || 0.5 : 0.5;
          cur = { page, st: tool === "hl" ? { t: "hl", c: prefs.hl, w: 12, pts: [x, y, pr] } : { t: "pen", c: prefs.color, w: prefs.width, pts: [x, y, pr] } };
          drawInk(page, cur.st);
        });
        el.addEventListener("pointermove", (e) => {
          if (pointers.has(e.pointerId)) { panOrPinch(e); return; }
          if (!cur || cur.page !== page) return;
          e.preventDefault();
          const co: PointerEvent[] = (e as any).getCoalescedEvents?.() ?? [];
          const evs = co.length ? co : [e];
          for (const ev of evs) {
            const [x, y] = toPt(el, ev, page);
            if (tool === "eraser") { erase(page, x, y); continue; }
            const p = cur.st.pts, n = p.length;
            if (Math.hypot(p[n - 3] - x, p[n - 2] - y) < 0.6 / zoom) continue;
            p.push(x, y, ev.pointerType === "pen" ? ev.pressure || 0.5 : 0.5);
          }
          if (tool !== "eraser") drawInk(page, cur.st);
        });
        const end = (e: PointerEvent) => {
          if (pointers.delete(e.pointerId)) { if (pointers.size < 2 && pinch) { pinch = null; layout(); } return; }
          if (!cur || cur.page !== page) return;
          if (tool !== "eraser" && cur.st.pts.length >= 3) { (ink.pages[page] ??= []).push(cur.st); save(); }
          cur = null; penDown = false; drawInk(page);
        };
        el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
      });
      function panOrPinch(e: PointerEvent) {
        const prev = pointers.get(e.pointerId)!;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 1) { scrollBy(-(e.clientX - prev.x), -(e.clientY - prev.y)); pagesEl.scrollLeft -= e.clientX - prev.x; return; }
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (!pinch) { pinch = { d, z: zoom }; return; }
        const nz = Math.max(0.5, Math.min(4, (pinch.z * d) / pinch.d));
        pagesEl.style.setProperty("--pz", String(nz / zoom));
        pagesEl.classList.add("pinching");
        setZoomLater(nz);
      }
      let pendingZoom = 0;
      function setZoomLater(z: number) { pendingZoom = z; }
      const applyZoom = (z: number) => { const yRatio = scrollY / Math.max(1, document.body.scrollHeight); zoom = z; pagesEl.classList.remove("pinching"); pagesEl.style.removeProperty("--pz"); layout(); scrollTo(0, yRatio * document.body.scrollHeight); };
      pagesEl.addEventListener("pointerup", () => { if (pendingZoom && pointers.size < 2) { const z = pendingZoom; pendingZoom = 0; applyZoom(z); } });
      root.querySelector("#zin")!.addEventListener("click", () => applyZoom(Math.min(4, zoom * 1.25)));
      root.querySelector("#zout")!.addEventListener("click", () => applyZoom(Math.max(0.5, zoom / 1.25)));

      function addText(page: number, x: number, y: number) {
        const list = (ink.texts[page] ??= []);
        const hit = list.findIndex((t) => x >= t.x - 4 && x <= t.x + t.s * Math.max(...t.text.split("\n").map((l) => l.length)) * 0.55 && y >= t.y - 4 && y <= t.y + t.s * 1.3 * t.text.split("\n").length);
        const old = hit >= 0 ? list[hit].text : "";
        const text = prompt(hit >= 0 ? "Yazıyı düzenle (boş bırakırsan silinir)" : "Yazı", old);
        if (text === null) return;
        record(page);
        if (hit >= 0) { if (text.trim()) list[hit].text = text; else list.splice(hit, 1); }
        else if (text.trim()) list.push({ x, y, s: 14, c: prefs.color, text });
        drawInk(page); save();
      }

      // ---------- araç çubuğu ----------
      const sub = root.querySelector<HTMLElement>("#sub")!;
      function paintTools() {
        root.querySelectorAll<HTMLElement>("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === tool));
        const fingerToggle = `<label class="fin"><input type="checkbox" id="finger" ${prefs.finger ? "checked" : ""}> Parmakla çiz</label>`;
        if (tool === "pen" || tool === "text") sub.innerHTML = `${COLORS.map((c) => `<button class="sw ${c === prefs.color ? "on" : ""}" data-c="${c}" style="background:${c}"></button>`).join("")}<input type="color" id="cc" value="${prefs.color}" aria-label="Renk seç">${tool === "pen" ? `<input type="range" id="w" min="0.4" max="6" step="0.2" value="${prefs.width}" aria-label="Kalınlık"><span class="wv">${prefs.width.toFixed(1)}</span>` : ""}${fingerToggle}`;
        else if (tool === "hl") sub.innerHTML = `${HL_COLORS.map((c) => `<button class="sw ${c === prefs.hl ? "on" : ""}" data-h="${c}" style="background:${c}"></button>`).join("")}${fingerToggle}`;
        else if (tool === "eraser") sub.innerHTML = `<span class="s">Silmek istediğin çizginin üstünden geç</span>${fingerToggle}`;
        else sub.innerHTML = `<span class="s">Kaydırma modu: kalem de sayfayı kaydırır</span>`;
        pagesEl.classList.toggle("drawing", tool !== "hand");
        pagesEl.classList.toggle("fingerdraw", prefs.finger && tool !== "hand");
        sub.querySelectorAll<HTMLElement>("[data-c]").forEach((b) => b.addEventListener("click", () => { prefs.color = b.dataset.c!; savePrefs(); paintTools(); }));
        sub.querySelectorAll<HTMLElement>("[data-h]").forEach((b) => b.addEventListener("click", () => { prefs.hl = b.dataset.h!; savePrefs(); paintTools(); }));
        sub.querySelector<HTMLInputElement>("#cc")?.addEventListener("input", (e) => { prefs.color = (e.target as HTMLInputElement).value; savePrefs(); });
        sub.querySelector<HTMLInputElement>("#w")?.addEventListener("input", (e) => { prefs.width = Number((e.target as HTMLInputElement).value); (sub.querySelector(".wv") as HTMLElement).textContent = prefs.width.toFixed(1); savePrefs(); });
        sub.querySelector<HTMLInputElement>("#finger")?.addEventListener("change", (e) => { prefs.finger = (e.target as HTMLInputElement).checked; savePrefs(); paintTools(); });
      }
      root.querySelectorAll<HTMLElement>("[data-tool]").forEach((b) => b.addEventListener("click", () => { tool = b.dataset.tool as Tool; prefs.tool = tool; savePrefs(); paintTools(); }));
      const doUndo = (from: typeof undo, to: typeof undo) => { const u = from.pop(); if (!u) return; to.push({ p: u.p, before: snap(u.p) }); restore(u.p, u.before); drawInk(u.p); save(); };
      root.querySelector("#undo")!.addEventListener("click", () => doUndo(undo, redo));
      root.querySelector("#redo")!.addEventListener("click", () => doUndo(redo, undo));
      const keys = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? doUndo(redo, undo) : doUndo(undo, redo); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); doUndo(redo, undo); } };
      addEventListener("keydown", keys);
      root.querySelector("#addpage")?.addEventListener("click", () => {
        sizes.push({ ...sizes[sizes.length - 1] });
        touchDoc(id, { pages: sizes.length });
        pagesEl.insertAdjacentHTML("beforeend", `<div class="page" data-p="${sizes.length - 1}"><canvas class="bg"></canvas><canvas class="ink"></canvas></div>`);
        dispatchEvent(new HashChangeEvent("hashchange"));
      });
      root.querySelector("#menu")!.addEventListener("click", () => menu());
      function menu() {
        const m = document.createElement("div");
        m.className = "modal";
        m.innerHTML = `<div class="sheet"><h3>${esc(doc!.title)}</h3><div class="card list">
          <button class="row btnrow" data-a="export">${icon("download", "i ri")}<div class="grow"><div class="t">Notlu PDF olarak indir</div><div class="s">Kalem ve yazılar PDF'e işlenir</div></div></button>
          <button class="row btnrow" data-a="clear">${icon("trash", "i ri")}<div class="grow"><div class="t">Bu sayfadaki notları temizle</div></div></button>
          ${pdf ? `<button class="row btnrow" data-a="ask">${icon("spark", "i ri")}<div class="grow"><div class="t">Bu sayfayı asistana sor</div><div class="s">Sayfanın metni sohbete eklenir</div></div></button>
          <button class="row btnrow" data-a="cards">${icon("cards", "i ri")}<div class="grow"><div class="t">Bu sayfadan bilgi kartı üret</div></div></button>` : ""}
        </div><div class="actions"><span class="grow"></span><button class="btn ghost" data-a="close">Kapat</button></div></div>`;
        document.body.appendChild(m);
        m.addEventListener("click", async (ev) => {
          const a = (ev.target as HTMLElement).closest<HTMLElement>("[data-a]")?.dataset.a; if (!a) return;
          const cp = currentPage();
          if (a === "close") m.remove();
          if (a === "clear") { record(cp); ink.pages[cp] = []; ink.texts[cp] = []; drawInk(cp); save(); m.remove(); }
          if (a === "export") { m.remove(); toast("PDF hazırlanıyor…"); try { await exportPdf(); } catch (e) { toast("Dışa aktarılamadı: " + (e as Error).message, 5000); } }
          if (a === "ask" || a === "cards") {
            const text = (await (await pdf.getPage(cp + 1)).getTextContent()).items.map((it: any) => it.str).join(" ").replace(/\s+/g, " ").trim();
            m.remove();
            if (!text) { toast("Bu sayfada metin yok (taranmış olabilir)"); return; }
            if (a === "ask") { location.hash = "#/asistan?q=" + encodeURIComponent(`Bu sayfayı açıkla ve önemli noktaları özetle (${doc!.title}, s. ${cp + 1}):\n\n${text.slice(0, 6000)}`); }
            else { store.set("cardSource", text.slice(0, 12000)); location.hash = "#/kartlar"; }
          }
        });
      }
      const currentPage = () => { const mid = innerHeight / 2; const i = pageEls().findIndex((el) => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; }); return Math.max(0, i); };

      async function exportPdf() {
        const { PDFDocument, rgb, StandardFonts, LineCapStyle } = await import("pdf-lib");
        let out: any;
        if (pdf) { out = await PDFDocument.load(new Uint8Array(await (await files.get<Blob>("pdf:" + id))!.arrayBuffer()), { ignoreEncryption: true }); }
        else {
          out = await PDFDocument.create();
          for (const s of sizes) { const p = out.addPage([s.w, s.h]); templateLines(doc!.template ?? "lined", s).forEach(([x1, y1, x2, y2, dot]) => dot ? p.drawCircle({ x: x1, y: s.h - y1, size: 0.8, color: rgb(0.75, 0.76, 0.8) }) : p.drawLine({ start: { x: x1, y: s.h - y1 }, end: { x: x2, y: s.h - y2 }, thickness: 0.5, color: rgb(0.78, 0.8, 0.86) })); }
        }
        const font = await out.embedFont(StandardFonts.Helvetica);
        const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
        const ascii = (s: string) => s.replace(/ı/g, "i").replace(/İ/g, "I").replace(/ş/g, "s").replace(/Ş/g, "S").replace(/ğ/g, "g").replace(/Ğ/g, "G").replace(/[^\x00-\xFF]/g, "?");
        out.getPages().forEach((p: any, i: number) => {
          const h = p.getHeight();
          for (const st of ink.pages[i] ?? []) {
            const pts = st.pts; if (pts.length < 3) continue;
            let d = `M ${pts[0].toFixed(2)} ${pts[1].toFixed(2)}`;
            for (let j = 3; j < pts.length; j += 3) d += ` L ${pts[j].toFixed(2)} ${pts[j + 1].toFixed(2)}`;
            if (pts.length === 3) d += ` L ${(pts[0] + 0.1).toFixed(2)} ${pts[1].toFixed(2)}`;
            let avg = 0; for (let j = 2; j < pts.length; j += 3) avg += pts[j]; avg /= pts.length / 3;
            p.drawSvgPath(d, { x: 0, y: h, borderColor: hex(st.c), borderWidth: st.t === "hl" ? st.w : st.w * (0.55 + 0.9 * avg), borderOpacity: st.t === "hl" ? 0.35 : 1, borderLineCap: LineCapStyle.Round });
          }
          for (const tb of ink.texts[i] ?? []) tb.text.split("\n").forEach((l, j) => p.drawText(ascii(l), { x: tb.x, y: h - tb.y - tb.s * (j * 1.25 + 0.85), size: tb.s, font, color: hex(tb.c) }));
        });
        const bytes = await out.save();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        a.download = `${doc!.title} (notlu).pdf`; a.click();
        toast("Notlu PDF indirildi");
      }

      paintTools();
      requestAnimationFrame(() => { layout(); onScroll(); });
      const ro = new ResizeObserver(() => { rendered.clear(); layout(); }); ro.observe(pagesEl);
      // sayfadan çıkınca dinleyicileri bırak
      const off = () => { removeEventListener("scroll", onScroll); removeEventListener("keydown", keys); ro.disconnect(); io?.disconnect(); clearTimeout(saveT); files.set("ink:" + id, ink); removeEventListener("hashchange", off); };
      addEventListener("hashchange", off);
    },
  };
}

// ---------- defter şablonları ----------
function templateLines(t: Template, s: PageSize): [number, number, number, number, boolean?][] {
  const L: [number, number, number, number, boolean?][] = [];
  if (t === "lined") for (let y = 72; y < s.h - 36; y += 24) L.push([36, y, s.w - 36, y]);
  if (t === "grid") { for (let y = 36; y <= s.h - 36; y += 18) L.push([36, y, s.w - 36, y]); for (let x = 36; x <= s.w - 36; x += 18) L.push([x, 36, x, s.h - 36]); }
  if (t === "dotted") for (let y = 36; y <= s.h - 36; y += 18) for (let x = 36; x <= s.w - 36; x += 18) L.push([x, y, x, y, true]);
  if (t === "cornell") { L.push([36, 96, s.w - 36, 96], [170, 96, 170, s.h - 150], [36, s.h - 150, s.w - 36, s.h - 150]); for (let y = 120; y < s.h - 150; y += 24) L.push([170, y, s.w - 36, y]); }
  return L;
}
function drawTemplate(ctx: CanvasRenderingContext2D, t: Template, s: PageSize, k: number) {
  ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, s.w * k, s.h * k);
  for (const [x1, y1, x2, y2, dot] of templateLines(t, s)) {
    if (dot) { ctx.fillStyle = "#BFC3CC"; ctx.beginPath(); ctx.arc(x1 * k, y1 * k, 0.9 * k, 0, 7); ctx.fill(); continue; }
    ctx.strokeStyle = t === "cornell" && (x1 === 170 || y1 === 96 || y1 === s.h - 150) ? "#9AA6D8" : "#D5D9E3";
    ctx.lineWidth = Math.max(1, 0.6 * k); ctx.beginPath(); ctx.moveTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k); ctx.stroke();
  }
}
