// Belge ekranı: PDF (pdf.js) ya da defter sayfaları + kalemle not (Apple Pencil basıncı), fosforlu, silgi, şekil, lasso, yazı, damga, resim,
// ezber bandı, lazer, katmanlar, geri al/ileri al, yakınlaştırma, sayfa işlemleri, yer imleri, PDF'te arama, gece okuma, ses kaydı,
// notlu PDF dışa aktarma (pdf-lib). Notlar sayfa noktası (pt, sol üst köşe) cinsinden IndexedDB'de (Android InkStore gibi).
import "./polyfills";
import { dayKey, esc, files, header, icon, markActive, store, toast } from "./core";
import { docs, Template, touchDoc } from "./library";
import type { View } from "./main";

type Tool = "pen" | "hl" | "eraser" | "shape" | "lasso" | "text" | "stamp" | "tape" | "laser" | "hand";
type ShapeKind = "line" | "arrow" | "rect" | "ellipse" | "triangle";
interface Stroke { t: "pen" | "hl" | "tape"; c: string; w: number; pts: number[]; l?: number; open?: boolean; k?: "ball" | "pencil"; sq?: boolean; a?: string; ms?: number }
type PenType = "fountain" | "ball" | "pencil";
const PEN_TYPES: [PenType, string][] = [["fountain", "Dolma"], ["ball", "Tükenmez"], ["pencil", "Kurşun"]];
interface Fav { penType: PenType; color: string; width: number }
const TEXT_BGS = ["", "#FFF3A3", "#CDEBFF", "#D7F5D0", "#FFD6E0"];
/** Yazı/resim döndürme: merkez etrafında (derece, saat yönü). */
function rotAround(ctx: CanvasRenderingContext2D, deg: number | undefined, cx: number, cy: number) { if (!deg) return; ctx.translate(cx, cy); ctx.rotate((deg * Math.PI) / 180); ctx.translate(-cx, -cy); }
interface TextBox { x: number; y: number; s: number; c: string; text: string; stamp?: boolean; b?: boolean; bg?: string; r?: number }
interface Img { x: number; y: number; w: number; h: number; src: string; r?: number }
interface Layer { name: string; hidden: boolean }
interface Ink { pages: Record<number, Stroke[]>; texts: Record<number, TextBox[]>; images: Record<number, Img[]>; layers: Layer[]; active: number; bookmarks: number[] }
interface PageSize { w: number; h: number }
interface Sel { page: number; strokes: Stroke[]; texts: TextBox[]; images: Img[] }

const COLORS = ["#17181B", "#1E4BF0", "#C2410C", "#15803D", "#7C3AED", "#BE185D"];
const HL_COLORS = ["#FACC15", "#4ADE80", "#60A5FA", "#F472B6"];
const TAPE_COLORS = ["#F59E0B", "#38BDF8", "#A78BFA", "#F472B6"];
const STICKERS = ["star", "check", "heart", "idea", "warning", "question", "pin", "clock", "thumbs", "fire", "books", "arrow"];
const STAMPS = ["✓", "✗", "★", "!", "?", "♥", "→", "①", "②", "③"];
const SHAPES: [ShapeKind, string][] = [["line", "Çizgi"], ["arrow", "Ok"], ["rect", "Dikdörtgen"], ["ellipse", "Elips"], ["triangle", "Üçgen"]];
const TOOLS: [Tool, string, string][] = [["pen", "Kalem", "pen"], ["hl", "Fosforlu", "highlighter"], ["eraser", "Silgi", "eraser"], ["shape", "Şekil", "shape"], ["lasso", "Lasso", "lasso"],
  ["text", "Yazı", "text"], ["stamp", "Damga", "stamp"], ["tape", "Ezber bandı", "tape"], ["laser", "Lazer", "laser"], ["hand", "Kaydır", "hand"]];
const A4 = { w: 595, h: 842 };
const CANVAS = 4800; // sonsuz tuval: 4800×4800 pt tek sayfa
/** Damga yolları (0..1 kare, y aşağı; pdf-lib drawSvgPath ölçekler). [yol, dolu mu] */
const STAMP_PATHS: Record<string, [string, boolean]> = {
  "✓": ["M 0.1 0.55 L 0.38 0.85 L 0.92 0.15", false],
  "✗": ["M 0.15 0.15 L 0.85 0.85 M 0.85 0.15 L 0.15 0.85", false],
  "→": ["M 0.08 0.5 L 0.9 0.5 M 0.6 0.2 L 0.9 0.5 L 0.6 0.8", false],
  "★": [(() => { let d = ""; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.5, a = -Math.PI / 2 + (i * Math.PI) / 5; d += `${i ? "L" : "M"} ${(0.5 + r * Math.cos(a)).toFixed(3)} ${(0.53 + r * Math.sin(a)).toFixed(3)} `; } return d + "Z"; })(), true],
  "♥": ["M 0.5 0.88 C 0.1 0.6 0.02 0.42 0.08 0.27 C 0.16 0.08 0.42 0.1 0.5 0.3 C 0.58 0.1 0.84 0.08 0.92 0.27 C 0.98 0.42 0.9 0.6 0.5 0.88 Z", true],
};
const MAX_LAYERS = 5;

/** Basit şekli nokta listesine çevirir (x, y, basınç üçlüleri). */
export function shapePoints(kind: ShapeKind, x0: number, y0: number, x1: number, y1: number): number[] {
  const P: number[] = [];
  // kenarları sık noktalarla çiz: kalem yumuşatması köşeleri yuvarlamasın
  const add = (x: number, y: number) => {
    const n = P.length;
    if (n && kind !== "ellipse") { const px = P[n - 3], py = P[n - 2]; const k = Math.ceil(Math.hypot(x - px, y - py) / 3); for (let i = 1; i < k; i++) P.push(px + ((x - px) * i) / k, py + ((y - py) * i) / k, 0.5); }
    P.push(x, y, 0.5);
  };
  if (kind === "line") { add(x0, y0); add(x1, y1); }
  else if (kind === "arrow") {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.min(18, Math.hypot(x1 - x0, y1 - y0) * 0.35);
    add(x0, y0); add(x1, y1); add(x1 - L * Math.cos(a - 0.45), y1 - L * Math.sin(a - 0.45)); add(x1, y1); add(x1 - L * Math.cos(a + 0.45), y1 - L * Math.sin(a + 0.45));
  } else if (kind === "rect") { add(x0, y0); add(x1, y0); add(x1, y1); add(x0, y1); add(x0, y0); }
  else if (kind === "triangle") { add((x0 + x1) / 2, y0); add(x1, y1); add(x0, y1); add((x0 + x1) / 2, y0); }
  else { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2; for (let i = 0; i <= 48; i++) add(cx + rx * Math.cos((i / 48) * Math.PI * 2), cy + ry * Math.sin((i / 48) * Math.PI * 2)); }
  return P;
}
export function pointInPoly(x: number, y: number, poly: number[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], yi = poly[i + 1], xj = poly[j], yj = poly[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Bekletince şekil düzeltme (Android: çizgi/daire/dikdörtgen/üçgen). Tanınırsa yeni nokta listesi, yoksa null. */
export function recognizeShape(pts: number[]): number[] | null {
  const P: [number, number][] = []; for (let i = 0; i < pts.length; i += 3) P.push([pts[i], pts[i + 1]]);
  if (P.length < 4) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const diag = Math.hypot(x1 - x0, y1 - y0); if (diag < 15) return null;
  const rdp = (a: [number, number][], eps: number): [number, number][] => {
    if (a.length < 3) return a;
    const [ax, ay] = a[0], [bx, by] = a[a.length - 1]; let best = 0, at = 0;
    for (let i = 1; i < a.length - 1; i++) { const d = segDist(a[i][0], a[i][1], ax, ay, bx, by); if (d > best) { best = d; at = i; } }
    return best > eps ? [...rdp(a.slice(0, at + 1), eps).slice(0, -1), ...rdp(a.slice(at), eps)] : [a[0], a[a.length - 1]];
  };
  const poly = (v: [number, number][]) => { const out: number[] = []; for (let i = 0; i < v.length; i++) { const [x, y] = v[i]; if (i) { const [px, py] = v[i - 1]; const k = Math.ceil(Math.hypot(x - px, y - py) / 3); for (let j = 1; j < k; j++) out.push(px + ((x - px) * j) / k, py + ((y - py) * j) / k, 0.5); } out.push(x, y, 0.5); } return out; };
  const start = P[0], end = P[P.length - 1];
  const closed = Math.hypot(end[0] - start[0], end[1] - start[1]) < diag * 0.22;
  if (!closed) return rdp(P, diag * 0.05).length === 2 ? shapePoints("line", start[0], start[1], end[0], end[1]) : null;
  const v = rdp([...P, start], diag * 0.08); const n = v.length - 1;
  if (n === 3) return poly([...v.slice(0, 3), v[0]]);
  if (n === 4) {
    const axis = v.slice(0, 4).every(([x, y]) => (Math.abs(x - x0) < diag * 0.12 || Math.abs(x - x1) < diag * 0.12) && (Math.abs(y - y0) < diag * 0.12 || Math.abs(y - y1) < diag * 0.12));
    return axis ? shapePoints("rect", x0, y0, x1, y1) : poly([...v.slice(0, 4), v[0]]);
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 || 1, ry = (y1 - y0) / 2 || 1;
  const err = P.reduce((a, [x, y]) => a + Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1), 0) / P.length;
  return err < 0.18 ? shapePoints("ellipse", x0, y0, x1, y1) : null;
}
const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};
const textW = (t: TextBox) => t.s * Math.max(1, ...t.text.split("\n").map((l) => l.length)) * (t.stamp ? 1 : 0.55);
const textH = (t: TextBox) => t.s * 1.3 * t.text.split("\n").length;

/** side: yan yana belge bölmesinde salt okunur açılış (Android SideDocPane). */
export async function viewerView(id: string, side = false): Promise<View> {
  const doc = docs().find((d) => d.id === id && !d.deleted);
  if (!doc) return { html: `${header("Belge bulunamadı", "", "#/kutuphane")}` };
  if (!side) touchDoc(id);
  const LP = side ? "sideLastPage" : "lastPage";
  const ink = ((await files.get<Ink>("ink:" + id)) ?? {}) as Ink;
  ink.pages ??= {}; ink.texts ??= {}; ink.images ??= {}; ink.bookmarks ??= [];
  if (!ink.layers?.length) ink.layers = [{ name: "Katman 1", hidden: false }];
  ink.active = Math.min(ink.active ?? 0, ink.layers.length - 1);
  let pdf: any = null;
  let sizes: PageSize[] = [];
  if (doc.type === "pdf") {
    const blob = await files.get<Blob>("pdf:" + id);
    if (!blob) return { html: `${header(doc.title, "", "#/kutuphane")}<p class="body">PDF dosyası bu cihazda yok.</p>` };
    try {
      // legacy yapı: eski/az güncel tarayıcılarda (Brave, Samsung Internet, eski Chrome) eksik JS özelliklerini tamamlar
      const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerPort ??= new Worker(new URL("./pdf-worker.ts", import.meta.url), { type: "module" });
      pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      for (let i = 1; i <= pdf.numPages; i++) {
        let w = 0, h = 0;
        try { const vp = (await pdf.getPage(i)).getViewport({ scale: 1 }); w = vp.width; h = vp.height; } catch { /* aşağıda A4 */ }
        sizes.push(w > 0 && h > 0 && isFinite(w) && isFinite(h) ? { w, h } : { ...A4 });
      }
    } catch (e) {
      return { html: `${header(doc.title, "", "#/kutuphane")}<p class="body pdferr">Bu PDF açılamadı: ${String((e as Error)?.message ?? e).replace(/[<>&]/g, "")}. Sayfayı yenileyip tekrar dene; olmazsa tarayıcını güncelle.</p>` };
    }
  } else {
    const s = doc.landscape ? { w: A4.h, h: A4.w } : A4;
    sizes = doc.canvas ? [{ w: CANVAS, h: CANVAS }] : Array.from({ length: doc.pages ?? 1 }, () => ({ ...s }));
  }
  const prefs = store.get("pen", { tool: "pen" as Tool, color: COLORS[0], hl: HL_COLORS[0], tape: TAPE_COLORS[0], width: 1.6, finger: false, shape: "rect" as ShapeKind, stamp: STAMPS[0], night: false, spread: false, penType: "fountain" as PenType, snap: true, penRing: true, smartHl: true, recent: [] as string[], favs: [] as Fav[], mem: {} as Record<string, { color: string; width: number }>, textBold: false, textBg: "", smooth: false, reading: false, stylusBtn: true });
  prefs.favs ??= []; prefs.mem ??= {};
  prefs.tape ??= TAPE_COLORS[0]; prefs.recent ??= []; prefs.penRing ??= true; prefs.penType ??= "fountain"; prefs.spread ??= false; prefs.shape ??= "rect"; prefs.stamp ??= STAMPS[0];
  if (!TOOLS.some(([t]) => t === prefs.tool)) prefs.tool = "pen";
  const startPage = Math.min(sizes.length - 1, store.get<Record<string, number>>(LP, {})[id] ?? 0);
  return {
    full: true,
    html: `<div class="vbar">
      <a class="iconbtn" href="#/kutuphane" aria-label="Geri">${icon("back")}</a>
      <div class="vtitle">${esc(doc.title)}<span id="pg"></span></div><span class="recdot" id="recdot" hidden>● Kayıt</span>
      <div class="tools">
        ${TOOLS.map(([t, label, ic]) => `<button class="tool" data-tool="${t}" aria-label="${label}" title="${label}">${icon(ic)}</button>`).join("")}
      </div><div class="vact">
        <button class="tool penpan" id="penpan" aria-label="Kalemle kaydır" title="Kalemle kaydır (açıkken kalem sayfayı hareket ettirir)">${icon("hand")}</button>
        <button class="tool" id="undo" aria-label="Geri al">${icon("undo")}</button><button class="tool" id="redo" aria-label="İleri al">${icon("redo")}</button>
        <button class="tool" id="menu" aria-label="Menü">${icon("more")}</button>
      </div></div>
    <div class="vsub" id="sub"></div>
    <div class="pages ${prefs.night ? "night" : ""} ${doc.canvas ? "canvas" : ""}" id="pages" style="--paper:${doc.paper ?? "#fff"}">${sizes.map((_, i) => `<div class="page" data-p="${i}"><canvas class="bg"></canvas><canvas class="ink"></canvas></div>`).join("")}</div>
    ${doc.type === "notebook" && !doc.canvas ? `<div class="center"><button class="btn ghost" id="addpage">${icon("plus")}Sayfa ekle</button></div>` : ""}
    <input type="file" id="imgfile" accept="image/*" hidden>
    ${sizes.length > 2 && !side ? `<input type="range" class="pslide" id="pslide" min="1" max="${sizes.length}" value="${startPage + 1}" aria-label="Sayfa kaydırıcı">` : ""}
    <div class="zoom"><button id="zout" aria-label="Uzaklaş">−</button><span id="zv">100%</span><button id="zin" aria-label="Yakınlaş">+</button></div>`,
    mount(root) {
      const pagesEl = root.querySelector<HTMLElement>("#pages")!;
      const pageEls = () => [...pagesEl.querySelectorAll<HTMLElement>(".page")];
      let zoom = 1;
      let tool: Tool = side ? "hand" : prefs.tool;
      let tmpTool: Tool | null = null;
      if (side) document.documentElement.classList.add("sideview");
      let sel: Sel | null = null;
      const undo: { p: number; before: string }[] = [], redo: { p: number; before: string }[] = [];
      const snap = (p: number) => JSON.stringify({ s: ink.pages[p] ?? [], t: ink.texts[p] ?? [], i: ink.images[p] ?? [] });
      const restore = (p: number, s: string) => { const o = JSON.parse(s); ink.pages[p] = o.s; ink.texts[p] = o.t; ink.images[p] = o.i ?? []; };
      let saveT: ReturnType<typeof setTimeout>;
      // not geçmişi (Android InkStore history): sayfa başına en çok 15 sürüm, 3 dk arayla
      const dirty = new Set<number>();
      type Hist = Record<number, { at: number; s: string }[]>;
      const loadHist = async () => (await files.get<Hist>("hist:" + id)) ?? {};
      const saveNow = async () => {
        if (side) return;
        await files.set("ink:" + id, ink);
        if (!dirty.size) return;
        const h = await loadHist();
        for (const p of dirty) { const list = (h[p] ??= []); const last = list[list.length - 1]; const snapNow = snap(p); if (!last || (Date.now() - last.at > 180_000 && last.s !== snapNow)) list.push({ at: Date.now(), s: snapNow }); else if (Date.now() - last.at <= 180_000) last.s = snapNow; h[p] = list.slice(-15); }
        dirty.clear(); await files.set("hist:" + id, h);
      };
      const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { saveNow(); markActive(); }, 400); };
      const record = (p: number) => { dirty.add(p); undo.push({ p, before: snap(p) }); if (undo.length > 100) undo.shift(); redo.length = 0; };
      const savePrefs = () => store.set("pen", prefs);
      const visible = (st: Stroke) => !ink.layers[st.l ?? 0]?.hidden;
      const onActive = (st: Stroke) => (st.l ?? 0) === ink.active;

      // ---------- yerleşim ----------
      const spreadOn = () => prefs.spread && pagesEl.clientWidth >= 900 && sizes.length > 1;
      const isCanvas = !!doc.canvas;
      // sonsuz tuval (Android PaperSize.CANVAS): A4 ölçeğinde yerleşir, en küçük yakınlık tamamını gösterir
      const baseScale = () => isCanvas ? Math.min(pagesEl.clientWidth - 16, 1100) / A4.w : (spreadOn() ? (pagesEl.clientWidth - 36) / 2 : Math.min(pagesEl.clientWidth - 16, 1100)) / Math.max(...sizes.map((s) => s.w));
      const scale = () => baseScale() * zoom;
      const minZ = () => isCanvas ? Math.min(0.5, (pagesEl.clientWidth - 16) / (CANVAS * baseScale())) : 0.5;
      /** Tuvalde sadece görünen bölge (+ pay) çizilir: tarayıcıların tuval boyu sınırı yüzünden. */
      const reg = new Map<number, { ox: number; oy: number; k: number; key: string }>();
      function fitRegion(i: number, force = false): boolean {
        const el = pageEls()[i]; if (!el) return false;
        const r = el.getBoundingClientRect(), s = scale(), dpr = Math.min(devicePixelRatio || 1, 2), Q = 160;
        const x0 = Math.max(0, Math.floor((-r.left - Q) / Q) * Q), y0 = Math.max(0, Math.floor((-r.top - Q) / Q) * Q);
        const x1 = Math.min(r.width, Math.ceil((innerWidth - r.left + Q) / Q) * Q), y1 = Math.min(r.height, Math.ceil((innerHeight - r.top + Q) / Q) * Q);
        const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), key = [x0, y0, w, h, s].join();
        if (!force && reg.get(i)?.key === key) return false;
        el.querySelectorAll<HTMLCanvasElement>("canvas").forEach((c) => { Object.assign(c.style, { left: x0 + "px", top: y0 + "px", width: w + "px", height: h + "px" }); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); });
        reg.set(i, { ox: x0 / s, oy: y0 / s, k: s * dpr, key });
        return true;
      }
      const rendered = new Map<number, number>(); // sayfa → çizildiği ölçek
      function layout() {
        pagesEl.classList.toggle("spread", spreadOn());
        const s = scale();
        pageEls().forEach((el, i) => {
          const { w, h } = sizes[i];
          el.style.width = w * s + "px"; el.style.height = h * s + "px";
          if (isCanvas) { fitRegion(i, true); drawInk(i); return; }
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
        if (isCanvas) {
          const g = reg.get(i); const c = el.querySelector<HTMLCanvasElement>(".bg")!; if (!g) return;
          const ctx = c.getContext("2d")!; ctx.setTransform(1, 0, 0, 1, -g.ox * g.k, -g.oy * g.k);
          drawTemplate(ctx, doc!.template ?? "dotted", sizes[i], g.k, doc!.paper, [g.ox, g.oy, g.ox + c.width / g.k, g.oy + c.height / g.k]);
          ctx.setTransform(1, 0, 0, 1, 0, 0); return;
        }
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
          showLinks(i);
        } else {
          c.width = W; c.height = H;
          drawTemplate(c.getContext("2d")!, doc!.template ?? "lined", sizes[i], s * dpr, doc!.paper);
        }
      }
      let io: IntersectionObserver | null = null;
      function renderVisible() {
        io?.disconnect();
        io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && renderBg(Number((e.target as HTMLElement).dataset.p))), { rootMargin: "600px 0px" });
        pageEls().forEach((el) => io!.observe(el));
      }
      const pg = root.querySelector<HTMLElement>("#pg")!;
      const currentPage = () => { const mid = innerHeight / 2; const i = pageEls().findIndex((el) => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; }); return Math.max(0, i); };
      let lastSaved = -1;
      const onScroll = () => {
        const i = currentPage();
        pg.textContent = ` · ${i + 1}/${sizes.length}${ink.bookmarks.includes(i) ? " ★" : ""}`;
        if (i !== lastSaved) { lastSaved = i; const lp = store.get<Record<string, number>>(LP, {}); lp[id] = i; store.set(LP, lp); }
      };
      addEventListener("scroll", onScroll, { passive: true });
      let canvasRaf = 0;
      const onCanvasScroll = () => {
        if (!isCanvas || canvasRaf) return;
        canvasRaf = requestAnimationFrame(() => {
          canvasRaf = 0; if (!root.isConnected) return;
          if (fitRegion(0)) { renderBg(0); drawInk(0); }
          const v = store.get<Record<string, { z: number; x: number; y: number }>>("canvasView", {}); v[id] = { z: zoom, x: pagesEl.scrollLeft, y: scrollY }; store.set("canvasView", v);
        });
      };
      if (isCanvas) { addEventListener("scroll", onCanvasScroll, { passive: true }); pagesEl.addEventListener("scroll", onCanvasScroll, { passive: true }); }
      const goPage = (i: number) => { pageEls()[Math.max(0, Math.min(sizes.length - 1, i))]?.scrollIntoView({ block: "start" }); scrollBy(0, -110); onScroll(); };

      // ---------- çizim ----------
      const imgCache = new Map<string, HTMLImageElement>();
      function drawStroke(ctx: CanvasRenderingContext2D, st: Stroke, k: number) {
        const p = st.pts; if (p.length < 3) return;
        ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = st.c;
        if (st.t === "tape") {
          const n = p.length;
          ctx.lineCap = "butt"; ctx.lineWidth = st.w * k;
          ctx.globalAlpha = st.open ? 0.25 : 1;
          ctx.beginPath(); ctx.moveTo(p[0] * k, p[1] * k); ctx.lineTo(p[n - 3] * k, p[n - 2] * k); ctx.stroke();
          ctx.globalAlpha = 1; return;
        }
        if (st.t === "hl") {
          ctx.globalAlpha = 0.35; ctx.lineWidth = st.w * k; if (st.sq) ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(p[0] * k, p[1] * k);
          for (let i = 3; i < p.length; i += 3) ctx.lineTo(p[i] * k, p[i + 1] * k);
          ctx.stroke(); ctx.globalAlpha = 1; return;
        }
        if (st.k === "pencil") ctx.globalAlpha = 0.72;
        if (p.length === 3) { ctx.fillStyle = st.c; ctx.beginPath(); ctx.arc(p[0] * k, p[1] * k, (st.w * k * (0.55 + 0.9 * p[2])) / 2, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return; }
        let flat = true; for (let i = 5; i < p.length; i += 3) if (p[i] !== p[2]) { flat = false; break; }
        if (flat) { // sabit basınç (tükenmez, şekil): tek parça yol, boncuklanmaz
          ctx.lineWidth = Math.max(0.6, st.w * k * (0.55 + 0.9 * p[2])); ctx.beginPath(); ctx.moveTo(p[0] * k, p[1] * k);
          for (let i = 3; i < p.length - 3; i += 3) ctx.quadraticCurveTo(p[i] * k, p[i + 1] * k, ((p[i] + p[i + 3]) / 2) * k, ((p[i + 1] + p[i + 4]) / 2) * k);
          ctx.lineTo(p[p.length - 3] * k, p[p.length - 2] * k); ctx.stroke(); ctx.globalAlpha = 1; return;
        }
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
        ctx.globalAlpha = 1;
      }
      let lassoPoly: { page: number; pts: number[] } | null = null;
      let laser: { page: number; pts: { x: number; y: number; t: number }[] } | null = null;
      function drawInk(i: number, live?: Stroke) {
        const c = pageEls()[i]?.querySelector<HTMLCanvasElement>(".ink"); if (!c) return;
        const ctx = c.getContext("2d")!; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
        const g = isCanvas ? reg.get(i) : undefined;
        const k = g ? g.k : c.width / sizes[i].w;
        if (g) ctx.setTransform(1, 0, 0, 1, -g.ox * k, -g.oy * k);
        for (const im of ink.images[i] ?? []) {
          let el = imgCache.get(im.src);
          if (!el) { el = new Image(); el.onload = () => drawInk(i); el.src = im.src; imgCache.set(im.src, el); }
          if (el.complete && el.naturalWidth) { ctx.save(); rotAround(ctx, im.r, (im.x + im.w / 2) * k, (im.y + im.h / 2) * k); ctx.drawImage(el, im.x * k, im.y * k, im.w * k, im.h * k); ctx.restore(); }
        }
        const all = [...(ink.pages[i] ?? []).filter(visible), ...(live ? [live] : [])];
        for (const t of ["hl", "pen", "tape"] as const) for (const st of all.filter((s) => s.t === t)) drawStroke(ctx, st, k);
        for (const tb of ink.texts[i] ?? []) {
          ctx.save(); rotAround(ctx, tb.r, (tb.x + textW(tb) / 2) * k, (tb.y + textH(tb) / 2) * k);
          if (tb.bg) { ctx.fillStyle = tb.bg; ctx.fillRect((tb.x - 4) * k, (tb.y - 3) * k, (textW(tb) + 8) * k, (textH(tb) + 2) * k); }
          ctx.fillStyle = tb.c; ctx.font = `${tb.stamp || tb.b ? "700 " : ""}${tb.s * k}px system-ui, sans-serif`; ctx.textBaseline = "top";
          tb.text.split("\n").forEach((l, j) => ctx.fillText(l, tb.x * k, (tb.y + j * tb.s * 1.25) * k));
          ctx.restore();
        }
        if (lassoPoly?.page === i && lassoPoly.pts.length > 2) {
          ctx.setLineDash([6, 5]); ctx.strokeStyle = "#3346D3"; ctx.lineWidth = 1.5; ctx.beginPath();
          ctx.moveTo(lassoPoly.pts[0] * k, lassoPoly.pts[1] * k); for (let j = 2; j < lassoPoly.pts.length; j += 2) ctx.lineTo(lassoPoly.pts[j] * k, lassoPoly.pts[j + 1] * k);
          ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
        }
        if (sel?.page === i) {
          const b = selBox();
          if (b) {
            ctx.setLineDash([6, 5]); ctx.strokeStyle = "#3346D3"; ctx.lineWidth = 1.5; ctx.strokeRect(b.x * k, b.y * k, b.w * k, b.h * k); ctx.setLineDash([]);
            ctx.fillStyle = "#3346D3"; ctx.beginPath(); ctx.arc((b.x + b.w) * k, (b.y + b.h) * k, 7, 0, 7); ctx.fill();
            // döndürme tutamacı (Android lasso üst tutamaç)
            ctx.strokeStyle = "#3346D3"; ctx.beginPath(); ctx.moveTo((b.x + b.w / 2) * k, b.y * k); ctx.lineTo((b.x + b.w / 2) * k, b.y * k - 22); ctx.stroke();
            ctx.beginPath(); ctx.arc((b.x + b.w / 2) * k, b.y * k - 26, 7, 0, 7); ctx.fill();
          }
        }
        if (laser?.page === i) {
          const now = performance.now(); const pts = laser.pts.filter((p) => now - p.t < 900);
          ctx.lineCap = "round"; ctx.lineJoin = "round";
          for (let j = 1; j < pts.length; j++) {
            const a = 1 - (now - pts[j].t) / 900;
            ctx.strokeStyle = `rgba(239,68,68,${a})`; ctx.shadowColor = "rgba(239,68,68,.9)"; ctx.shadowBlur = 10; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(pts[j - 1].x * k, pts[j - 1].y * k); ctx.lineTo(pts[j].x * k, pts[j].y * k); ctx.stroke();
          }
          ctx.shadowBlur = 0;
        }
      }
      let laserRaf = 0;
      const laserLoop = () => {
        if (!laser || !root.isConnected) { laserRaf = 0; return; }
        drawInk(laser.page);
        if (laser.pts.every((p) => performance.now() - p.t > 900) && !laserDown) { const pgn = laser.page; laser = null; drawInk(pgn); laserRaf = 0; return; }
        laserRaf = requestAnimationFrame(laserLoop);
      };
      let laserDown = false;

      // ---------- seçim (lasso) ----------
      /** Seçimi merkezi etrafında döndürür (derece, saat yönü): çizgilerin noktaları, yazı ve resimlerin merkezi + açısı. */
      function rotateSel(deg: number, cx: number, cy: number) {
        if (!sel) return;
        const a = (deg * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
        const rot = (x: number, y: number): [number, number] => [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co];
        for (const st of sel.strokes) for (let j = 0; j < st.pts.length; j += 3) { const [x, y] = rot(st.pts[j], st.pts[j + 1]); st.pts[j] = x; st.pts[j + 1] = y; }
        for (const t of sel.texts) { const w = textW(t), h = textH(t); const [x, y] = rot(t.x + w / 2, t.y + h / 2); t.x = x - w / 2; t.y = y - h / 2; t.r = (((t.r ?? 0) + deg) % 360 + 360) % 360; }
        for (const im of sel.images) { const [x, y] = rot(im.x + im.w / 2, im.y + im.h / 2); im.x = x - im.w / 2; im.y = y - im.h / 2; im.r = (((im.r ?? 0) + deg) % 360 + 360) % 360; }
      }
      function selBox() {
        if (!sel) return null;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const grow = (x: number, y: number, pad = 0) => { x0 = Math.min(x0, x - pad); y0 = Math.min(y0, y - pad); x1 = Math.max(x1, x + pad); y1 = Math.max(y1, y + pad); };
        for (const st of sel.strokes) for (let j = 0; j < st.pts.length; j += 3) grow(st.pts[j], st.pts[j + 1], st.w / 2);
        for (const t of sel.texts) { grow(t.x, t.y); grow(t.x + textW(t), t.y + textH(t)); }
        for (const im of sel.images) { grow(im.x, im.y); grow(im.x + im.w, im.y + im.h); }
        return isFinite(x0) ? { x: x0 - 4, y: y0 - 4, w: x1 - x0 + 8, h: y1 - y0 + 8 } : null;
      }
      function selectIn(page: number, poly: number[]) {
        const strokes = (ink.pages[page] ?? []).filter((st) => visible(st) && onActive(st) && (() => { let n = 0, inn = 0; for (let j = 0; j < st.pts.length; j += 3) { n++; if (pointInPoly(st.pts[j], st.pts[j + 1], poly)) inn++; } return inn / n > 0.5; })());
        const texts = (ink.texts[page] ?? []).filter((t) => pointInPoly(t.x + textW(t) / 2, t.y + textH(t) / 2, poly));
        const images = (ink.images[page] ?? []).filter((im) => pointInPoly(im.x + im.w / 2, im.y + im.h / 2, poly));
        sel = strokes.length + texts.length + images.length ? { page, strokes, texts, images } : null;
        paintTools();
      }
      function transformSel(fn: (x: number, y: number) => [number, number], sw = 1) {
        if (!sel) return;
        for (const st of sel.strokes) { for (let j = 0; j < st.pts.length; j += 3) { const [x, y] = fn(st.pts[j], st.pts[j + 1]); st.pts[j] = x; st.pts[j + 1] = y; } st.w *= sw; }
        for (const t of sel.texts) { const [x, y] = fn(t.x, t.y); t.x = x; t.y = y; t.s *= sw; }
        for (const im of sel.images) { const [x, y] = fn(im.x, im.y); im.x = x; im.y = y; im.w *= sw; im.h *= sw; }
      }
      function selAction(a: string) {
        if (!sel) return;
        const p = sel.page; record(p);
        if (a === "del") {
          ink.pages[p] = (ink.pages[p] ?? []).filter((s) => !sel!.strokes.includes(s));
          ink.texts[p] = (ink.texts[p] ?? []).filter((t) => !sel!.texts.includes(t));
          ink.images[p] = (ink.images[p] ?? []).filter((im) => !sel!.images.includes(im));
          sel = null;
        } else if (a === "dup") {
          const c = JSON.parse(JSON.stringify({ s: sel.strokes, t: sel.texts, i: sel.images }));
          sel = { page: p, strokes: c.s, texts: c.t, images: c.i };
          transformSel((x, y) => [x + 16, y + 16]);
          (ink.pages[p] ??= []).push(...sel.strokes); (ink.texts[p] ??= []).push(...sel.texts); (ink.images[p] ??= []).push(...sel.images);
        } else if (a === "rot") { const b = selBox()!; rotateSel(90, b.x + b.w / 2, b.y + b.h / 2); }
        else if (a === "ask") {
          // seçilen bölgedeki PDF metni (Android PdfText.region) asistana bağlam olarak gider
          const b = selBox()!; undo.pop();
          textBoxes(p).then(async (boxes) => {
            const pg = await pdf.getPage(p + 1); const vp = pg.getViewport({ scale: 1 });
            const items = (await pg.getTextContent()).items.filter((it: any) => { if (!it.str?.trim()) return false; const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]); return x + it.width >= b.x && x <= b.x + b.w && y >= b.y && y - (it.height || 10) <= b.y + b.h; });
            const text = items.map((it: any) => it.str).join(" ").replace(/\s+/g, " ").trim();
            if (!text || !boxes.length) { toast("Seçili bölgede PDF metni yok"); return; }
            location.hash = "#/asistan?q=" + encodeURIComponent(`Bu bölümü açıkla (${doc!.title}, s. ${p + 1}):\n\n${text.slice(0, 6000)}`);
          });
          return;
        } else if (a === "color") { for (const st of sel.strokes) if (st.t === "pen") st.c = prefs.color; for (const t of sel.texts) t.c = prefs.color; }
        else if (a === "card") {
          const text = sel.texts.map((t) => t.text).join(" ").trim();
          store.set("cardSource", text || `${doc!.title}, s. ${p + 1}`);
          location.hash = "#/kartlar"; return;
        } else if (a === "done") { undo.pop(); sel = null; }
        drawInk(p); save(); paintTools();
      }

      // ---------- cetvel / açıölçer (Android GuideOverlay): ekrana sabit; parmakla/tutamaçla taşı, döndür; kalem kenara oturur ----------
      type GuideKind = "ruler" | "protractor";
      const guide = { kind: null as GuideKind | null, cx: innerWidth / 2, cy: innerHeight / 2, a: 0 };
      const RL = Math.min(560, innerWidth - 40), RT = 76, RR = Math.min(170, innerWidth / 2 - 20), SNAP = 22;
      const glx = (x: number, y: number) => (x - guide.cx) * Math.cos(guide.a) + (y - guide.cy) * Math.sin(guide.a);
      const gly = (x: number, y: number) => -(x - guide.cx) * Math.sin(guide.a) + (y - guide.cy) * Math.cos(guide.a);
      const gwx = (a: number, b: number) => guide.cx + a * Math.cos(guide.a) - b * Math.sin(guide.a);
      const gwy = (a: number, b: number) => guide.cy + a * Math.sin(guide.a) + b * Math.cos(guide.a);
      const guideEl = document.createElement("div"); guideEl.className = "guide"; guideEl.hidden = true; root.appendChild(guideEl);
      function guideHit(x: number, y: number) {
        if (!guide.kind) return false; const a = glx(x, y), b = gly(x, y);
        return guide.kind === "ruler" ? Math.abs(a) <= RL / 2 && Math.abs(b) <= RT / 2 : Math.hypot(a, b) <= RR && b <= 6;
      }
      function paintGuide() {
        if (!guide.kind) { guideEl.hidden = true; return; }
        guideEl.hidden = false;
        guideEl.style.transform = `translate(${guide.cx}px, ${guide.cy}px) rotate(${guide.a}rad)`;
        const deg = Math.round((((-guide.a * 180) / Math.PI) % 180 + 180) % 180);
        let svg = "";
        if (guide.kind === "ruler") {
          let t = ""; for (let x = -RL / 2 + 10, i = 1; x < RL / 2; x += 10, i++) { const L = i % 10 === 0 ? 18 : i % 5 === 0 ? 12 : 7; t += `<line x1="${x}" y1="${-RT / 2}" x2="${x}" y2="${-RT / 2 + L}"/><line x1="${x}" y1="${RT / 2}" x2="${x}" y2="${RT / 2 - L}"/>`; }
          svg = `<svg width="${RL}" height="${RT}" viewBox="${-RL / 2} ${-RT / 2} ${RL} ${RT}" style="left:${-RL / 2}px;top:${-RT / 2}px"><rect x="${-RL / 2}" y="${-RT / 2}" width="${RL}" height="${RT}" rx="6" class="gb"/><g class="gt">${t}</g><text x="0" y="5" class="ga">${deg}°</text></svg>`;
        } else {
          let t = ""; for (let d = 0; d <= 180; d += 5) { const r = (d * Math.PI) / 180, L = d % 30 === 0 ? 16 : d % 10 === 0 ? 10 : 6; t += `<line x1="${-RR * Math.cos(r)}" y1="${-RR * Math.sin(r)}" x2="${-(RR - L) * Math.cos(r)}" y2="${-(RR - L) * Math.sin(r)}"/>`; if (d % 30 === 0) t += `<text x="${-(RR - 28) * Math.cos(r)}" y="${-(RR - 28) * Math.sin(r) + 4}" class="gl">${d}</text>`; }
          svg = `<svg width="${RR * 2}" height="${RR + 8}" viewBox="${-RR} ${-RR} ${RR * 2} ${RR + 8}" style="left:${-RR}px;top:${-RR}px"><path d="M ${-RR} 0 A ${RR} ${RR} 0 0 1 ${RR} 0 Z" class="gb"/><g class="gt">${t}</g><circle r="3" class="gdot"/><text x="0" y="-${RR / 2}" class="ga" id="gang">${deg}°</text></svg>`;
        }
        const end = guide.kind === "ruler" ? RL / 2 - 22 : RR - 16;
        guideEl.innerHTML = svg + `<button class="gh gmove" style="left:-18px;top:${guide.kind === "ruler" ? -18 : -RR / 2 + 6}px" aria-label="Taşı">${icon("hand")}</button>
          <button class="gh grot" style="left:${end - 16}px;top:${guide.kind === "ruler" ? -16 : -30}px" aria-label="Döndür">${icon("refresh")}</button>
          <button class="gh gx" style="left:${-end - 16}px;top:${guide.kind === "ruler" ? -16 : -30}px" aria-label="Kapat">${icon("close")}</button>`;
        const grip = (sel: string, fn: (x: number, y: number) => void) => {
          const b = guideEl.querySelector<HTMLElement>(sel)!;
          b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* */ } const mv = (ev: PointerEvent) => fn(ev.clientX, ev.clientY); const up = () => { b.removeEventListener("pointermove", mv); b.removeEventListener("pointerup", up); paintGuide(); }; b.addEventListener("pointermove", mv); b.addEventListener("pointerup", up); });
        };
        let off: [number, number] | null = null;
        grip(".gmove", (x, y) => { off ??= [guide.cx - x, guide.cy - y]; guide.cx = x + off[0]; guide.cy = y + off[1]; guideEl.style.transform = `translate(${guide.cx}px, ${guide.cy}px) rotate(${guide.a}rad)`; });
        grip(".grot", (x, y) => { let a = Math.atan2(y - guide.cy, x - guide.cx) - Math.atan2(guide.kind === "ruler" ? 0 : -14, end); const st = Math.PI / 12; if (Math.abs(a - Math.round(a / st) * st) < 0.05) a = Math.round(a / st) * st; guide.a = a; guideEl.style.transform = `translate(${guide.cx}px, ${guide.cy}px) rotate(${guide.a}rad)`; const t = guideEl.querySelector(".ga"); if (t) t.textContent = `${Math.round((((-a * 180) / Math.PI) % 180 + 180) % 180)}°`; });
        guideEl.querySelector(".gx")!.addEventListener("click", () => { guide.kind = null; paintGuide(); });
      }
      /** Kalem cetvel kenarına (ya da açıölçerin yayına/tabanına) yakın başladıysa noktaları o kenara izdüşüren işlev. */
      function guideSnap(x: number, y: number): ((x: number, y: number) => [number, number]) | null {
        if (!guide.kind) return null;
        const a = glx(x, y), b = gly(x, y);
        if (guide.kind === "ruler") {
          for (const side of [-RT / 2, RT / 2]) if (Math.abs(b - side) < SNAP && Math.abs(a) <= RL / 2 + SNAP)
            return (px, py) => { const aa = Math.max(-RL / 2, Math.min(RL / 2, glx(px, py))); return [gwx(aa, side), gwy(aa, side)]; };
          return null;
        }
        if (Math.abs(b) < SNAP && Math.abs(a) <= RR) return (px, py) => { const aa = Math.max(-RR, Math.min(RR, glx(px, py))); return [gwx(aa, 0), gwy(aa, 0)]; };
        if (Math.abs(Math.hypot(a, b) - RR) < SNAP && b <= SNAP) return (px, py) => {
          const t = Math.max(-Math.PI, Math.min(0, Math.atan2(gly(px, py), glx(px, py))));
          const g = guideEl.querySelector("#gang"); if (g) g.textContent = `${Math.round(180 + (t * 180) / Math.PI)}°`;
          return [gwx(RR * Math.cos(t), RR * Math.sin(t)), gwy(RR * Math.cos(t), RR * Math.sin(t))];
        };
        return null;
      }
      const guideTouch = new Map<number, { x: number; y: number }>();
      function guideTouchMove(e: PointerEvent) {
        const prev = guideTouch.get(e.pointerId)!; const now = { x: e.clientX, y: e.clientY };
        if (guideTouch.size === 1) { guide.cx += now.x - prev.x; guide.cy += now.y - prev.y; }
        else { const other = [...guideTouch.entries()].find(([k]) => k !== e.pointerId)![1]; guide.a += Math.atan2(now.y - other.y, now.x - other.x) - Math.atan2(prev.y - other.y, prev.x - other.x); }
        guideTouch.set(e.pointerId, now); paintGuide();
      }

      // ---------- hızlı kalem halkası: kalemle kıpırdatmadan basılı tut (Android PenRing) ----------
      let ringT: ReturnType<typeof setTimeout> | undefined; let ringStart: [number, number] | null = null;
      function closeRing() { document.querySelector(".penring")?.remove(); }
      function showRing(x: number, y: number) {
        closeRing();
        const items: [string, string][] = [["t:pen", "pen"], ["t:hl", "highlighter"], ["t:eraser", "eraser"], ...(prefs.recent.length ? prefs.recent : COLORS.slice(0, 4)).slice(0, 5).map((c) => ["c:" + c, c] as [string, string])];
        const R = 62;
        const ring = document.createElement("div"); ring.className = "penring";
        ring.style.left = Math.max(R + 24, Math.min(innerWidth - R - 24, x)) + "px"; ring.style.top = Math.max(R + 24, Math.min(innerHeight - R - 24, y)) + "px";
        ring.innerHTML = items.map(([k, v], i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / items.length; return `<button data-r="${k}" style="left:${R * Math.cos(a) - 21}px;top:${R * Math.sin(a) - 21}px${k.startsWith("c:") ? `;background:${v}` : ""}" class="${k.startsWith("c:") ? "rc" : ""} ${k === "t:" + tool || k === "c:" + prefs.color ? "on" : ""}">${k.startsWith("t:") ? icon(v) : ""}</button>`; }).join("");
        document.body.appendChild(ring);
        ring.addEventListener("click", (e) => {
          const k = (e.target as HTMLElement).closest<HTMLElement>("[data-r]")?.dataset.r; if (!k) return;
          if (k.startsWith("t:")) { tool = k.slice(2) as Tool; prefs.tool = tool; savePrefs(); } else { setColor(k.slice(2)); if (tool !== "pen" && tool !== "text") { tool = "pen"; prefs.tool = tool; savePrefs(); } }
          paintTools(); closeRing();
        });
        setTimeout(() => document.addEventListener("pointerdown", function out(ev) { if (!(ev.target as HTMLElement).closest(".penring")) { closeRing(); document.removeEventListener("pointerdown", out, true); } }, true), 0);
      }

      // ---------- girdi ----------
      const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; page: number; el: HTMLElement; e: PointerEvent }>();
      let penDown = false; let pinch: { d: number; z: number } | null = null;
      let cur: { page: number; st: Stroke; x0: number; y0: number; x1?: number; y1?: number; snapped?: boolean; edge?: (x: number, y: number) => [number, number]; raw?: number[] } | null = null;
      let holdT: ReturnType<typeof setTimeout> | undefined;
      let drag: { page: number; mode: "move" | "scale" | "rot"; x: number; y: number; box: { x: number; y: number; w: number; h: number }; a?: number } | null = null;
      const toPtXY = (el: HTMLElement, cx: number, cy: number, page: number) => { const r = el.getBoundingClientRect(); const k = r.width / sizes[page].w; return [(cx - r.left) / k, (cy - r.top) / k]; };
      const toPt = (el: HTMLElement, e: PointerEvent, page: number) => toPtXY(el, e.clientX, e.clientY, page);
      const capture = (el: HTMLElement, e: PointerEvent) => { try { el.setPointerCapture(e.pointerId); } catch { /* bazı tarayıcılarda yakalanamaz */ } };
      const draws = (e: PointerEvent) => tool !== "hand" && (e.pointerType === "pen" || e.pointerType === "mouse" || (e.pointerType === "touch" && prefs.finger));
      function erase(page: number, x: number, y: number) {
        const r = 9 / zoom; const list = ink.pages[page] ?? [];
        const keep = list.filter((st) => { if (!onActive(st) || !visible(st)) return true; for (let i = 0; i < st.pts.length; i += 3) if (Math.hypot(st.pts[i] - x, st.pts[i + 1] - y) < r + st.w / 2) return false; if (st.t === "tape") { const n = st.pts.length; if (segDist(x, y, st.pts[0], st.pts[1], st.pts[n - 3], st.pts[n - 2]) < st.w / 2 + r) return false; } return true; });
        const tkeep = (ink.texts[page] ?? []).filter((t) => !(x >= t.x && x <= t.x + textW(t) && y >= t.y && y <= t.y + textH(t)));
        const ikeep = (ink.images[page] ?? []).filter((im) => !(x >= im.x && x <= im.x + im.w && y >= im.y && y <= im.y + im.h));
        if (keep.length !== list.length || tkeep.length !== (ink.texts[page] ?? []).length || ikeep.length !== (ink.images[page] ?? []).length) { ink.pages[page] = keep; ink.texts[page] = tkeep; ink.images[page] = ikeep; drawInk(page); save(); }
      }
      /** Ezber bandına dokununca açar/kapatır (Android: parmakla dokun). */
      function toggleTape(page: number, x: number, y: number): boolean {
        const t = [...(ink.pages[page] ?? [])].reverse().find((st) => st.t === "tape" && visible(st) && segDist(x, y, st.pts[0], st.pts[1], st.pts[st.pts.length - 3], st.pts[st.pts.length - 2]) < st.w / 2 + 3);
        if (!t) return false;
        t.open = !t.open; drawInk(page); save(); return true;
      }
      // ---------- PDF metni ve bağlantıları: akıllı fosforlu, bağlantıya dokun ----------
      type R = { x: number; y: number; w: number; h: number };
      const textCache = new Map<number, Promise<R[]>>();
      const linkCache = new Map<number, Promise<(R & { url?: string; dest?: unknown })[]>>();
      const textBoxes = (i: number): Promise<R[]> => {
        if (!pdf) return Promise.resolve([]);
        let r = textCache.get(i);
        if (!r) {
          r = (async () => {
            const pg = await pdf.getPage(i + 1); const vp = pg.getViewport({ scale: 1 });
            return (await pg.getTextContent()).items.filter((it: any) => it.str?.trim() && it.width > 0).map((it: any) => {
              const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
              const fh = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
              return { x, y: y - fh * 0.82, w: it.width, h: fh * 1.08 };
            });
          })().catch(() => []);
          textCache.set(i, r);
        }
        return r;
      };
      /** Akıllı fosforlu (Android: metin alanları): çizgiyi geçtiği metin satırlarına düz bantlar olarak oturtur; metin yoksa olduğu gibi kalır. */
      async function smartHl(page: number, st: Stroke) {
        const boxes = await textBoxes(page); if (!boxes.length) return;
        const p = st.pts;
        const hit = boxes.filter((b) => { for (let i = 0; i < p.length; i += 3) if (p[i] >= b.x - 2 && p[i] <= b.x + b.w + 2 && p[i + 1] >= b.y - 1 && p[i + 1] <= b.y + b.h + 1) return true; return false; });
        if (!hit.length) return;
        const lines: { y: number; h: number; x0: number; x1: number }[] = [];
        for (const b of hit.sort((a, c) => a.y - c.y)) {
          const l = lines.find((q) => Math.abs(q.y + q.h / 2 - (b.y + b.h / 2)) < Math.min(q.h, b.h) / 2);
          if (l) { const top = Math.min(l.y, b.y), bot = Math.max(l.y + l.h, b.y + b.h); l.y = top; l.h = bot - top; l.x0 = Math.min(l.x0, b.x); l.x1 = Math.max(l.x1, b.x + b.w); }
          else lines.push({ y: b.y, h: b.h, x0: b.x, x1: b.x + b.w });
        }
        const out: Stroke[] = lines.map((l, idx) => {
          const xs: number[] = []; for (let i = 0; i < p.length; i += 3) if (p[i + 1] >= l.y - 1 && p[i + 1] <= l.y + l.h + 1) xs.push(p[i]);
          let a = Math.max(l.x0, Math.min(...xs)), b = Math.min(l.x1, Math.max(...xs));
          if (idx > 0) a = l.x0;
          if (idx < lines.length - 1) b = l.x1;
          const cy = l.y + l.h / 2;
          return { t: "hl" as const, c: st.c, w: l.h, pts: [a, cy, 0.5, b, cy, 0.5], l: st.l, sq: true };
        }).filter((s) => s.pts[3] - s.pts[0] > 1);
        const list = ink.pages[page] ?? []; const at = list.indexOf(st);
        if (!out.length || at < 0) return;
        list.splice(at, 1, ...out); drawInk(page); save();
      }
      const links = (i: number) => {
        if (!pdf) return Promise.resolve([]);
        let r = linkCache.get(i);
        if (!r) {
          r = (async () => {
            const pg = await pdf.getPage(i + 1); const vp = pg.getViewport({ scale: 1 });
            return (await pg.getAnnotations()).filter((a: any) => a.subtype === "Link" && (a.url || a.dest)).map((a: any) => {
              const [x1, y1] = vp.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = vp.convertToViewportPoint(a.rect[2], a.rect[3]);
              return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), url: a.url as string | undefined, dest: a.dest };
            });
          })().catch(() => []);
          linkCache.set(i, r);
        }
        return r;
      };
      function showLinks(i: number) {
        const el = pageEls()[i]; if (!pdf || !el || el.dataset.links) return;
        el.dataset.links = "1";
        setTimeout(() => links(i).then((ls) => ls.forEach((l) => {
          const d = document.createElement("div"); d.className = "plink";
          Object.assign(d.style, { left: (l.x / sizes[i].w) * 100 + "%", top: (l.y / sizes[i].h) * 100 + "%", width: (l.w / sizes[i].w) * 100 + "%", height: (l.h / sizes[i].h) * 100 + "%" });
          d.title = l.url ?? "Sayfa bağlantısı"; el.appendChild(d);
        })), 0); // mount sırasında çağrılırsa önbellek henüz tanımlı değil
      }
      /** PDF bağlantısı (Android 15+ bağlantılar): parmakla ya da kaydırma modunda dokununca açılır. */
      async function followLink(page: number, x: number, y: number) {
        const l = (await links(page)).find((q) => x >= q.x - 2 && x <= q.x + q.w + 2 && y >= q.y - 2 && y <= q.y + q.h + 2);
        if (!l) return false;
        if (l.url) { if (/^(https?:|mailto:)/i.test(l.url)) { window.open(l.url, "_blank", "noopener"); toast("Bağlantı açılıyor"); } return true; }
        try {
          const d = typeof l.dest === "string" ? await pdf.getDestination(l.dest) : l.dest;
          const ref = (d as unknown[])?.[0];
          const idx = typeof ref === "number" ? ref : await pdf.getPageIndex(ref);
          goPage(idx); toast(`Sayfa ${idx + 1}`);
        } catch { /* hedefi bozuk bağlantı */ }
        return true;
      }
      // ---------- sesle eşleşen notlar (Android Stroke.audioFile/audioMs) ----------
      let player: HTMLAudioElement | null = null; let playerKey = "";
      const nearStroke = (s: Stroke, x: number, y: number) => { for (let i = 0; i < s.pts.length; i += 3) if (Math.hypot(s.pts[i] - x, s.pts[i + 1] - y) < 8 + s.w) return true; return false; };
      function playStrokeAudio(page: number, x: number, y: number): boolean {
        const st = [...(ink.pages[page] ?? [])].reverse().find((s) => s.a && visible(s) && nearStroke(s, x, y));
        if (!st?.a) return false;
        const key = st.a;
        if (rec && key === `audio:${id}:${recStart}`) { toast("Kayıt sürüyor; bitince dinleyebilirsin"); return true; }
        (async () => {
          const at = Math.max(0, (st.ms ?? 0) / 1000 - 1);
          if (player && playerKey === key && !player.paused) { player.pause(); toast("Durduruldu"); return; }
          const blob = await files.get<Blob>(key);
          if (!blob) { toast("Bu notun ses kaydı bulunamadı"); return; }
          if (!player || playerKey !== key) { player?.pause(); if (player?.src) URL.revokeObjectURL(player.src); player = new Audio(URL.createObjectURL(blob)); playerKey = key; }
          const p = player;
          const go = () => { p.currentTime = at; p.play().catch(() => toast("Ses çalınamadı")); };
          if (p.readyState >= 1) go(); else p.addEventListener("loadedmetadata", go, { once: true });
          toast(`Kayıt ${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, "0")}'dan çalıyor · tekrar dokun: durdur`);
        })();
        return true;
      }
      pageEls().forEach((el, page) => {
        el.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "touch" && penDown) return; // avuç içi
          if (e.pointerType === "touch" && (guideTouch.size || guideHit(e.clientX, e.clientY))) { guideTouch.set(e.pointerId, { x: e.clientX, y: e.clientY }); capture(el, e); return; }
          if (!draws(e)) {
            pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, page, el, e }); capture(el, e);
            if (e.pointerType === "touch" && pointers.size === 3) { pinch = null; pendingZoom = 0; pagesEl.classList.remove("pinching"); pagesEl.style.removeProperty("--pz"); doUndo(redo, undo); toast("İleri alındı"); } // 3 parmak = ileri al
            return;
          }
          e.preventDefault(); capture(el, e);
          // kalemin yan düğmesi (buttons 2) ya da silgi ucu (32): basılıyken silgi (Android stylusClick)
          if (e.pointerType === "pen" && (e.buttons & 34) && tool !== "eraser" && prefs.stylusBtn !== false) { tmpTool = tool; tool = "eraser"; }
          const [x, y] = toPt(el, e, page);
          if (tool === "text") { addText(page, x, y); return; }
          if (tool === "stamp") { record(page); (ink.texts[page] ??= []).push({ x: x - 12, y: y - 14, s: 26, c: prefs.color, text: prefs.stamp, stamp: true }); drawInk(page); save(); return; }
          if (tool === "laser") { laserDown = true; laser = { page, pts: [{ x, y, t: performance.now() }] }; if (!laserRaf) laserRaf = requestAnimationFrame(laserLoop); return; }
          if (tool === "lasso") {
            const b = sel?.page === page ? selBox() : null;
            if (b && Math.hypot(x - (b.x + b.w), y - (b.y + b.h)) < 14 / zoom) { record(page); drag = { page, mode: "scale", x, y, box: b }; return; }
            if (b) { const kk = scale(); if (Math.hypot(x - (b.x + b.w / 2), y - (b.y - 26 / kk)) < 14 / kk) { record(page); drag = { page, mode: "rot", x, y, box: b, a: Math.atan2(y - (b.y + b.h / 2), x - (b.x + b.w / 2)) }; return; } }
            if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { record(page); drag = { page, mode: "move", x, y, box: b }; return; }
            if (sel) { const sp = sel.page; sel = null; drawInk(sp); }
            lassoPoly = { page, pts: [x, y] }; return;
          }
          if (tool === "tape" && toggleTape(page, x, y)) return;
          if (tool !== "eraser" && ink.layers[ink.active].hidden) { ink.layers[ink.active].hidden = false; save(); sizes.forEach((_, q) => drawInk(q)); toast(`"${ink.layers[ink.active].name}" gizliydi, gösterildi`); }
          record(page);
          if (tool === "eraser") {
            penDown = true; cur = { page, st: { t: "pen", c: "", w: 0, pts: [] }, x0: x, y0: y }; erase(page, x, y);
            if (e.pointerType === "pen" && prefs.penRing !== false) { ringStart = [e.clientX, e.clientY]; clearTimeout(ringT); ringT = setTimeout(() => { if (cur?.page === page && ringStart) { cur = null; penDown = false; showRing(ringStart[0], ringStart[1]); } }, 450); }
            return;
          }
          penDown = e.pointerType === "pen";
          const pr = e.pointerType === "pen" && prefs.penType !== "ball" ? e.pressure || 0.5 : 0.5;
          const l = ink.active;
          const pk = prefs.penType === "fountain" ? undefined : prefs.penType;
          const st: Stroke = tool === "hl" ? { t: "hl", c: prefs.hl, w: 12, pts: [x, y, pr], l }
            : tool === "tape" ? { t: "tape", c: prefs.tape, w: 16, pts: [x, y, 0.5, x, y, 0.5], l }
            : tool === "shape" ? { t: "pen", c: prefs.color, w: prefs.width, pts: shapePoints(prefs.shape, x, y, x, y), l }
            : { t: "pen", c: prefs.color, w: prefs.width, pts: [x, y, pr], l, ...(pk ? { k: pk } : {}) };
          cur = { page, st, x0: x, y0: y };
          if (tool === "pen" || tool === "hl") {
            const edge = guideSnap(e.clientX, e.clientY);
            if (edge) { cur.edge = edge; const [ex, ey] = edge(e.clientX, e.clientY); const [px2, py2] = toPtXY(el, ex, ey, page); st.pts[0] = px2; st.pts[1] = py2; }
          }
          if (e.pointerType === "pen" && prefs.penRing !== false && !cur.edge) {
            ringStart = [e.clientX, e.clientY]; clearTimeout(ringT);
            ringT = setTimeout(() => { if (cur?.page === page && cur.st.pts.length <= 6 && ringStart) { undo.pop(); cur = null; penDown = false; drawInk(page); showRing(ringStart[0], ringStart[1]); } }, 450);
          }
          drawInk(page, cur.st);
        });
        el.addEventListener("pointermove", (e) => {
          if (guideTouch.has(e.pointerId)) { guideTouchMove(e); return; }
          if (pointers.has(e.pointerId)) { panOrPinch(e); return; }
          if (ringStart && Math.hypot(e.clientX - ringStart[0], e.clientY - ringStart[1]) > 8) { clearTimeout(ringT); ringStart = null; }
          if (laserDown && laser?.page === page) { const [x, y] = toPt(el, e, page); laser.pts.push({ x, y, t: performance.now() }); return; }
          if (lassoPoly?.page === page) { const [x, y] = toPt(el, e, page); lassoPoly.pts.push(x, y); drawInk(page); return; }
          if (drag?.page === page) {
            const [x, y] = toPt(el, e, page);
            if (drag.mode === "rot") { const b = drag.box, cx = b.x + b.w / 2, cy = b.y + b.h / 2; const a = Math.atan2(y - cy, x - cx); let d = ((a - drag.a!) * 180) / Math.PI; if (e.shiftKey) d = Math.round(d / 15) * 15; if (Math.abs(d) >= (e.shiftKey ? 15 : 0.5)) { rotateSel(d, cx, cy); drag.a = drag.a! + (d * Math.PI) / 180; } }
            else if (drag.mode === "move") { const dx = x - drag.x, dy = y - drag.y; transformSel((px, py) => [px + dx, py + dy]); drag.x = x; drag.y = y; }
            else {
              const b = drag.box; const f = Math.max(0.2, Math.min((x - b.x) / Math.max(1, drag.x - b.x), (y - b.y) / Math.max(1, drag.y - b.y)));
              transformSel((px, py) => [b.x + (px - b.x) * f, b.y + (py - b.y) * f], f); drag.x = b.x + (drag.x - b.x) * f; drag.y = b.y + (drag.y - b.y) * f; drag.box = selBox()!;
            }
            drawInk(page); return;
          }
          if (!cur || cur.page !== page) return;
          e.preventDefault();
          const co: PointerEvent[] = (e as any).getCoalescedEvents?.() ?? [];
          const evs = co.length ? co : [e];
          if (tool === "shape" || tool === "tape") {
            const [x, y] = toPt(el, e, page);
            cur.x1 = x; cur.y1 = y;
            cur.st.pts = tool === "tape" ? [cur.x0, cur.y0, 0.5, x, y, 0.5] : shapePoints(prefs.shape, cur.x0, cur.y0, x, y);
            drawInk(page, cur.st); return;
          }
          if (cur.snapped) return;
          if (tool === "pen" && prefs.snap !== false && !cur.edge) {
            clearTimeout(holdT);
            holdT = setTimeout(() => { // kıpırdatmadan bekletince şekle çevir
              if (!cur || cur.page !== page || cur.snapped || tool !== "pen") return;
              const r = recognizeShape(cur.st.pts);
              if (r) { cur.st.pts = r; cur.snapped = true; drawInk(page, cur.st); toast("Şekil düzeltildi"); }
            }, 650);
          }
          for (const ev of evs) {
            const [x, y] = cur.edge ? toPtXY(el, ...cur.edge(ev.clientX, ev.clientY), page) : toPt(el, ev, page);
            if (tool === "eraser") { erase(page, x, y); continue; }
            const p = cur.st.pts, n = p.length;
            if (Math.hypot(p[n - 3] - x, p[n - 2] - y) < 0.6 / zoom) continue;
            const pr = ev.pointerType === "pen" && cur.st.k !== "ball" ? ev.pressure || 0.5 : 0.5;
            // yazma desteği (Android ToolState.smoothing): titremeyi yumuşatan üstel ortalama; kalkınca son noktaya tamamlanır
            if (prefs.smooth && cur.st.t === "pen" && !cur.edge) { cur.raw = [x, y, pr]; p.push(p[n - 3] + (x - p[n - 3]) * 0.45, p[n - 2] + (y - p[n - 2]) * 0.45, pr); }
            else p.push(x, y, pr);
          }
          if (tool !== "eraser") drawInk(page, cur.st);
        });
        const end = (e: PointerEvent) => {
          if (tmpTool) { const t0 = tmpTool; tmpTool = null; setTimeout(() => { tool = t0; }, 0); }
          clearTimeout(holdT); clearTimeout(ringT); ringStart = null;
          if (guideTouch.delete(e.pointerId)) return;
          const pt = pointers.get(e.pointerId);
          if (pt) {
            pointers.delete(e.pointerId);
            // parmakla kısa dokunuş: ezber bandını aç/kapat
            if (!pinch && pointers.size === 0 && e.type === "pointerup" && Math.hypot(e.clientX - pt.sx, e.clientY - pt.sy) < 8) { const [x, y] = toPt(pt.el, e, pt.page); if (!toggleTape(pt.page, x, y) && !playStrokeAudio(pt.page, x, y)) followLink(pt.page, x, y); }
            if (pointers.size < 2 && pinch) { pinch = null; layout(); }
            return;
          }
          if (laserDown) { laserDown = false; return; }
          if (lassoPoly?.page === page) { const poly = lassoPoly.pts; lassoPoly = null; if (poly.length >= 6) selectIn(page, poly); drawInk(page); return; }
          if (drag?.page === page) { drag = null; drawInk(page); save(); return; }
          if (!cur || cur.page !== page) return;
          const st = cur.st;
          const tiny = (tool === "shape" || tool === "tape") && Math.hypot((cur.x1 ?? cur.x0) - cur.x0, (cur.y1 ?? cur.y0) - cur.y0) < 3;
          if (cur.raw && !cur.snapped) st.pts.push(...cur.raw);
          if (tool !== "eraser" && st.pts.length >= 3 && !tiny) {
            if (rec && st.t === "pen") { st.a = `audio:${id}:${recStart}`; st.ms = Date.now() - recStart; }
            (ink.pages[page] ??= []).push(st); save();
            if (st.t === "hl" && pdf && prefs.smartHl !== false && !cur.edge) smartHl(page, st);
          }
          else if (tiny) undo.pop();
          cur = null; penDown = false; drawInk(page);
        };
        el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
      });
      function panOrPinch(e: PointerEvent) {
        const prev = pointers.get(e.pointerId)!;
        pointers.set(e.pointerId, { ...prev, x: e.clientX, y: e.clientY });
        if (pointers.size >= 3) return;
        if (pointers.size === 1) { scrollBy(-(e.clientX - prev.x), -(e.clientY - prev.y)); pagesEl.scrollLeft -= e.clientX - prev.x; return; }
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (!pinch) { pinch = { d, z: zoom }; return; }
        const nz = Math.max(minZ(), Math.min(4, (pinch.z * d) / pinch.d));
        pagesEl.style.setProperty("--pz", String(nz / zoom));
        pagesEl.classList.add("pinching");
        pendingZoom = nz;
      }
      let pendingZoom = 0;
      const applyZoom = (z: number) => { const yRatio = scrollY / Math.max(1, document.body.scrollHeight); zoom = z; pagesEl.classList.remove("pinching"); pagesEl.style.removeProperty("--pz"); layout(); scrollTo(0, yRatio * document.body.scrollHeight); };
      pagesEl.addEventListener("pointerup", () => { if (pendingZoom && pointers.size < 2) { const z = pendingZoom; pendingZoom = 0; applyZoom(z); } });
      root.querySelector("#zin")!.addEventListener("click", () => applyZoom(Math.min(4, zoom * 1.25)));
      root.querySelector("#zout")!.addEventListener("click", () => applyZoom(Math.max(minZ(), zoom / 1.25)));

      function addText(page: number, x: number, y: number) {
        const list = (ink.texts[page] ??= []);
        const hit = list.findIndex((t) => !t.stamp && x >= t.x - 4 && x <= t.x + textW(t) && y >= t.y - 4 && y <= t.y + textH(t));
        const old = hit >= 0 ? list[hit].text : "";
        const text = prompt(hit >= 0 ? "Yazıyı düzenle (boş bırakırsan silinir)" : "Yazı", old);
        if (text === null) return;
        record(page);
        if (hit >= 0) { if (text.trim()) list[hit].text = text; else list.splice(hit, 1); }
        else if (text.trim()) list.push({ x, y, s: 14, c: prefs.color, text, ...(prefs.textBold ? { b: true } : {}), ...(prefs.textBg ? { bg: prefs.textBg } : {}) });
        drawInk(page); save();
      }

      // ---------- araç çubuğu ----------
      const sub = root.querySelector<HTMLElement>("#sub")!;
      const colorRow = () => `${COLORS.map((c) => `<button class="sw ${c === prefs.color ? "on" : ""}" data-c="${c}" style="background:${c}"></button>`).join("")}<input type="color" id="cc" value="${prefs.color}" aria-label="Renk seç">`;
      const widthRow = () => `<input type="range" id="w" min="0.4" max="6" step="0.2" value="${prefs.width}" aria-label="Kalınlık"><span class="wv">${prefs.width.toFixed(1)}</span>`;
      const layerChip = () => ink.layers.length > 1 ? `<button class="chip" id="layerchip">${icon("layers")}${esc(ink.layers[ink.active].name)}</button>` : "";
      // favori kalemler (Android: favori kalemler) — tür + renk + kalınlık
      const favRow = () => `<span class="favs">${prefs.favs.map((f, i) => `<button class="fav" data-fav="${i}" title="${PEN_TYPES.find(([k]) => k === f.penType)?.[1]} ${f.width.toFixed(1)}"><i style="background:${f.color};height:${Math.min(12, 2 + f.width * 1.6)}px"></i></button>`).join("")}<button class="chip" id="addfav" title="Bu kalemi favorilere ekle">★ Favori</button></span>`;
      const textRow = () => `<label class="fin"><input type="checkbox" id="tbold" ${prefs.textBold ? "checked" : ""}> Kalın</label><span class="s">Zemin</span>${TEXT_BGS.map((c) => `<button class="sw ${c === prefs.textBg ? "on" : ""}" data-tbg="${c}" style="background:${c || "transparent"}" aria-label="${c ? "Zemin rengi" : "Zeminsiz"}">${c ? "" : "∅"}</button>`).join("")}`;
      function setColor(c: string) { prefs.color = c; prefs.recent = [c, ...prefs.recent.filter((x) => x !== c)].slice(0, 5); savePrefs(); }
      function paintTools() {
        root.querySelectorAll<HTMLElement>("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === tool));
        root.querySelector("#penpan")?.classList.toggle("on", tool === "hand");
        const fingerToggle = `<label class="fin"><input type="checkbox" id="finger" ${prefs.finger ? "checked" : ""}> Parmakla çiz</label>`;
        let h = "";
        if (tool === "pen" || tool === "text") h = (tool === "pen" ? `<div class="seg mini">${PEN_TYPES.map(([k, l]) => `<a data-pt="${k}" class="${k === prefs.penType ? "on" : ""}">${l}</a>`).join("")}</div>` : "") + colorRow() + (tool === "pen" ? widthRow() + favRow() : textRow()) + layerChip();
        else if (tool === "hl") h = HL_COLORS.map((c) => `<button class="sw ${c === prefs.hl ? "on" : ""}" data-h="${c}" style="background:${c}"></button>`).join("") + (pdf ? `<label class="fin"><input type="checkbox" id="smarthl" ${prefs.smartHl !== false ? "checked" : ""}> Akıllı (metne oturur)</label>` : "") + layerChip();
        else if (tool === "eraser") h = `<span class="s">Silmek istediğin çizginin üstünden geç${ink.layers.length > 1 ? " (sadece etkin katman)" : ""}</span>${layerChip()}`;
        else if (tool === "shape") h = `<div class="seg mini">${SHAPES.map(([k, l]) => `<a data-shape="${k}" class="${k === prefs.shape ? "on" : ""}">${l}</a>`).join("")}</div>${colorRow()}${widthRow()}`;
        else if (tool === "stamp") h = `<div class="stamps">${STAMPS.map((s) => `<button class="stampbtn ${s === prefs.stamp ? "on" : ""}" data-stamp="${s}" style="color:${prefs.color}">${s}</button>`).join("")}</div><button class="chip" id="stickers">${icon("image")}Çıkartmalar</button>${colorRow()}`;
        else if (tool === "tape") h = `${TAPE_COLORS.map((c) => `<button class="sw ${c === prefs.tape ? "on" : ""}" data-t="${c}" style="background:${c}"></button>`).join("")}<span class="s">Sürükle: bant koy · dokun: aç/kapat (dışa aktarılmaz)</span>`;
        else if (tool === "laser") h = `<span class="s">Lazer: gösterip anlatmak için, iz kaybolur ve kaydedilmez</span>`;
        else if (tool === "lasso") h = sel ? `<span class="s">${sel.strokes.length + sel.texts.length + sel.images.length} öğe seçili · sürükle: taşı · köşe: büyüt</span>
          <button class="chip" data-sel="rot">Döndür 90°</button>${pdf ? `<button class="chip" data-sel="ask">Asistana sor</button>` : ""}<button class="chip" data-sel="color">Renk uygula</button><button class="chip" data-sel="dup">Kopyala</button><button class="chip" data-sel="card">Karta çevir</button><button class="chip" data-sel="del">Sil</button><button class="chip" data-sel="done">Bitti</button>${colorRow()}`
          : `<span class="s">Seçmek istediğin notların çevresini çiz</span>`;
        else h = `<span class="s">Kaydırma modu: kalem de sayfayı kaydırır</span>`;
        sub.innerHTML = h + (tool !== "hand" && tool !== "laser" ? fingerToggle : "");
        pagesEl.classList.toggle("drawing", tool !== "hand");
        pagesEl.classList.toggle("fingerdraw", prefs.finger && tool !== "hand");
        sub.querySelectorAll<HTMLElement>("[data-c]").forEach((b) => b.addEventListener("click", () => { setColor(b.dataset.c!); paintTools(); }));
        sub.querySelectorAll<HTMLElement>("[data-h]").forEach((b) => b.addEventListener("click", () => { prefs.hl = b.dataset.h!; savePrefs(); paintTools(); }));
        sub.querySelectorAll<HTMLElement>("[data-t]").forEach((b) => b.addEventListener("click", () => { prefs.tape = b.dataset.t!; savePrefs(); paintTools(); }));
        sub.querySelectorAll<HTMLElement>("[data-pt]").forEach((b) => b.addEventListener("click", () => {
          // kalem hafızası (Android penMemory): her kalem türü kendi renk ve kalınlığını hatırlar
          prefs.mem[prefs.penType] = { color: prefs.color, width: prefs.width };
          prefs.penType = b.dataset.pt as PenType; const m = prefs.mem[prefs.penType]; if (m) { prefs.color = m.color; prefs.width = m.width; }
          savePrefs(); paintTools();
        }));
        sub.querySelectorAll<HTMLElement>("[data-shape]").forEach((b) => b.addEventListener("click", () => { prefs.shape = b.dataset.shape as ShapeKind; savePrefs(); paintTools(); }));
        sub.querySelectorAll<HTMLElement>("[data-stamp]").forEach((b) => b.addEventListener("click", () => { prefs.stamp = b.dataset.stamp!; savePrefs(); paintTools(); }));
        sub.querySelectorAll<HTMLElement>("[data-sel]").forEach((b) => b.addEventListener("click", () => selAction(b.dataset.sel!)));
        sub.querySelector<HTMLInputElement>("#cc")?.addEventListener("change", (e) => setColor((e.target as HTMLInputElement).value));
        sub.querySelector<HTMLInputElement>("#w")?.addEventListener("input", (e) => { prefs.width = Number((e.target as HTMLInputElement).value); (sub.querySelector(".wv") as HTMLElement).textContent = prefs.width.toFixed(1); savePrefs(); });
        sub.querySelector<HTMLInputElement>("#finger")?.addEventListener("change", (e) => { prefs.finger = (e.target as HTMLInputElement).checked; savePrefs(); paintTools(); });
        sub.querySelector("#layerchip")?.addEventListener("click", layersDialog);
        sub.querySelector<HTMLInputElement>("#smarthl")?.addEventListener("change", (e) => { prefs.smartHl = (e.target as HTMLInputElement).checked; savePrefs(); });
        sub.querySelector("#stickers")?.addEventListener("click", stickersDialog);
        sub.querySelectorAll<HTMLElement>("[data-fav]").forEach((b) => {
          const f = prefs.favs[Number(b.dataset.fav)];
          b.addEventListener("click", () => { prefs.penType = f.penType; setColor(f.color); prefs.width = f.width; savePrefs(); paintTools(); });
          b.addEventListener("contextmenu", (ev) => { ev.preventDefault(); if (confirm("Bu favori kalem silinsin mi?")) { prefs.favs.splice(Number(b.dataset.fav), 1); savePrefs(); paintTools(); } });
        });
        sub.querySelector("#addfav")?.addEventListener("click", () => { if (prefs.favs.length >= 8) { toast("En çok 8 favori kalem (sağ tık/uzun bas: sil)"); return; } prefs.favs.push({ penType: prefs.penType, color: prefs.color, width: prefs.width }); savePrefs(); paintTools(); toast("Favorilere eklendi"); });
        sub.querySelector<HTMLInputElement>("#tbold")?.addEventListener("change", (e) => { prefs.textBold = (e.target as HTMLInputElement).checked; savePrefs(); });
        sub.querySelectorAll<HTMLElement>("[data-tbg]").forEach((b) => b.addEventListener("click", () => { prefs.textBg = b.dataset.tbg!; savePrefs(); paintTools(); }));
      }
      root.querySelectorAll<HTMLElement>("[data-tool]").forEach((b) => b.addEventListener("click", () => {
        tool = b.dataset.tool as Tool; prefs.tool = tool; savePrefs();
        if (tool !== "lasso" && sel) { const sp = sel.page; sel = null; drawInk(sp); }
        paintTools();
      }));
      let beforePan: Tool = tool === "hand" ? "pen" : tool;
      root.querySelector("#penpan")!.addEventListener("click", () => {
        if (tool === "hand") tool = beforePan; else { beforePan = tool; tool = "hand"; if (sel) { const sp = sel.page; sel = null; drawInk(sp); } }
        prefs.tool = tool; savePrefs(); paintTools(); toast(tool === "hand" ? "Kalemle kaydırma açık" : "Kalemle çizim açık");
      });
      const doUndo = (from: typeof undo, to: typeof undo) => { const u = from.pop(); if (!u) return; to.push({ p: u.p, before: snap(u.p) }); restore(u.p, u.before); sel = null; drawInk(u.p); save(); paintTools(); };
      root.querySelector("#undo")!.addEventListener("click", () => doUndo(undo, redo));
      root.querySelector("#redo")!.addEventListener("click", () => doUndo(redo, undo));
      const keys = (e: KeyboardEvent) => {
        const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
        if (mod && k === "z") { e.preventDefault(); e.shiftKey ? doUndo(redo, undo) : doUndo(undo, redo); }
        else if (mod && k === "y") { e.preventDefault(); doUndo(redo, undo); }
        else if (mod && k === "f" && pdf) { e.preventDefault(); searchDialog(); }
        else if (mod && k === "p") { e.preventDefault(); const w = window.open("", "_blank"); exportPdf(undefined, w).catch(() => w?.close()); }
        else if (mod && k === "s") { e.preventDefault(); clearTimeout(saveT); saveNow().then(() => toast("Kaydedildi")); }
        else if (mod && e.key === "Home") { e.preventDefault(); goPage(0); }
        else if (mod && e.key === "End") { e.preventDefault(); goPage(sizes.length - 1); }
        else if (e.key === "PageDown") { e.preventDefault(); goPage(currentPage() + 1); }
        else if (e.key === "PageUp") { e.preventDefault(); goPage(currentPage() - 1); }
        else if ((e.key === "Delete" || e.key === "Backspace") && sel && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); selAction("del"); }
      };
      addEventListener("keydown", keys);
      const reload = async () => { clearTimeout(saveT); await saveNow(); dispatchEvent(new HashChangeEvent("hashchange")); };
      root.querySelector("#addpage")?.addEventListener("click", () => pageOp("insert", sizes.length - 1));

      // ---------- sayfa işlemleri (ekle / sil / çoğalt / taşı) ----------
      /** Notları yeni sayfa numaralarına taşır (Android InkStore.remapPages). map[eski] = yeni ya da -1. */
      function remap(map: number[]) {
        const move = <T>(rec: Record<number, T>) => { const out: Record<number, T> = {}; for (const [k, v] of Object.entries(rec)) { const n = map[Number(k)]; if (n !== undefined && n >= 0) out[n] = v; } return out; };
        ink.pages = move(ink.pages); ink.texts = move(ink.texts); ink.images = move(ink.images);
        ink.bookmarks = ink.bookmarks.map((b) => map[b]).filter((b) => b !== undefined && b >= 0);
      }
      async function pageOp(op: "insert" | "delete" | "dup" | "up" | "down", p: number) {
        const n = sizes.length;
        if (op === "delete" && n <= 1) { toast("Son sayfa silinemez"); return; }
        if ((op === "up" && p === 0) || (op === "down" && p === n - 1)) return;
        const order = [...Array(n).keys()]; // yeni sıradaki eski sayfa (-1 = yeni boş sayfa, -2-x = x'in kopyası)
        if (op === "insert") order.splice(p + 1, 0, -1);
        if (op === "dup") order.splice(p + 1, 0, -2 - p);
        if (op === "delete") order.splice(p, 1);
        if (op === "up" || op === "down") { const q = op === "up" ? p - 1 : p + 1; [order[p], order[q]] = [order[q], order[p]]; }
        if (pdf) {
          const { PDFDocument } = await import("pdf-lib");
          const src = await PDFDocument.load(new Uint8Array(await (await files.get<Blob>("pdf:" + id))!.arrayBuffer()), { ignoreEncryption: true });
          const out = await PDFDocument.create();
          for (const o of order) {
            if (o === -1) { const s = sizes[p]; out.addPage([s.w, s.h]); continue; }
            const [cp] = await out.copyPages(src, [o >= 0 ? o : -2 - o]); out.addPage(cp);
          }
          await files.set("pdf:" + id, new Blob([(await out.save()) as BlobPart], { type: "application/pdf" }));
        } else touchDoc(id, { pages: order.length });
        // notlar: kopya sayfaya da notları çoğalt
        const copy = (o: number) => JSON.parse(JSON.stringify({ s: ink.pages[o] ?? [], t: ink.texts[o] ?? [], i: ink.images[o] ?? [] }));
        const dupSrc = order.find((o) => o <= -2);
        const dupData = dupSrc !== undefined ? copy(-2 - dupSrc) : null;
        const map: number[] = Array(n).fill(-1);
        order.forEach((o, i) => { if (o >= 0) map[o] = i; });
        remap(map);
        order.forEach((o, i) => { if (o <= -2 && dupData) { ink.pages[i] = dupData.s; ink.texts[i] = dupData.t; ink.images[i] = dupData.i; } });
        const lp = store.get<Record<string, number>>("lastPage", {}); lp[id] = op === "delete" ? Math.max(0, p - 1) : op === "up" ? p - 1 : op === "down" || op === "insert" || op === "dup" ? p + 1 : p; store.set("lastPage", lp);
        toast({ insert: "Boş sayfa eklendi", delete: "Sayfa silindi", dup: "Sayfa notlarıyla çoğaltıldı", up: "Sayfa taşındı", down: "Sayfa taşındı" }[op]);
        await reload();
      }

      // ---------- pencereler ----------
      function modal(title: string, body: string, onClick: (a: string, el: HTMLElement, m: HTMLElement) => void | Promise<void>) {
        const m = document.createElement("div");
        m.className = "modal";
        m.innerHTML = `<div class="sheet"><h3>${title}</h3><div class="scroll">${body}</div><div class="actions"><span class="grow"></span><button class="btn ghost" data-a="close">Kapat</button></div></div>`;
        document.body.appendChild(m);
        m.addEventListener("click", (ev) => {
          if (ev.target === m) { m.remove(); return; }
          const el = (ev.target as HTMLElement).closest<HTMLElement>("[data-a]"); if (!el) return;
          if (el.dataset.a === "close") { m.remove(); return; }
          onClick(el.dataset.a!, el, m);
        });
        return m;
      }
      const row = (a: string, ic: string, t: string, s = "") => `<button class="row btnrow" data-a="${a}">${icon(ic, "i ri")}<div class="grow"><div class="t">${t}</div>${s ? `<div class="s">${s}</div>` : ""}</div></button>`;
      function layersDialog() {
        const body = () => `<div class="card list">${ink.layers.map((l, i) => `<div class="row"><button class="link" data-a="act" data-i="${i}">${i === ink.active ? "●" : "○"}</button><div class="grow"><div class="t">${esc(l.name)}</div><div class="s">${Object.values(ink.pages).flat().filter((s) => (s.l ?? 0) === i).length} çizgi${i === ink.active ? " · etkin" : ""}</div></div>
          <button class="chip" data-a="vis" data-i="${i}">${l.hidden ? "Göster" : "Gizle"}</button><button class="chip" data-a="ren" data-i="${i}">Ad</button>${i > 0 ? `<button class="chip" data-a="del" data-i="${i}">Sil</button>` : ""}</div>`).join("")}</div>
          ${ink.layers.length < MAX_LAYERS ? `<div class="actions"><button class="btn" data-a="add">${icon("plus")}Katman ekle</button></div>` : ""}<p class="s">Silgi ve lasso sadece etkin katmanda çalışır; gizli katman dışa aktarılmaz. Yazı ve resimler katmansızdır.</p>`;
        const m = modal("Katmanlar", body(), (a, el, m) => {
          const i = Number(el.dataset.i);
          if (a === "add") { ink.layers.push({ name: `Katman ${ink.layers.length + 1}`, hidden: false }); ink.active = ink.layers.length - 1; }
          if (a === "act") ink.active = i;
          if (a === "vis") ink.layers[i].hidden = !ink.layers[i].hidden;
          if (a === "ren") { const n = prompt("Katman adı", ink.layers[i].name); if (n?.trim()) ink.layers[i].name = n.trim(); }
          if (a === "del") {
            if (!confirm(`"${ink.layers[i].name}" ve içindeki çizgiler silinsin mi?`)) return;
            for (const k of Object.keys(ink.pages)) ink.pages[+k] = ink.pages[+k].filter((s) => (s.l ?? 0) !== i).map((s) => ((s.l ?? 0) > i ? { ...s, l: s.l! - 1 } : s));
            ink.layers.splice(i, 1); ink.active = Math.min(ink.active, ink.layers.length - 1); undo.length = redo.length = 0;
          }
          sel = null; save(); sizes.forEach((_, p) => drawInk(p)); paintTools();
          m.querySelector(".scroll")!.innerHTML = body();
        });
        return m;
      }
      function bookmarksDialog() {
        const cp = currentPage();
        const list = [...ink.bookmarks].sort((a, b) => a - b);
        modal("Yer imleri", `<div class="card list">${row("toggle", "bookmark", ink.bookmarks.includes(cp) ? `Sayfa ${cp + 1} yer imini kaldır` : `Sayfa ${cp + 1}'i yer imlerine ekle`)}
          ${list.map((b) => `<button class="row btnrow" data-a="go" data-i="${b}">${icon("bookmark", "i ri")}<div class="grow"><div class="t">Sayfa ${b + 1}</div></div>${icon("next", "i chev")}</button>`).join("") || `<p class="empty">Henüz yer imi yok.</p>`}</div>`,
        (a, el, m) => {
          if (a === "toggle") { ink.bookmarks = ink.bookmarks.includes(cp) ? ink.bookmarks.filter((b) => b !== cp) : [...ink.bookmarks, cp]; save(); onScroll(); m.remove(); toast(ink.bookmarks.includes(cp) ? "Yer imi eklendi" : "Yer imi kaldırıldı"); }
          if (a === "go") { m.remove(); goPage(Number(el.dataset.i)); }
        });
      }
      function pagesDialog() {
        const cp = currentPage();
        setTimeout(async () => {
          const box = document.querySelector<HTMLElement>("#toc"); if (!box) return;
          const list = await outline(); if (!list.length) return;
          box.innerHTML = `<h4 class="toch">İçindekiler</h4><div class="card list">${list.map((o) => `<button class="row btnrow" data-a="go" data-i="${o.page}" style="padding-left:${12 + o.depth * 16}px"><div class="grow"><div class="t">${esc(o.title)}</div></div><span class="left">${o.page + 1}</span></button>`).join("")}</div>`;
        }, 0);
        modal(`Sayfa ${cp + 1} / ${sizes.length}`, `<div class="card list">
          ${row("goto", "next", "Sayfaya git…")}
          ${row("insert", "plus", "Arkasına boş sayfa ekle")}
          ${row("dup", "cards", "Sayfayı notlarıyla çoğalt")}
          ${row("up", "back", "Bir öne taşı")}${row("down", "next", "Bir arkaya taşı")}
          ${row("delete", "trash", "Bu sayfayı sil", "Sayfadaki notlar da silinir")}
          ${pdf ? row("import", "upload", "Başka PDF'ten sayfa ekle", "Seçtiğin PDF'in sayfaları bu sayfanın arkasına eklenir") : ""}</div>
          <div id="toc"></div>
          <div class="thumbs">${sizes.map((_, i) => `<button class="thumb ${i === cp ? "on" : ""} ${ink.bookmarks.includes(i) ? "bm" : ""}" data-a="go" data-i="${i}">${i + 1}</button>`).join("")}</div>`,
        async (a, el, m) => {
          if (a === "go") { m.remove(); goPage(Number(el.dataset.i)); return; }
          if (a === "import") { m.remove(); importPages(cp); return; }
          if (a === "goto") { const v = Number(prompt(`Sayfa (1–${sizes.length})`, String(cp + 1))); m.remove(); if (v) goPage(v - 1); return; }
          if (a === "delete" && !confirm(`Sayfa ${cp + 1} ve üstündeki notlar silinsin mi?`)) return;
          m.remove(); await pageOp(a as "insert", cp);
        });
      }
      // PDF içindekiler (Android PDFBox outline): sayfa panelinde
      async function outline(): Promise<{ title: string; page: number; depth: number }[]> {
        if (!pdf) return [];
        const out: { title: string; page: number; depth: number }[] = [];
        const walk = async (items: any[] | null, depth: number) => {
          for (const it of items ?? []) {
            if (out.length >= 200) return;
            try { const d = typeof it.dest === "string" ? await pdf.getDestination(it.dest) : it.dest; const ref = d?.[0]; if (ref != null) out.push({ title: String(it.title ?? ""), page: typeof ref === "number" ? ref : await pdf.getPageIndex(ref), depth }); } catch { /* hedefsiz başlık */ }
            if (depth < 2) await walk(it.items, depth + 1);
          }
        };
        await walk(await pdf.getOutline(), 0);
        return out;
      }
      /** Başka bir PDF'in sayfalarını araya ekler; sonraki sayfaların notları kayar. */
      function importPages(after: number) {
        const inp = document.createElement("input"); inp.type = "file"; inp.accept = "application/pdf";
        inp.onchange = async () => {
          const f = inp.files?.[0]; if (!f) return;
          try {
            const { PDFDocument } = await import("pdf-lib");
            const dst = await PDFDocument.load(new Uint8Array(await (await files.get<Blob>("pdf:" + id))!.arrayBuffer()), { ignoreEncryption: true });
            const src = await PDFDocument.load(new Uint8Array(await f.arrayBuffer()), { ignoreEncryption: true });
            const pages = await dst.copyPages(src, src.getPageIndices());
            pages.forEach((pg, j) => dst.insertPage(after + 1 + j, pg));
            await files.set("pdf:" + id, new Blob([(await dst.save()) as BlobPart], { type: "application/pdf" }));
            const n = pages.length; const map = sizes.map((_, q) => (q <= after ? q : q + n)); remap(map);
            const lp = store.get<Record<string, number>>("lastPage", {}); lp[id] = after + 1; store.set("lastPage", lp);
            toast(`${n} sayfa eklendi`); await reload();
          } catch (e) { toast("Eklenemedi: " + (e as Error).message, 4000); }
        };
        inp.click();
      }
      async function pageText(i: number) { return (await (await pdf.getPage(i + 1)).getTextContent()).items.map((it: any) => it.str).join(" ").replace(/\s+/g, " ").trim(); }
      function searchDialog() {
        const m = modal("PDF'te ara", `<div class="searchbox">${icon("search")}<input id="pq" type="search" placeholder="Aranacak kelime" enterkeyhint="search"></div><div id="pres"></div>`, (a, el, mm) => { if (a === "go") { mm.remove(); goPage(Number(el.dataset.i)); } });
        const inp = m.querySelector<HTMLInputElement>("#pq")!; inp.focus();
        const out = m.querySelector<HTMLElement>("#pres")!;
        let tok = 0;
        inp.addEventListener("keydown", async (e) => {
          if (e.key !== "Enter") return;
          const q = inp.value.trim().toLocaleLowerCase("tr"); if (!q) return;
          const my = ++tok; out.innerHTML = `<p class="s">Aranıyor…</p>`;
          const hits: string[] = [];
          for (let i = 0; i < sizes.length; i++) {
            const t = await pageText(i); if (my !== tok) return;
            const at = t.toLocaleLowerCase("tr").indexOf(q);
            if (at >= 0) hits.push(`<button class="row btnrow" data-a="go" data-i="${i}"><div class="grow"><div class="t">Sayfa ${i + 1}</div><div class="s">…${esc(t.slice(Math.max(0, at - 40), at))}<mark>${esc(t.slice(at, at + q.length))}</mark>${esc(t.slice(at + q.length, at + q.length + 60))}…</div></div></button>`);
          }
          out.innerHTML = hits.length ? `<p class="s">${hits.length} sayfada bulundu</p><div class="card list">${hits.join("")}</div>` : `<p class="empty">Bulunamadı.</p>`;
        });
      }
      // ---------- ses kaydı (Android: ders ses kaydı) ----------
      let rec: MediaRecorder | null = null; let recStart = 0;
      const recdot = root.querySelector<HTMLElement>("#recdot")!;
      // ---------- yan yana belge ----------
      function closeSide() { document.querySelector(".sidepane")?.remove(); document.body.classList.remove("split"); }
      function openSide(other: string) {
        closeSide();
        const d = docs().find((x) => x.id === other); if (!d) return;
        const pane = document.createElement("div"); pane.className = "sidepane";
        pane.innerHTML = `<div class="sphead"><span class="t">${esc(d.title)}</span><span class="grow"></span><button class="chip" data-sp="change">Değiştir</button><button class="iconbtn sm" data-sp="close" aria-label="Kapat">${icon("close")}</button></div><iframe title="${esc(d.title)}" src="${location.pathname}${location.search}#/belge/${other}/yan"></iframe>`;
        document.body.appendChild(pane); document.body.classList.add("split");
        pane.querySelector('[data-sp="close"]')!.addEventListener("click", closeSide);
        pane.querySelector('[data-sp="change"]')!.addEventListener("click", sideDialog);
        const sd = store.get<Record<string, string>>("sideDoc", {}); sd[id] = other; store.set("sideDoc", sd);
      }
      function sideDialog() {
        const others = docs().filter((d) => d.id !== id && !d.deleted).sort((a, b) => b.opened - a.opened);
        if (!others.length) { toast("Yanına açılacak başka belge yok"); return; }
        const last = store.get<Record<string, string>>("sideDoc", {})[id];
        modal("Yan yana belge", `<div class="card list">${others.map((d) => `<button class="row btnrow" data-a="side" data-i="${d.id}">${icon(d.type === "pdf" ? "pdf" : "note", "i ri")}<div class="grow"><div class="t">${esc(d.title)}</div>${d.id === last ? `<div class="s">En son yanında açılan</div>` : ""}</div></button>`).join("")}</div><p class="s">Sağdaki belge salt okunurdur; not almak için onu ayrıca aç.</p>`,
          (a, el, m) => { if (a !== "side") return; m.remove(); openSide(el.dataset.i!); });
      }

      /** .sounote paketi (Android SouNotePackage biçimi): PDF + düzenlenebilir notlar, ses hariç. */
      async function sharePackage() {
        clearTimeout(saveT); await saveNow();
        toast("Paket hazırlanıyor…");
        try {
          const { buildPackage } = await import("./sounote");
          const pdfBytes = pdf ? new Uint8Array(await (await files.get<Blob>("pdf:" + id))!.arrayBuffer()) : (await exportPdf(undefined, null, true)) as Uint8Array;
          const bytes = await buildPackage(doc!.title, pdfBytes, ink, store.get("userName", ""));
          const file = new File([bytes as BlobPart], `${doc!.title.replace(/[\\/:*?"<>|]/g, "_")}.sounote`, { type: "application/octet-stream" });
          if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) { await navigator.share({ files: [file], title: doc!.title, text: "SouNote notlarım" }).catch(() => {}); return; }
          const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/zip" })); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
          toast("Paket indirildi; arkadaşın SouNote'ta (Android ya da web) açabilir");
        } catch (e) { toast("Paket hazırlanamadı: " + (e as Error).message, 5000); }
      }

      /** PDF formu doldurma (Android 15+ PdfRenderer form API'sinin web karşılığı; pdf-lib). */
      async function formDialog() {
        const { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList } = await import("pdf-lib");
        const pd = await PDFDocument.load(new Uint8Array(await (await files.get<Blob>("pdf:" + id))!.arrayBuffer()), { ignoreEncryption: true });
        const fields = pd.getForm().getFields().filter((f) => !f.isReadOnly() && (f instanceof PDFTextField || f instanceof PDFCheckBox || f instanceof PDFDropdown || f instanceof PDFRadioGroup || f instanceof PDFOptionList));
        if (!fields.length) { toast("Bu PDF'te doldurulacak form alanı yok"); return; }
        const body = `<div class="formfields">${fields.map((f, i) => {
          const n = esc(f.getName());
          if (f instanceof PDFTextField) return `<label class="field"><span>${n}</span>${f.isMultiline() ? `<textarea data-f="${i}" rows="3">${esc(f.getText() ?? "")}</textarea>` : `<input data-f="${i}" value="${esc(f.getText() ?? "")}">`}</label>`;
          if (f instanceof PDFCheckBox) return `<label class="fin"><input type="checkbox" data-f="${i}" ${f.isChecked() ? "checked" : ""}> ${n}</label>`;
          const g = f as unknown as { getSelected(): string[]; getOptions(): string[]; select(v: string): void; clear(): void };
          const cur = f instanceof PDFRadioGroup ? f.getSelected() : g.getSelected()[0];
          return `<label class="field"><span>${n}</span><select data-f="${i}"><option value=""></option>${g.getOptions().map((o) => `<option ${o === cur ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;
        }).join("")}</div><div class="actions"><button class="btn" data-a="save">Kaydet</button></div><p class="s">Değerler PDF'in kendisine yazılır; dışa aktarınca ve yazdırınca da görünür.</p>`;
        modal("Form alanları", body, async (a, _el, m) => {
          if (a !== "save") return;
          // PDF'in standart yazı tipi ş, ğ, ı harflerini yazamıyor: gerekirse en yakın harfe çevrilir
          const fold = (v: string) => v.replace(/ı/g, "i").replace(/İ/g, "I").replace(/ş/g, "s").replace(/Ş/g, "S").replace(/ğ/g, "g").replace(/Ğ/g, "G");
          const apply = (folded: boolean) => m.querySelectorAll<HTMLInputElement>("[data-f]").forEach((inp) => {
            const f = fields[Number(inp.dataset.f)]; const v = folded ? fold(inp.value) : inp.value;
            if (f instanceof PDFTextField) f.setText(v || undefined);
            else if (f instanceof PDFCheckBox) { if (inp.checked) f.check(); else f.uncheck(); }
            else if (f instanceof PDFRadioGroup) { if (v) f.select(v); else f.clear(); }
            else { const g = f as unknown as { getSelected(): string[]; getOptions(): string[]; select(v: string): void; clear(): void }; if (v) g.select(v); else g.clear(); }
          });
          let bytes: Uint8Array;
          try { apply(false); bytes = await pd.save(); }
          catch { apply(true); bytes = await pd.save(); toast("ş, ğ, ı harfleri PDF formunda s, g, i olarak yazıldı", 4000); }
          await files.set("pdf:" + id, new Blob([bytes as BlobPart], { type: "application/pdf" }));
          m.remove(); toast("Form kaydedildi"); await reload();
        });
      }

      async function toggleRecording() {
        if (rec) { rec.stop(); return; }
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { toast("Bu tarayıcı ses kaydını desteklemiyor"); return; }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const chunks: Blob[] = []; rec = new MediaRecorder(stream); recStart = Date.now();
          rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
          rec.onstop = async () => {
            stream.getTracks().forEach((t) => t.stop());
            const blob = new Blob(chunks, { type: rec?.mimeType || "audio/webm" }); rec = null; recdot.hidden = true;
            const list = store.get<{ key: string; at: number; secs: number; page: number }[]>("audio:" + id, []);
            const key = `audio:${id}:${recStart}`; await files.set(key, blob);
            store.set("audio:" + id, [...list, { key, at: recStart, secs: Math.round((Date.now() - recStart) / 1000), page: currentPage() }]);
            toast("Ses kaydı kaydedildi");
          };
          rec.start(1000); recdot.hidden = false; markActive(); toast("Kayıt başladı");
        } catch { toast("Mikrofon izni verilmedi"); rec = null; }
      }
      async function audioDialog() {
        const list = store.get<{ key: string; at: number; secs: number; page: number }[]>("audio:" + id, []);
        const m = modal("Ses kayıtları", list.length ? `<div class="card list">${list.map((r, i) => `<div class="row"><div class="grow"><div class="t">${new Date(r.at).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</div><div class="s">${Math.floor(r.secs / 60)}:${String(r.secs % 60).padStart(2, "0")} · sayfa ${r.page + 1}</div><audio controls preload="none" data-k="${r.key}"></audio></div><button class="chip" data-a="del" data-i="${i}">Sil</button></div>`).join("")}</div>` : `<p class="empty">Henüz kayıt yok. Menüden "Ses kaydını başlat"a dokun.</p>`,
          async (a, el, mm) => {
            if (a === "del" && confirm("Kayıt silinsin mi?")) { const i = Number(el.dataset.i); await files.del(list[i].key); list.splice(i, 1); store.set("audio:" + id, list); mm.remove(); audioDialog(); }
          });
        for (const au of m.querySelectorAll<HTMLAudioElement>("audio[data-k]")) { const b = await files.get<Blob>(au.dataset.k!); if (b) au.src = URL.createObjectURL(b); }
      }
      // ---------- resim ----------
      const imgInput = root.querySelector<HTMLInputElement>("#imgfile")!;
      imgInput.addEventListener("change", async () => {
        const f = imgInput.files?.[0]; imgInput.value = ""; if (!f) return;
        const bmp = await createImageBitmap(f).catch(() => null); if (!bmp) { toast("Resim açılamadı"); return; }
        const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
        insertImage(c.toDataURL(f.type === "image/png" ? "image/png" : "image/jpeg", 0.85), c.width, c.height, 0.5);
        toast("Resim eklendi: sürükleyip taşı, köşeden büyüt");
      });
      function insertImage(src: string, iw: number, ih: number, frac: number) {
        const p = currentPage(), s = sizes[p]; const w = s.w * frac, h = (w * ih) / iw;
        record(p); const im = { x: (s.w - w) / 2, y: Math.max(20, (s.h - h) / 3), w, h, src };
        (ink.images[p] ??= []).push(im); save();
        tool = "lasso"; prefs.tool = tool; sel = { page: p, strokes: [], texts: [], images: [im] }; paintTools(); drawInk(p);
      }
      // ---------- çıkartmalar (Android Art.STICKERS) ----------
      function stickersDialog() {
        modal("Çıkartmalar", `<div class="stickers">${STICKERS.map((n) => `<button data-a="st" data-n="${n}"><img src="stickers/${n}.png" alt="${n}"></button>`).join("")}</div>`, async (a, el, m) => {
          if (a !== "st") return; m.remove();
          const img = new Image(); img.src = `stickers/${el.dataset.n}.png`;
          try { await img.decode(); } catch { toast("Çıkartma yüklenemedi"); return; }
          const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext("2d")!.drawImage(img, 0, 0);
          insertImage(c.toDataURL("image/png"), c.width, c.height, 0.16); toast("Çıkartma eklendi");
        });
      }

      root.querySelector("#menu")!.addEventListener("click", () => {
        const cp = currentPage();
        modal(esc(doc!.title), `<div class="card list">
          ${row("export", "download", "Notlu PDF olarak indir", "Kalem, şekil, yazı ve resimler PDF'e işlenir (ezber bandı hariç)")}
          ${row("export-notes", "download", "Sadece notlu sayfaları indir")}
          ${ink.bookmarks.length ? row("export-bm", "bookmark", "Sadece yer imli sayfaları indir") : ""}
          ${row("share", "send", "Arkadaşla paylaş (.sounote)", "PDF ve notları düzenlenebilir olarak gönder; Android SouNote da açar")}
          ${row("print", "pdf", "Yazdır", "Notlu PDF yeni sekmede açılır; oradan yazdır ya da paylaş")}
          ${sizes.length > 1 ? row("export-range", "download", "Sayfa aralığını indir", "Ör. 2-5, 8") : ""}
          ${row("png", "image", `Sayfa ${cp + 1}'i resim (PNG) olarak indir`)}
          ${isCanvas ? "" : row("pages", "pdf", "Sayfalar", "Git, ekle, çoğalt, taşı, sil")}
          ${row("bookmarks", "bookmark", "Yer imleri", ink.bookmarks.length ? `${ink.bookmarks.length} yer imi` : "")}
          ${pdf ? row("search", "search", "PDF'te ara") + row("form", "task", "Form alanlarını doldur", "PDF'teki doldurulabilir alanlar") : ""}
          ${row("layers", "layers", "Katmanlar", `${ink.layers.length} katman · etkin: ${esc(ink.layers[ink.active].name)}`)}
          ${row("image", "image", "Resim ekle", "Galeriden ya da dosyadan")}
          ${row("record", "mic", rec ? "Ses kaydını durdur" : "Ses kaydını başlat", "Ders anlatımını kaydet")}
          ${row("audio", "headphones", "Ses kayıtları")}
          ${row("night", "spark", prefs.night ? "Gece okumayı kapat" : "Gece okuma", "Sayfa renklerini ters çevirir")}
          ${sizes.length > 1 ? row("spread", "book", prefs.spread ? "Tek sayfa görünümü" : "Çift sayfa görünümü", "Geniş ekranda iki sayfa yan yana") : ""}
          ${row("ruler", "shape", guide.kind === "ruler" ? "Cetveli kaldır" : "Cetvel", "Kalemi kenarına yaslayınca düz çizer; parmakla taşı, iki parmakla döndür")}
          ${row("protractor", "shape", guide.kind === "protractor" ? "Açıölçeri kaldır" : "Açıölçer", "Yay ve taban boyunca çizer, açıyı gösterir")}
          ${row("stybtn", "eraser", prefs.stylusBtn !== false ? "Kalem düğmesi: silgi (kapat)" : "Kalem düğmesi: kapalı (aç)", "Kalemin yan düğmesine ya da silgi ucuna basılıyken siler")}
          ${row("ring", "pen", prefs.penRing !== false ? "Kalem halkasını kapat" : "Kalem halkasını aç", "Kalemle kıpırdatmadan basılı tutunca araç ve renk halkası")}
          ${row("history", "undo", "Not geçmişi", `Sayfa ${cp + 1}'in önceki hâlleri`)}
          ${row("snap", "shape", prefs.snap !== false ? "Şekil düzeltmeyi kapat" : "Şekil düzeltmeyi aç", "Kalemle çizip bekletince çizgi, daire, dikdörtgen ya da üçgene döner")}
          ${!side ? row("setup", "bookmark", "Çalışma düzenini kaydet", "Bu belge (ve yandaki belge) Bugün'den tek dokunuşla açılır") : ""}
          ${innerWidth >= 840 ? row("split", "book", document.querySelector(".sidepane") ? "Yan belgeyi kapat" : "Yan yana belge aç", "İkinci bir belgeyi sağda aç (salt okunur)") : ""}
          ${row("reading", "book", prefs.reading ? "Okuma modunu kapat" : "Okuma modu", "Araçlar gizlenir; kalem de sayfayı kaydırır")}
          ${row("fullscreen", "slides", document.fullscreenElement ? "Tam ekrandan çık" : "Tam ekran")}
          ${row("smooth", "pen", prefs.smooth ? "Yazma desteğini kapat" : "Yazma desteği", "El titremesini yumuşatır")}
          ${row("pomodoro", "timer", "Pomodoro", "25/5 ya da 50/10 odak zamanlayıcısı")}
          ${row("clear", "trash", `Sayfa ${cp + 1}'deki notları temizle`)}
          ${pdf ? row("ask", "spark", "Bu sayfayı asistana sor", "Sayfanın metni sohbete eklenir") + row("cards", "cards", "Bu sayfadan bilgi kartı üret") : ""}
        </div>`, async (a, _el, m) => {
          m.remove();
          if (a === "clear") { record(cp); ink.pages[cp] = (ink.pages[cp] ?? []).filter((s) => !onActive(s)); ink.texts[cp] = []; ink.images[cp] = []; sel = null; drawInk(cp); save(); }
          if (a === "export" || a === "export-notes" || a === "export-bm" || a === "print") {
            const hasNotes = (i: number) => !!((ink.pages[i] ?? []).some((s) => s.t !== "tape" && visible(s)) || ink.texts[i]?.length || ink.images[i]?.length);
            const keep = a === "export-notes" ? hasNotes : a === "export-bm" ? (i: number) => ink.bookmarks.includes(i) : undefined;
            if (keep && !sizes.some((_, i) => keep(i))) { toast(a === "export-notes" ? "Notlu sayfa yok" : "Yer imli sayfa yok"); return; }
            const win = a === "print" ? window.open("", "_blank") : null;
            toast("PDF hazırlanıyor…");
            try { await exportPdf(keep, win); } catch (e) { win?.close(); toast("Dışa aktarılamadı: " + (e as Error).message, 5000); }
          }
          if (a === "png") {
            const el = pageEls()[cp]; const bg = el.querySelector<HTMLCanvasElement>(".bg")!, ic = el.querySelector<HTMLCanvasElement>(".ink")!;
            const c = document.createElement("canvas"); c.width = ic.width; c.height = ic.height; const x = c.getContext("2d")!;
            x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); if (bg.width) x.drawImage(bg, 0, 0, c.width, c.height); x.drawImage(ic, 0, 0);
            c.toBlob((b) => { if (!b) return; const l = document.createElement("a"); l.href = URL.createObjectURL(b); l.download = `${doc!.title} s${cp + 1}.png`; l.click(); toast("Sayfa resmi indirildi"); }, "image/png");
          }
          if (a === "export-range") {
            const v = prompt(`Hangi sayfalar? (1–${sizes.length}; ör. 2-5, 8)`, `1-${sizes.length}`); if (!v) return;
            const want = new Set<number>(); for (const part of v.split(/[,; ]+/)) { const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim()); if (!m) continue; const a0 = Number(m[1]), b0 = Number(m[2] ?? m[1]); for (let q = Math.min(a0, b0); q <= Math.max(a0, b0); q++) if (q >= 1 && q <= sizes.length) want.add(q - 1); }
            if (!want.size) { toast("Geçerli sayfa yok"); return; }
            toast("PDF hazırlanıyor…"); await exportPdf((q) => want.has(q));
          }
          if (a === "reading") { prefs.reading = !prefs.reading; savePrefs(); applyReading(); }
          if (a === "fullscreen") { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => toast("Tarayıcı tam ekrana izin vermedi")); }
          if (a === "smooth") { prefs.smooth = !prefs.smooth; savePrefs(); toast(prefs.smooth ? "Yazma desteği açık" : "Yazma desteği kapalı"); }
          if (a === "spread") { prefs.spread = !prefs.spread; savePrefs(); rendered.clear(); layout(); }
          if (a === "pages") pagesDialog();
          if (a === "bookmarks") bookmarksDialog();
          if (a === "search") searchDialog();
          if (a === "form") formDialog();
          if (a === "share") sharePackage();
          if (a === "layers") layersDialog();
          if (a === "image") imgInput.click();
          if (a === "record") toggleRecording();
          if (a === "audio") audioDialog();
          if (a === "night") { prefs.night = !prefs.night; savePrefs(); pagesEl.classList.toggle("night", prefs.night); }
          if (a === "pomodoro") location.hash = "#/pomodoro";
          if (a === "setup") {
            const other = document.querySelector(".sidepane") ? store.get<Record<string, string>>("sideDoc", {})[id] : undefined;
            const t = prompt("Çalışma düzeninin adı", doc.title + (other ? " + " + (docs().find((x) => x.id === other)?.title ?? "") : ""));
            if (t !== null) { (await import("./home")).saveStudySetup({ title: t.trim().slice(0, 40) || doc.title, doc: id, ...(other ? { side: other } : {}) }); toast("Bugün'e eklendi"); }
          }
          if (a === "split") { if (document.querySelector(".sidepane")) closeSide(); else sideDialog(); }
          if (a === "ruler" || a === "protractor") { guide.kind = guide.kind === a ? null : a; guide.cx = innerWidth / 2; guide.cy = innerHeight / 2 + (a === "protractor" ? 60 : 0); guide.a = 0; paintGuide(); }
          if (a === "stybtn") { prefs.stylusBtn = prefs.stylusBtn === false; savePrefs(); toast(prefs.stylusBtn ? "Kalem düğmesi silgi" : "Kalem düğmesi kapalı"); }
          if (a === "ring") { prefs.penRing = prefs.penRing === false; savePrefs(); toast(prefs.penRing ? "Kalem halkası açık" : "Kalem halkası kapalı"); }
          if (a === "snap") { prefs.snap = prefs.snap === false; savePrefs(); toast(prefs.snap ? "Şekil düzeltme açık" : "Şekil düzeltme kapalı"); }
          if (a === "history") {
            clearTimeout(saveT); await saveNow();
            const list = ((await loadHist())[cp] ?? []).slice().reverse();
            modal(`Sayfa ${cp + 1} · not geçmişi`, list.length ? `<div class="card list">${list.map((v, i) => { const o = JSON.parse(v.s); return `<div class="row"><div class="grow"><div class="t">${new Date(v.at).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}${i === 0 ? " · en son" : ""}</div><div class="s">${o.s.length} çizgi · ${o.t.length} yazı · ${(o.i ?? []).length} resim</div></div><button class="chip" data-a="restore" data-i="${i}">Geri yükle</button></div>`; }).join("")}</div><p class="s">Geri yükledikten sonra Geri al ile vazgeçebilirsin.</p>` : `<p class="empty">Bu sayfanın henüz geçmişi yok.</p>`,
              (act, el, mm) => { if (act !== "restore") return; record(cp); restore(cp, list[Number(el.dataset.i)].s); sel = null; drawInk(cp); save(); mm.remove(); toast("Sürüm geri yüklendi"); });
          }
          if (a === "ask" || a === "cards") {
            const text = await pageText(cp);
            if (!text) { toast("Bu sayfada metin yok (taranmış olabilir)"); return; }
            if (a === "ask") { location.hash = "#/asistan?q=" + encodeURIComponent(`Bu sayfayı açıkla ve önemli noktaları özetle (${doc!.title}, s. ${cp + 1}):\n\n${text.slice(0, 6000)}`); }
            else { store.set("cardSource", text.slice(0, 12000)); location.hash = "#/kartlar"; }
          }
        });
      });

      async function exportPdf(keep?: (i: number) => boolean, win?: Window | null, bare = false): Promise<Uint8Array | void> {
        const { PDFDocument, rgb, StandardFonts, LineCapStyle, degrees } = await import("pdf-lib");
        const rotPt = (x: number, y: number, cx: number, cy: number, deg: number): [number, number] => { const a = (deg * Math.PI) / 180; return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]; };
        const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
        let out: any;
        if (pdf) { out = await PDFDocument.load(new Uint8Array(await (await files.get<Blob>("pdf:" + id))!.arrayBuffer()), { ignoreEncryption: true }); }
        else {
          out = await PDFDocument.create();
          for (const s of sizes) { const p = out.addPage([s.w, s.h]); if (doc!.paper && doc!.paper.toUpperCase() !== "#FFFFFF") p.drawRectangle({ x: 0, y: 0, width: s.w, height: s.h, color: hex(doc!.paper) }); templateLines(doc!.template ?? "lined", s).forEach(([x1, y1, x2, y2, dot, col]) => dot ? p.drawCircle({ x: x1, y: s.h - y1, size: 0.8, color: rgb(0.75, 0.76, 0.8) }) : p.drawLine({ start: { x: x1, y: s.h - y1 }, end: { x: x2, y: s.h - y2 }, thickness: 0.5, color: col ? hex(col) : rgb(0.78, 0.8, 0.86) })); }
        }
        const font = await out.embedFont(StandardFonts.Helvetica);
        if (!pdf) out.getPages().forEach((p: any, i: number) => { for (const [x, y, text] of templateLabels(doc!.template ?? "lined", sizes[i])) p.drawText(text.replace(/ı/g, "i").replace(/ş/g, "s").replace(/ç/g, "c").replace(/Ç/g, "C").replace(/·/g, "-"), { x, y: sizes[i].h - y, size: 10, font, color: rgb(0.54, 0.56, 0.63) }); });
        if (bare) return await out.save();
        const bold = await out.embedFont(StandardFonts.HelveticaBold);
        const ascii = (s: string) => s.replace(/ı/g, "i").replace(/İ/g, "I").replace(/ş/g, "s").replace(/Ş/g, "S").replace(/ğ/g, "g").replace(/Ğ/g, "G").replace(/[^\x00-\xFF]/g, "?");
        const embedded = new Map<string, any>();
        let i = 0;
        for (const p of out.getPages()) {
          const h = p.getHeight();
          for (const im of ink.images[i] ?? []) {
            let e = embedded.get(im.src);
            if (!e) { const bytes = Uint8Array.from(atob(im.src.split(",")[1]), (ch) => ch.charCodeAt(0)); e = im.src.startsWith("data:image/png") ? await out.embedPng(bytes) : await out.embedJpg(bytes); embedded.set(im.src, e); }
            if (im.r) { const [ax, ay] = rotPt(im.x, im.y + im.h, im.x + im.w / 2, im.y + im.h / 2, im.r); p.drawImage(e, { x: ax, y: h - ay, width: im.w, height: im.h, rotate: degrees(-im.r) }); }
            else p.drawImage(e, { x: im.x, y: h - im.y - im.h, width: im.w, height: im.h });
          }
          for (const st of [...(ink.pages[i] ?? [])].filter((s) => visible(s) && s.t !== "tape").sort((a, b) => (a.t === "hl" ? 0 : 1) - (b.t === "hl" ? 0 : 1))) {
            const pts = st.pts; if (pts.length < 3) continue;
            let d = `M ${pts[0].toFixed(2)} ${pts[1].toFixed(2)}`;
            for (let j = 3; j < pts.length; j += 3) d += ` L ${pts[j].toFixed(2)} ${pts[j + 1].toFixed(2)}`;
            if (pts.length === 3) d += ` L ${(pts[0] + 0.1).toFixed(2)} ${pts[1].toFixed(2)}`;
            let avg = 0; for (let j = 2; j < pts.length; j += 3) avg += pts[j]; avg /= pts.length / 3;
            p.drawSvgPath(d, { x: 0, y: h, borderColor: hex(st.c), borderWidth: st.t === "hl" ? st.w : st.w * (0.55 + 0.9 * avg), borderOpacity: st.t === "hl" ? 0.35 : st.k === "pencil" ? 0.72 : 1, borderLineCap: st.sq ? LineCapStyle.Butt : LineCapStyle.Round });
          }
          for (const tb of ink.texts[i] ?? []) {
            if (tb.stamp) {
              // damgalar vektör olarak çizilir (simge yazı tipine güvenme); 0..1 kutusunda yol
              const v = STAMP_PATHS[tb.text], S = tb.s * 0.9, ox = tb.x + tb.s * 0.05, oy = h - tb.y - tb.s * 0.1;
              const circled = "①②③".indexOf(tb.text);
              if (v) p.drawSvgPath(v[0], { x: ox, y: oy, scale: S, ...(v[1] ? { color: hex(tb.c) } : { borderColor: hex(tb.c), borderWidth: Math.max(1.2, tb.s * 0.11) / S, borderLineCap: LineCapStyle.Round }) });
              else if (circled >= 0) { p.drawCircle({ x: ox + S / 2, y: oy - S / 2, size: S / 2, borderColor: hex(tb.c), borderWidth: tb.s * 0.07 }); p.drawText(String(circled + 1), { x: ox + S / 2 - bold.widthOfTextAtSize(String(circled + 1), S * 0.62) / 2, y: oy - S * 0.72, size: S * 0.62, font: bold, color: hex(tb.c) }); }
              else p.drawText(ascii(tb.text), { x: tb.x, y: h - tb.y - tb.s * 0.85, size: tb.s, font: bold, color: hex(tb.c) });
              continue;
            }
            const cx = tb.x + textW(tb) / 2, cy = tb.y + textH(tb) / 2, r = tb.r ?? 0;
            if (tb.bg) { const [ax, ay] = rotPt(tb.x - 4, tb.y + textH(tb) - 1, cx, cy, r); p.drawRectangle({ x: ax, y: h - ay, width: textW(tb) + 8, height: textH(tb) + 2, color: hex(tb.bg), rotate: degrees(-r) }); }
            tb.text.split("\n").forEach((l, j) => { const [ox, oy] = rotPt(tb.x, tb.y + tb.s * (j * 1.25 + 0.85), cx, cy, r); p.drawText(ascii(l), { x: ox, y: h - oy, size: tb.s, font: tb.b ? bold : font, color: hex(tb.c), rotate: degrees(-r) }); });
          }
          i++;
        }
        if (keep) for (let j = sizes.length - 1; j >= 0; j--) if (!keep(j)) out.removePage(j);
        const bytes = await out.save();
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        if (win) { win.location.href = url; return; }
        const a = document.createElement("a");
        a.href = url;
        a.download = `${doc!.title} (notlu${keep ? ", seçili sayfalar" : ""}).pdf`; a.click();
        toast("Notlu PDF indirildi");
      }

      paintTools();
      // okuma modu (Android readingMode): araçlar gizli, her şey kaydırır
      function applyReading() {
        root.classList.toggle("reading", !!prefs.reading && !side);
        if (prefs.reading && !side) { tool = "hand"; if (sel) { const sp = sel.page; sel = null; drawInk(sp); } }
        else if (!side) tool = prefs.tool;
        paintTools();
      }
      if (prefs.reading) applyReading();
      // sağ kenarda sayfa kaydırıcı (Android: hızlı sayfa geçişi)
      const slider = root.querySelector<HTMLInputElement>("#pslide");
      slider?.addEventListener("input", () => { goPage(Number(slider.value) - 1); slider.title = `Sayfa ${slider.value}`; });
      addEventListener("scroll", () => { if (slider && document.activeElement !== slider) slider.value = String(currentPage() + 1); }, { passive: true });
      // ekran açık kalır (Android FLAG_KEEP_SCREEN_ON)
      let lock: any = null;
      const wake = async () => { try { if (document.visibilityState === "visible" && root.isConnected) lock = await (navigator as any).wakeLock?.request("screen"); } catch { /* izin yok */ } };
      wake(); document.addEventListener("visibilitychange", wake);
      // çalışma süresi (Android: belge başına + günlük): etkileşim olan her dakika sayılır
      let lastAct = Date.now();
      const act = () => { lastAct = Date.now(); };
      root.addEventListener("pointerdown", act); addEventListener("scroll", act, { passive: true });
      const timeT = setInterval(() => {
        if (side || document.visibilityState !== "visible" || Date.now() - lastAct > 120_000 || !root.isConnected) return;
        const t = store.get<Record<string, Record<string, number>>>("studyTime", {}); const d = dayKey();
        (t[d] ??= {})[id] = (t[d][id] ?? 0) + 1; store.set("studyTime", t);
        const tot = store.get<Record<string, number>>("docTime", {}); tot[id] = (tot[id] ?? 0) + 1; store.set("docTime", tot);
        if (t[d][id] === 5) markActive(); // Android: belgede 5 dk seriye sayılır
      }, 60_000);
      requestAnimationFrame(() => {
        if (isCanvas) { const v = store.get<Record<string, { z: number; x: number; y: number }>>("canvasView", {})[id]; if (v) zoom = Math.max(minZ(), Math.min(4, v.z)); layout(); if (v) { scrollTo(0, v.y); pagesEl.scrollLeft = v.x; } fitRegion(0, true); renderBg(0); drawInk(0); onScroll(); return; }
        layout(); if (startPage > 0) goPage(startPage); onScroll();
        const pend = store.get<string>("pendingSide", ""); if (pend && !side) { store.del("pendingSide"); if (innerWidth >= 840) openSide(pend); }
      });
      const ro = new ResizeObserver(() => { rendered.clear(); layout(); }); ro.observe(pagesEl);
      // sayfadan çıkınca dinleyicileri bırak
      /** Kütüphane kapağı: ilk sayfanın görüntüsü + notlar (Android "kapakta notlar"). */
      const saveThumb = () => {
        const el = pageEls()[0]; if (!el) return;
        const bg = el.querySelector<HTMLCanvasElement>(".bg")!, ic = el.querySelector<HTMLCanvasElement>(".ink")!;
        if (!bg.width || !ic.width) return;
        const W = 240, H = Math.round((W * sizes[0].h) / sizes[0].w);
        const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!;
        x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(bg, 0, 0, W, H); x.drawImage(ic, 0, 0, W, H);
        try { files.set("thumb:" + id, c.toDataURL("image/jpeg", 0.7)); } catch { /* */ }
      };
      const off = () => { clearInterval(timeT); document.removeEventListener("visibilitychange", wake); lock?.release?.().catch(() => {}); closeSide(); if (!side) saveThumb(); closeRing(); removeEventListener("scroll", onScroll); removeEventListener("scroll", onCanvasScroll); removeEventListener("keydown", keys); ro.disconnect(); io?.disconnect(); clearTimeout(saveT); saveNow(); rec?.stop(); removeEventListener("hashchange", off); };
      addEventListener("hashchange", off);
    },
  };
}

// ---------- defter şablonları ----------
type TLine = [number, number, number, number, boolean?, string?];
function templateLines(t: Template, s: PageSize): TLine[] {
  const L: TLine[] = [];
  const MM = 72 / 25.4;
  if (t === "mm") { for (let i = 0; 36 + i * MM <= s.h - 36; i++) L.push([36, 36 + i * MM, s.w - 36, 36 + i * MM, false, i % 10 === 0 ? "#E08A6B" : i % 5 === 0 ? "#F1B9A6" : "#F9DDD3"]); for (let i = 0; 36 + i * MM <= s.w - 36; i++) L.push([36 + i * MM, 36, 36 + i * MM, s.h - 36, false, i % 10 === 0 ? "#E08A6B" : i % 5 === 0 ? "#F1B9A6" : "#F9DDD3"]); }
  if (t === "weekly") { const top = 60, bh = (s.h - top - 36) / 7; for (let i = 0; i <= 7; i++) L.push([36, top + i * bh, s.w - 36, top + i * bh, false, "#AEB6CF"]); }
  if (t === "vocab") { L.push([36, 96, s.w - 36, 96, false, "#9AA6D8"], [s.w * 0.42, 72, s.w * 0.42, s.h - 36, false, "#9AA6D8"]); for (let y = 120; y < s.h - 36; y += 24) L.push([36, y, s.w - 36, y]); }
  if (t === "music") for (let y = 72; y + 32 < s.h - 36; y += 64) for (let j = 0; j < 5; j++) L.push([36, y + j * 8, s.w - 36, y + j * 8, false, "#9CA3AF"]);
  if (t === "iso") { const dx = 18, dy = dx * Math.sqrt(3) / 2; for (let r = 0, y = 36; y <= s.h - 36; r++, y += dy) for (let x = 36 + (r % 2 ? dx / 2 : 0); x <= s.w - 36; x += dx) L.push([x, y, x, y, true]); }
  if (t === "lined") for (let y = 72; y < s.h - 36; y += 24) L.push([36, y, s.w - 36, y]);
  if (t === "grid") { for (let y = 36; y <= s.h - 36; y += 18) L.push([36, y, s.w - 36, y]); for (let x = 36; x <= s.w - 36; x += 18) L.push([x, 36, x, s.h - 36]); }
  if (t === "dotted") for (let y = 36; y <= s.h - 36; y += 18) for (let x = 36; x <= s.w - 36; x += 18) L.push([x, y, x, y, true]);
  if (t === "cornell") { L.push([36, 96, s.w - 36, 96], [170, 96, 170, s.h - 150], [36, s.h - 150, s.w - 36, s.h - 150]); for (let y = 120; y < s.h - 150; y += 24) L.push([170, y, s.w - 36, y]); }
  return L;
}
const WEEK = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
function templateLabels(t: Template, s: PageSize): [number, number, string][] {
  if (t === "weekly") { const top = 60, bh = (s.h - top - 36) / 7; return WEEK.map((d, i) => [40, top + i * bh + 14, d] as [number, number, string]); }
  if (t === "vocab") return [[40, 88, "Kelime / ifade"], [s.w * 0.42 + 6, 88, "Anlamı · örnek cümle"]];
  return [];
}
function drawTemplate(ctx: CanvasRenderingContext2D, t: Template, s: PageSize, k: number, paper = "#FFFFFF", clip?: [number, number, number, number]) {
  const dark = parseInt(paper.slice(1, 3), 16) < 90;
  ctx.fillStyle = paper; ctx.fillRect(0, 0, s.w * k, s.h * k);
  for (const [x1, y1, x2, y2, dot, col] of templateLines(t, s)) {
    if (clip && (Math.max(x1, x2) < clip[0] - 2 || Math.min(x1, x2) > clip[2] + 2 || Math.max(y1, y2) < clip[1] - 2 || Math.min(y1, y2) > clip[3] + 2)) continue;
    if (dot) { ctx.fillStyle = dark ? "#4B5260" : "#BFC3CC"; ctx.beginPath(); ctx.arc(x1 * k, y1 * k, 0.9 * k, 0, 7); ctx.fill(); continue; }
    ctx.strokeStyle = dark ? "#3A404A" : col ?? (t === "cornell" && (x1 === 170 || y1 === 96 || y1 === s.h - 150) ? "#9AA6D8" : "#D5D9E3");
    ctx.lineWidth = Math.max(1, 0.6 * k); ctx.beginPath(); ctx.moveTo(x1 * k, y1 * k); ctx.lineTo(x2 * k, y2 * k); ctx.stroke();
  }
  ctx.fillStyle = dark ? "#6B7280" : "#8A90A0"; ctx.font = `600 ${10 * k}px system-ui, sans-serif`; ctx.textBaseline = "alphabetic";
  for (const [x, y, text] of templateLabels(t, s)) ctx.fillText(text, x * k, y * k);
}
