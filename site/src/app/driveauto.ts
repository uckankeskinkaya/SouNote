// "Yeni gelenler" (Android DriveAuto): Drive ders klasöründe olup katalogda olmayan dosyalar.
// Tarayıcı Drive'ı CORS yüzünden okuyamıyor; liste CI'da (scripts/drive-auto.mjs) üretilip drive-auto.json olarak yayınlanır.
import type { Catalog, Topic } from "./core";

export interface DriveWeek { week: number; name: string; files: { id: string; name: string }[] }
export const COURSE_ID = "auto";

const ENTRY = /<div class="flip-entry" id="entry-([A-Za-z0-9_-]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g;
const unescape = (s: string) => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** embeddedfolderview HTML'inden dosya ve klasörler. */
export function parseFolder(html: string) {
  return [...html.matchAll(ENTRY)].map((m) => ({ id: m[1], name: unescape(m[3]).trim(), folder: m[2].includes("/drive/folders/") }));
}
export const weekOf = (name: string) => Number(/hafta\s*0*(\d{1,2})/i.exec(name)?.[1] ?? 0);

export function kindOf(name: string): string | null {
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  return ({ pdf: "pdf", pptx: "pptx", ppt: "pptx", docx: "docx", doc: "docx", mp3: "audio", m4a: "audio", wav: "audio", ogg: "audio", mpeg: "audio", mpga: "audio", mp4: "video", mov: "video", webm: "video", mkv: "video", html: "html", htm: "html", png: "image", jpg: "image", jpeg: "image" } as Record<string, string>)[ext] ?? null;
}
const baseName = (n: string) => (n.includes(".") ? n.slice(0, n.lastIndexOf(".")) : n);
const cleanTitle = (s: string) => s.replace(/\s*\(\d+\)\s*$/, "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
const normTitle = (s: string) => cleanTitle(s).toLowerCase().replace(/[^a-z0-9ğüşıöç]+/g, "");
const idOf = (url?: string) => /\/d\/([A-Za-z0-9_-]+)/.exec(url ?? "")?.[1] ?? /[?&]id=([A-Za-z0-9_-]+)/.exec(url ?? "")?.[1];

/** Katalogda olmayan Drive dosyalarını "Yeni gelenler" dersi olarak ekler (Android DriveAuto.merge ile aynı kurallar). */
export function mergeDriveAuto(c: Catalog, weeks: DriveWeek[]): Catalog {
  if (!weeks?.length) return c;
  const all = c.courses.filter((x) => x.id !== COURSE_ID).flatMap((x) => x.topics.flatMap((t) => t.resources));
  const known = new Set(all.map((r) => idOf(r.url)).filter(Boolean));
  const knownTitles = new Map(all.map((r) => [normTitle(r.title), r.kind]));
  const topics: Topic[] = [];
  for (const w of [...weeks].sort((a, b) => (a.week || 999) - (b.week || 999))) {
    const fresh = w.files.filter((f) => !known.has(f.id) && kindOf(f.name));
    const groups = new Map<string, typeof fresh>();
    for (const f of fresh) { const k = normTitle(baseName(f.name)); groups.set(k, [...(groups.get(k) ?? []), f]); }
    const picked = [...groups].flatMap(([title, g]) => {
      const best = [...g].sort((a, b) => (kindOf(a.name) === "pdf" ? 0 : 1) - (kindOf(b.name) === "pdf" ? 0 : 1))[0];
      const kind = kindOf(best.name)!; const k = knownTitles.get(title);
      if (k !== undefined && !(kind === "pdf" && k !== "pdf")) return [];
      return [{ title: cleanTitle(baseName(best.name)) + (k !== undefined && kind === "pdf" ? " (PDF)" : ""), id: best.id, kind }];
    }).sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase()));
    if (!picked.length) continue;
    topics.push({ id: `auto-w${w.week}`, name: w.week > 0 ? `Hafta ${w.week}` : w.name, resources: picked.map((p, i) => ({ title: p.title, url: `https://drive.google.com/file/d/${p.id}/view`, kind: p.kind, week: w.week, day: w.week > 0 ? 6 : 0, order: i })) });
  }
  if (!topics.length) return c;
  return { ...c, courses: [...c.courses.filter((x) => x.id !== COURSE_ID), { id: COURSE_ID, name: "Yeni gelenler", color: "#5B7FD6", topics }] };
}
