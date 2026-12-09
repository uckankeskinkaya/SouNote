// Drive ders klasörünü tarar (Android DriveAuto.refresh ile aynı): kökteki klasörler ve içindeki dosyalar.
// Çıktı: <hedef>/drive-auto.json { updated, weeks: [{ week, name, files: [{ id, name }] }] }. CI'da çalışır (tarayıcı CORS yüzünden okuyamaz).
import { writeFileSync } from "node:fs";
const ROOT = process.env.DRIVE_ROOT || "1f2chdgREDpdIpHoKh4I43oeBRC0tlo8q";
const out = process.argv[2] || "drive-auto.json";
const ENTRY = /<div class="flip-entry" id="entry-([A-Za-z0-9_-]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g;
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
async function list(id) {
  const r = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}`, { headers: { "User-Agent": "Mozilla/5.0 SouNote" } });
  if (!r.ok) throw new Error(`HTTP ${r.status} (${id})`);
  return [...(await r.text()).matchAll(ENTRY)].map((m) => ({ id: m[1], name: unescape(m[3]).trim(), folder: m[2].includes("/drive/folders/") }));
}
const folders = (await list(ROOT)).filter((e) => e.folder);
const weeks = [];
for (const f of folders) weeks.push({ week: Number(/hafta\s*0*(\d{1,2})/i.exec(f.name)?.[1] ?? 0), name: f.name, files: (await list(f.id)).filter((e) => !e.folder).map(({ id, name }) => ({ id, name })) });
if (!weeks.length) throw new Error("Klasör boş ya da okunamadı");
writeFileSync(out, JSON.stringify({ updated: new Date().toISOString(), weeks }));
console.log(`${weeks.length} klasör, ${weeks.reduce((a, w) => a + w.files.length, 0)} dosya → ${out}`);
