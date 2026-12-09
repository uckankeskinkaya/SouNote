// .sounote paketi (Android SouNotePackage ile aynı biçim): zip = manifest.json + document.pdf + ink/
// ink/<sayfa>.bin Android InkStore ikili biçimi (SNP1, sürüm 6), ink/img/ resimler, layers.json, bookmarks.txt.
// Böylece telefondaki SouNote ile web arasında notlar iki yönlü taşınabilir. Ses kayıtları pakete girmez.

export interface PStroke { t: "pen" | "hl" | "tape"; c: string; w: number; pts: number[]; l?: number; k?: "ball" | "pencil"; sq?: boolean }
export interface PText { x: number; y: number; s: number; c: string; text: string; stamp?: boolean; b?: boolean; bg?: string; r?: number }
export interface PImg { x: number; y: number; w: number; h: number; src: string; r?: number }
export interface PInk { pages: Record<number, PStroke[]>; texts: Record<number, PText[]>; images: Record<number, PImg[]>; layers: { name: string; hidden: boolean }[]; active: number; bookmarks: number[] }
export interface Package { title: string; sha256: string; sender: string; pdf: Uint8Array; ink: PInk }

const MAGIC = 0x534e5031; // "SNP1"
const VERSION = 6;
const MAX_ENTRY = 200 * 1024 * 1024, MAX_TOTAL = 500 * 1024 * 1024;

// ---------- zip ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b: Uint8Array) { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }

/** Sıkıştırmasız (STORE) zip; Java ZipInputStream ve tüm zip araçları okur. */
export function zip(entries: [string, Uint8Array][]): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [], centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const nb = enc.encode(name), crc = crc32(data);
    const lh = new Uint8Array(30 + nb.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, nb.length, true); lh.set(nb, 30);
    const ch = new Uint8Array(46 + nb.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nb.length, true); cv.setUint32(42, offset, true); ch.set(nb, 46);
    locals.push(lh, data); centrals.push(ch); offset += lh.length + data.length;
  }
  const cdSize = centrals.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cdSize + 22); let p = 0;
  for (const part of [...locals, ...centrals, end]) { out.set(part, p); p += part.length; }
  return out;
}

async function inflateRaw(data: Uint8Array, size: number): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const out = new Uint8Array(await new Response(stream).arrayBuffer());
  if (out.length > MAX_ENTRY || (size && out.length !== size)) throw new Error("Paket bozuk");
  return out;
}

/** Zip'i okur (STORE ve DEFLATE); yolları ve boyutları denetler. */
export async function unzip(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let e = buf.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("Bu bir SouNote paketi değil");
  const count = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  const dec = new TextDecoder(), out = new Map<string, Uint8Array>(); let total = 0;
  for (let i = 0; i < count; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("Paket bozuk");
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl)).replace(/\\/g, "/");
    p += 46 + nl + xl + cl;
    if (name.endsWith("/")) continue;
    if (name.includes("..") || name.startsWith("/")) throw new Error("Paket bozuk");
    total += size; if (size > MAX_ENTRY || total > MAX_TOTAL) throw new Error("Paket çok büyük");
    const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
    const raw = buf.subarray(start, start + csize);
    out.set(name, method === 0 ? raw.slice() : method === 8 ? await inflateRaw(raw, size) : (() => { throw new Error("Desteklenmeyen sıkıştırma"); })());
  }
  return out;
}

// ---------- Java DataOutput / DataInput ----------
class Out {
  private b = new Uint8Array(1024); private v = new DataView(this.b.buffer); n = 0;
  private need(k: number) { if (this.n + k <= this.b.length) return; const nb = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); nb.set(this.b); this.b = nb; this.v = new DataView(nb.buffer); }
  byte(x: number) { this.need(1); this.v.setInt8(this.n, x); this.n += 1; }
  bool(x: boolean) { this.byte(x ? 1 : 0); }
  int(x: number) { this.need(4); this.v.setInt32(this.n, x | 0); this.n += 4; }
  float(x: number) { this.need(4); this.v.setFloat32(this.n, x); this.n += 4; }
  long(x: number) { this.need(8); this.v.setBigInt64(this.n, BigInt(Math.trunc(x))); this.n += 8; }
  bytes(x: Uint8Array) { this.need(x.length); this.b.set(x, this.n); this.n += x.length; }
  /** Java writeUTF: 2 bayt uzunluk + değiştirilmiş UTF-8 (UTF-16 birimi başına). */
  utf(s: string) {
    const parts: number[] = [];
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c >= 1 && c <= 0x7f) parts.push(c); else if (c <= 0x7ff) parts.push(0xc0 | (c >> 6), 0x80 | (c & 63)); else parts.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
    this.need(2); this.v.setUint16(this.n, parts.length); this.n += 2; this.bytes(Uint8Array.from(parts));
  }
  done() { return this.b.slice(0, this.n); }
}
class In {
  private v: DataView; p = 0;
  constructor(private b: Uint8Array) { this.v = new DataView(b.buffer, b.byteOffset, b.byteLength); }
  byte() { return this.v.getInt8(this.p++); }
  ubyte() { return this.v.getUint8(this.p++); }
  bool() { return this.byte() !== 0; }
  int() { const x = this.v.getInt32(this.p); this.p += 4; return x; }
  float() { const x = this.v.getFloat32(this.p); this.p += 4; return x; }
  long() { const x = Number(this.v.getBigInt64(this.p)); this.p += 8; return x; }
  bytes(n: number) { const x = this.b.subarray(this.p, this.p + n); this.p += n; return x; }
  utf() {
    const len = this.v.getUint16(this.p); this.p += 2; const end = this.p + len; let s = "";
    while (this.p < end) { const a = this.b[this.p++]; if (a < 0x80) s += String.fromCharCode(a); else if ((a & 0xe0) === 0xc0) s += String.fromCharCode(((a & 31) << 6) | (this.b[this.p++] & 63)); else { const b2 = this.b[this.p++], c2 = this.b[this.p++]; s += String.fromCharCode(((a & 15) << 12) | ((b2 & 63) << 6) | (c2 & 63)); } }
    return s;
  }
}

// ---------- renk ve araç eşlemesi ----------
// Android InkTool sırası: PEN, HIGHLIGHTER, PENCIL, BRUSH, CALLIGRAPHY, DASHED, TAPE, NEON, DOTTED
const argb = (hex: string) => (0xff000000 | parseInt(hex.slice(1, 7), 16)) | 0;
const toHex = (c: number) => "#" + ((c >>> 0) & 0xffffff).toString(16).padStart(6, "0").toUpperCase();
const textW = (t: PText) => t.s * Math.max(1, ...t.text.split("\n").map((l) => l.length)) * (t.stamp ? 1 : 0.55);

export function writePage(strokes: PStroke[], texts: PText[], images: { x: number; y: number; w: number; h: number; file: string; r?: number }[], stampBase: number): Uint8Array {
  const o = new Out();
  o.int(MAGIC); o.int(VERSION);
  o.int(strokes.length);
  for (const s of strokes) {
    o.byte(s.t === "hl" ? 1 : s.t === "tape" ? 6 : s.k === "pencil" ? 2 : 0);
    o.int(argb(s.c)); o.float(s.w); o.bool(s.t === "pen" && s.k !== "ball");
    o.int(s.pts.length); for (const f of s.pts) o.float(f);
    o.utf(""); o.long(0); o.byte(s.l ?? 0);
  }
  o.int(texts.length);
  texts.forEach((t, i) => {
    o.long(stampBase + i); o.float(t.x); o.float(t.y); o.float(textW(t) + 8); o.float(t.s); o.int(argb(t.c));
    const b = new TextEncoder().encode(t.text); o.int(b.length); o.bytes(b);
    o.bool(!!(t.stamp || t.b)); o.int(t.bg ? argb(t.bg) : 0); o.float(t.r ?? 0);
  });
  o.int(images.length);
  images.forEach((im, i) => { o.long(stampBase + 1000 + i); o.float(im.x); o.float(im.y); o.float(im.w); o.float(im.h); o.utf(im.file); o.float(im.r ?? 0); });
  return o.done();
}

export function readPage(b: Uint8Array): { strokes: (PStroke & { layerId: number })[]; texts: PText[]; images: { x: number; y: number; w: number; h: number; file: string; r?: number }[] } {
  const r = new In(b);
  if (r.int() !== MAGIC) throw new Error("Tanınmayan not dosyası");
  const ver = r.int(); if (ver > VERSION) throw new Error("Daha yeni sürümle kaydedilmiş");
  const strokes = Array.from({ length: r.int() }, () => {
    const tool = r.ubyte(), c = toHex(r.int()), w = r.float(), pressure = r.bool();
    const n = r.int(); const pts = Array.from({ length: n }, () => r.float());
    if (ver >= 5) { r.utf(); r.long(); }
    const layerId = ver >= 6 ? r.byte() : 0;
    const t: PStroke["t"] = tool === 1 ? "hl" : tool === 6 ? "tape" : "pen";
    const k = tool === 2 ? "pencil" as const : t === "pen" && !pressure ? "ball" as const : undefined;
    return { t, c, w, pts, layerId, ...(k ? { k } : {}) };
  });
  const texts = Array.from({ length: r.int() }, () => {
    r.long(); const x = r.float(), y = r.float(); r.float(); const s = r.float(), c = toHex(r.int());
    const text = new TextDecoder().decode(r.bytes(r.int()));
    let bold = false, bgI = 0, rot = 0; if (ver >= 3) { bold = r.bool(); bgI = r.int(); } if (ver >= 4) rot = r.float();
    const stamp = bold && text.length <= 2;
    return { x, y, s, c, text, ...(stamp ? { stamp: true } : bold ? { b: true } : {}), ...(bgI ? { bg: toHex(bgI) } : {}), ...(rot ? { r: rot } : {}) };
  });
  const images = ver < 2 ? [] : Array.from({ length: r.int() }, () => { r.long(); const im: { x: number; y: number; w: number; h: number; file: string; r?: number } = { x: r.float(), y: r.float(), w: r.float(), h: r.float(), file: r.utf() }; if (ver >= 4) { const a = r.float(); if (a) im.r = a; } return im; });
  return { strokes, texts, images };
}

export async function sha256(b: Uint8Array) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join(""); }

const dataUrlBytes = (src: string) => Uint8Array.from(atob(src.split(",")[1] ?? ""), (ch) => ch.charCodeAt(0));
const extOf = (src: string) => (src.startsWith("data:image/png") ? "png" : src.startsWith("data:image/webp") ? "webp" : "jpg");
function toDataUrl(b: Uint8Array, file: string) {
  const mime = /\.png$/i.test(file) ? "image/png" : /\.webp$/i.test(file) ? "image/webp" : "image/jpeg";
  let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(s)}`;
}

/** Paketi hazırlar (Android SouNotePackage.write ile aynı yerleşim). */
export async function buildPackage(title: string, pdf: Uint8Array, ink: PInk, sender = ""): Promise<Uint8Array> {
  const entries: [string, Uint8Array][] = [];
  const enc = new TextEncoder();
  entries.push(["manifest.json", enc.encode(JSON.stringify({ format: 1, app: "SouNote", title, created: Date.now(), pdfSha256: await sha256(pdf), sender }))]);
  entries.push(["document.pdf", pdf]);
  const imgFiles = new Map<string, string>();
  const pagesWithNotes = new Set([...Object.keys(ink.pages), ...Object.keys(ink.texts), ...Object.keys(ink.images)].map(Number));
  let base = Date.now();
  for (const p of [...pagesWithNotes].sort((a, b) => a - b)) {
    const strokes = ink.pages[p] ?? [], texts = ink.texts[p] ?? [];
    const images = (ink.images[p] ?? []).map((im) => {
      let file = imgFiles.get(im.src);
      if (!file) { file = `w${base}-${imgFiles.size}.${extOf(im.src)}`; imgFiles.set(im.src, file); entries.push([`ink/img/${file}`, dataUrlBytes(im.src)]); }
      return { x: im.x, y: im.y, w: im.w, h: im.h, file, ...(im.r ? { r: im.r } : {}) };
    });
    if (!strokes.length && !texts.length && !images.length) continue;
    entries.push([`ink/${p}.bin`, writePage(strokes, texts, images, base)]); base += 2000;
  }
  entries.push(["ink/layers.json", enc.encode(JSON.stringify({ layers: ink.layers.map((l, i) => ({ id: i, name: l.name, visible: !l.hidden })), active: ink.active }))]);
  if (ink.bookmarks.length) entries.push(["ink/bookmarks.txt", enc.encode([...ink.bookmarks].sort((a, b) => a - b).join(","))]);
  return zip(entries);
}

/** Paketi açar ve denetler (Android SouNotePackage.extract). */
export async function readPackage(buf: Uint8Array): Promise<Package> {
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error("Bu bir SouNote paketi değil");
  const files = await unzip(buf);
  const m = files.get("manifest.json"), pdf = files.get("document.pdf");
  if (!m || !pdf) throw new Error("Bu bir SouNote paketi değil");
  const man = JSON.parse(new TextDecoder().decode(m));
  if ((man.format ?? 0) > 1) throw new Error("Bu paket daha yeni bir SouNote sürümüyle hazırlanmış");
  if (new TextDecoder().decode(pdf.subarray(0, 5)) !== "%PDF-") throw new Error("Paketteki PDF bozuk");
  const ink: PInk = { pages: {}, texts: {}, images: {}, layers: [{ name: "Katman 1", hidden: false }], active: 0, bookmarks: [] };
  const lj = files.get("ink/layers.json");
  const ids = new Map<number, number>();
  if (lj) {
    try {
      const o = JSON.parse(new TextDecoder().decode(lj));
      const ls = (o.layers ?? []) as { id: number; name: string; visible: boolean }[];
      if (ls.length) { ink.layers = ls.slice(0, 5).map((l) => ({ name: String(l.name || "Katman"), hidden: l.visible === false })); ls.slice(0, 5).forEach((l, i) => ids.set(l.id, i)); ink.active = Math.max(0, ls.findIndex((l) => l.id === o.active)); }
    } catch { /* katmanlar okunamazsa tek katman */ }
  }
  const bm = files.get("ink/bookmarks.txt");
  if (bm) ink.bookmarks = new TextDecoder().decode(bm).split(",").map((x) => parseInt(x.trim(), 10)).filter((x) => Number.isFinite(x));
  for (const [name, data] of files) {
    const mm = /^ink\/(\d+)\.bin$/.exec(name); if (!mm) continue;
    const p = Number(mm[1]);
    try {
      const pg = readPage(data);
      if (pg.strokes.length) ink.pages[p] = pg.strokes.map(({ layerId, ...s }) => ({ ...s, l: ids.get(layerId) ?? 0 }));
      if (pg.texts.length) ink.texts[p] = pg.texts;
      const imgs = pg.images.map((im) => { const b = files.get(`ink/img/${im.file}`); return b ? { x: im.x, y: im.y, w: im.w, h: im.h, src: toDataUrl(b, im.file), ...(im.r ? { r: im.r } : {}) } : null; }).filter(Boolean) as PImg[];
      if (imgs.length) ink.images[p] = imgs;
    } catch { /* bozuk sayfa atlanır */ }
  }
  return { title: String(man.title || "Paylaşılan belge"), sha256: await sha256(pdf), sender: String(man.sender ?? "").trim(), pdf, ink };
}

/** Gelen notları mevcut belgenin notlarına birleştirir (Android vm.mergePackageInk): çizgiler yeni katmana, yazı/resim sayfaya. */
export function mergeInk(into: PInk, incoming: PInk, layerName: string): { layer: string; strokes: number } {
  let target = into.active;
  if (into.layers.length < 5) { into.layers.push({ name: layerName, hidden: false }); target = into.layers.length - 1; }
  let n = 0;
  for (const [p, list] of Object.entries(incoming.pages)) { (into.pages[Number(p)] ??= []).push(...list.map((s) => ({ ...s, l: target }))); n += list.length; }
  for (const [p, list] of Object.entries(incoming.texts)) (into.texts[Number(p)] ??= []).push(...list);
  for (const [p, list] of Object.entries(incoming.images)) (into.images[Number(p)] ??= []).push(...list);
  into.bookmarks = [...new Set([...into.bookmarks, ...incoming.bookmarks])];
  return { layer: into.layers[target].name, strokes: n };
}
