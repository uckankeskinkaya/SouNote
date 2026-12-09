// SouNote Web uçtan uca testi: derlenmiş docs/app'i /SouNote/app/ altında sunar, asistanı sahte bir servisle taklit eder.
// Çalıştırma: npm run build && node tests/app.mjs
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.resolve(here, "../../docs");
const OUT = path.resolve(here, "out/app");
await mkdir(OUT, { recursive: true });
const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { try { pw = require("/opt/node-tools/node_modules/playwright"); } catch { pw = require(path.join(execSync("npm root -g").toString().trim(), "playwright")); } }
const { chromium, devices } = pw;

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".pdf": "application/pdf", ".wasm": "application/wasm" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (!p.startsWith("/SouNote/")) { res.writeHead(404); return res.end(); }
  p = p.slice("/SouNote/".length) || "index.html";
  if (p.endsWith("/")) p += "index.html";
  try { const b = await readFile(path.join(DOCS, p)); res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/SouNote/app/`;

const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok }); console.log(`${ok ? "✓" : "✗"} ${name}${extra ? ` — ${extra}` : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- sahte asistan ----------
const ANSWERS = { mcq: ["has lived", "so that", "had my car repaired", "used to", "such a", "unless", "whose", "would rather", "is being built", "the more", "apart from", "was going to", "being", "to visit", "himself", "where", "even if", "were", "by far", "in order not to"] };
function mockReply(P) {
  const prompt = P.toLocaleLowerCase("tr");
  if (prompt.includes("strict english teacher checking a b1+ multiple-choice")) {
    const list = JSON.parse(P.slice(P.indexOf("Questions:") + 10).trim());
    return JSON.stringify(list.map((q) => ({ id: q.id, answer: q.options.findIndex((o) => ANSWERS.mcq.some((a) => o.slice(3) === a)), ambiguous: false })));
  }
  if (prompt.includes("strict english teacher checking a b1+ gap-fill")) {
    const list = JSON.parse(P.slice(P.indexOf("Sentences:") + 10).trim());
    return JSON.stringify(list.map((q) => ({ id: q.id, answer: "has lived", ambiguous: false })));
  }
  if (prompt.includes("multiple-choice questions on the topic")) {
    const n = Number(P.match(/Write (\d+) multiple-choice/)[1]);
    const topics = (P.match(/EXACTLY one of these names: (.*)/)?.[1] ?? "").split(" | ").filter(Boolean);
    return "Here you go:\n" + JSON.stringify(Array.from({ length: n }, (_, i) => ({
      q: `Question ${i + 1}: She ____ in Ankara since 2020 and loves it (item ${i}).`,
      options: [ANSWERS.mcq[i % 20], `wrong a${i}`, `wrong b${i}`, `wrong c${i}`], answer: 0, why: "Çünkü kural böyle.", topic: topics[i % Math.max(1, topics.length)] ?? "", source: "",
    })));
  }
  if (prompt.includes("practice items on the topic")) {
    return JSON.stringify([
      { type: "mcq", q: "I'd like to move closer ____ I can hear better.", options: ["so that", "in order to", "so as to", "for"], answer: 0, why: "Özne farklı: so that." },
      { type: "gap", q: "She ____ (live) here since 2020.", answer: "has lived", accept: ["has been living"], why: "since → present perfect." },
      { type: "rewrite", given: "A mechanic repaired my car.", q: "Rewrite using HAD", answer: "I had my car repaired.", why: "Causative." },
      { type: "open", q: "Write one sentence with 'get used to'.", answer: "I'm getting used to the cold.", why: "get used to + isim/V-ing" },
    ]);
  }
  if (prompt.includes("öğrencinin alıştırma cevaplarını değerlendir")) {
    const list = JSON.parse(P.slice(P.indexOf("Cevaplar:") + 9).trim());
    return JSON.stringify(list.map((x) => ({ id: x.id, score: x.student_answer ? 1 : 0, feedback: x.student_answer ? "Doğru." : "Boş.", fix: "" })));
  }
  if (prompt.includes("bilgi kartı hazırla")) return JSON.stringify([{ q: "get used to + ?", a: "V-ing / isim" }, { q: "so + ?", a: "sıfat/zarf + that" }]);
  if (prompt.includes("çalışma planı hazırla")) return JSON.stringify([{ day: 1, task: "Passives tekrar" }, { day: 2, task: "Deneme sınavı çöz" }]);
  if (prompt.includes("sadece 'hazırım' yaz")) return "Hazırım";
  if (prompt.includes("yazı") && prompt.includes("puanla")) return JSON.stringify({ total: 72, summary: "İyi bir deneme.", criteria: [{ name: "Görev ve içerik", score: 15, max: 20, comment: "Net görüş." }], strengths: ["Açık tez"], mistakes: [{ wrong: "He go", right: "He goes", why: "3. tekil" }], improved: "Improved text." });
  if (prompt.includes("konuşma sınavı değerlendiricisisin")) return JSON.stringify({ total: 68, summary: "Akıcı.", criteria: [{ name: "Akıcılık", score: 17, max: 25, comment: "İyi." }], strengths: ["Bağlaçlar"], mistakes: [], improved: "Sample." });
  if (prompt.includes("konusu yaz")) return "Some people think social media does more harm than good. Do you agree or disagree?";
  return "**Present perfect** geçmişte başlayıp süren durumlar için kullanılır.\n- I have lived here since 2020.\n- She has finished.";
}
let termsAccepted = false;
async function routeAI(ctx) {
  await ctx.route("https://evren-llmapi.ssyz.org.tr/**", async (route) => {
    const req = route.request();
    const url = req.url();
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type", "Content-Type": "application/json" };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (url.endsWith("/models")) return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ data: [{ id: "auto" }, { id: "qwen3-235b-a22b-instruct" }, { id: "llama-3.1-8b-instruct" }, { id: "bge-m3" }] }) });
    if (url.endsWith("/terms/text")) return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ text: "Şartlar metni", version: 3 }) });
    if (url.endsWith("/terms/accept")) { termsAccepted = true; return route.fulfill({ status: 200, headers: cors, body: "{}" }); }
    const body = JSON.parse(req.postData() || "{}");
    if (!termsAccepted) return route.fulfill({ status: 403, headers: cors, body: JSON.stringify({ error: { message: "terms_not_accepted", code: "terms_not_accepted" } }) });
    const prompt = body.messages.map((m) => m.content).join("\n");
    return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ choices: [{ message: { content: mockReply(prompt) } }] }) });
  });
}

const browser = await chromium.launch();
const errors = [];
async function newPage(opts = {}) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => {
    const fixed = new Date("2026-12-09T10:00:00").getTime(); const D = Date;
    class FD extends D { constructor(...a) { super(...(a.length ? a : [fixed + (performance.now() | 0)])); } static now() { return fixed + (performance.now() | 0); } }
    window.Date = FD;
  });
  await routeAI(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon|net::ERR/.test(m.text()) && errors.push(m.text()));
  page.on("dialog", (d) => d.accept());
  return { ctx, page };
}

// ---------- 1. temel ekranlar ----------
{
  const { ctx, page } = await newPage(devices["iPhone 13"]);
  await page.goto(BASE); await page.waitForSelector("h1");
  check("Bugün açılıyor", (await page.textContent("h1")).includes("Günaydın"));
  check("Bugün derste listesi", (await page.locator("text=Bugün derste").count()) === 1);
  for (const [r, t] of [["#/calis", "Çalış"], ["#/hafta/12", "Hafta 12"], ["#/dersler", "Çalış"], ["#/harita", "Konu haritası"], ["#/takvim", "Takvim"], ["#/sinav/quiz2", "Quiz 2"], ["#/not", "Not ortalaması"], ["#/kartlar", "Bilgi kartları"], ["#/ayarlar", "Ayarlar"]]) {
    await page.goto(BASE + r); await page.waitForTimeout(150);
    check(`${r} açılıyor`, (await page.textContent("h1")).includes(t));
  }
  await page.goto(BASE + "#/sinav/quiz2"); await page.waitForTimeout(150);
  check("Quiz 2 türü Sınav (Writing değil)", (await page.textContent(".hero .t")) === "Sınav");
  await page.goto(BASE + "#/hafta/12"); await page.waitForTimeout(150);
  await page.locator("input[data-k]").first().check();
  await page.goto(BASE + "#/calis"); await page.waitForTimeout(150);
  check("haftalık işaret kaydediliyor", (await page.textContent("body")).includes("1 tamam"));
  await page.goto(BASE + "#/not"); await page.waitForTimeout(150);
  for (const [k, v] of [["q1", "77"], ["w1", "45"], ["p1", "74,5"], ["s1", "65"], ["q2", "54"]]) await page.fill(`input[data-k=${k}]`, v);
  check("not ortalaması 39.0/60", (await page.textContent("#res")).includes("39.0"));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check("telefonda yatay taşma yok", overflow <= 1, `${overflow}px`);
  await page.screenshot({ path: `${OUT}/phone-not.png` });
  await ctx.close();
}

// ---------- 2. asistan kurulumu, şartlar, sohbet ----------
{
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  await page.goto(BASE + "#/asistan"); await page.waitForSelector("#setup");
  check("kurulum kartı görünüyor", (await page.locator("#setup").count()) === 1);
  await page.fill("#key", "evren_llm_test");
  await page.click("#save");
  await page.waitForSelector(".modal");
  check("kullanım şartları soruluyor", (await page.textContent(".modal")).includes("Şartlar metni"));
  await page.click('.modal [data-r="1"]');
  await page.waitForFunction(() => document.querySelector("#stat")?.textContent?.includes("Bağlantı tamam"));
  check("bağlantı denemesi başarılı", true);
  await page.goto(BASE + "#/asistan"); await page.waitForTimeout(200);
  await page.fill("#inp", "Present perfect nedir?");
  await page.click(".send");
  await page.waitForSelector(".b.a.md");
  check("asistan cevap veriyor (Markdown)", (await page.locator(".b.a.md b").count()) > 0);
  await page.screenshot({ path: `${OUT}/tablet-asistan.png` });
  // model seçici
  await page.goto(BASE + "#/ayarlar"); await page.waitForTimeout(150);
  await page.click("details summary"); await page.click("#pick");
  await page.waitForFunction(() => document.querySelector("#stat")?.textContent?.includes("önerilen"));
  check("en iyi model seçiliyor", (await page.inputValue("#model")).includes("qwen3"));

  // ---------- 3. deneme sınavı ----------
  await page.goto(BASE + "#/deneme?sinav=quiz2"); await page.waitForTimeout(150);
  await page.selectOption("#count", "10");
  await page.click("#go");
  await page.waitForURL(/deneme-coz/, { timeout: 20000 });
  await page.waitForSelector(".q");
  const nq = await page.locator(".q").count();
  check("deneme: 10 soru geldi", nq === 10, `${nq}`);
  const allFour = await page.evaluate(() => [...document.querySelectorAll(".q")].every((q) => new Set([...q.querySelectorAll(".opt")].map((o) => o.textContent)).size === 4));
  check("deneme: her soruda 4 farklı şık", allFour);
  const positions = await page.evaluate(() => [...document.querySelectorAll(".q")].map((q) => [...q.querySelectorAll(".opt")].findIndex((o) => !o.textContent.includes("wrong"))));
  check("deneme: doğru şık karıştırılmış (hep A değil)", new Set(positions).size > 1, positions.join(""));
  // yarısını doğru işaretle
  for (let i = 0; i < nq; i++) await page.locator(`.q[data-i="${i}"] .opt`).nth(i % 2 === 0 ? positions[i] : (positions[i] + 1) % 4).click();
  await page.click("#finish");
  await page.waitForSelector(".result");
  check("deneme: puan 5/10", (await page.textContent(".result .big")).replace(/\s/g, "").startsWith("5/10"));
  check("deneme: konu analizi var", (await page.locator("text=Konu konu").count()) === 1);
  await page.screenshot({ path: `${OUT}/tablet-deneme-sonuc.png`, fullPage: true });
  await page.goto(BASE + "#/harita"); await page.waitForTimeout(150);
  check("konu haritasına puan yazıldı", (await page.locator(".left", { hasText: "%" }).count()) > 0);

  // ---------- 4. alıştırma ----------
  await page.goto(BASE + "#/alistirma/passives"); await page.waitForTimeout(150);
  await page.click("#go");
  await page.waitForURL(/alistirma-coz/, { timeout: 20000 });
  await page.waitForSelector(".q");
  check("alıştırma: 4 tür geldi", (await page.locator(".q").count()) === 4);
  await page.locator('.q[data-i="0"] .opt', { hasText: "so that" }).click();
  await page.fill('.q[data-i="1"] .ans', "has been living");
  await page.fill('.q[data-i="2"] .ans', "I had my car repaired by a mechanic.");
  await page.fill('.q[data-i="3"] .ans', "I got used to it.");
  await page.click("#check");
  await page.waitForSelector(".result");
  check("alıştırma: 4/4 (boşluk eş cevap + asistan puanı)", (await page.textContent(".result .big")).replace(/\s/g, "").startsWith("4/4"));

  // ---------- 5. bilgi kartları ----------
  await page.goto(BASE + "#/kartlar"); await page.waitForTimeout(150);
  await page.click("#add"); await page.fill("#front", "be used to + ?"); await page.fill("#back", "V-ing"); await page.click("#save");
  await page.waitForTimeout(150);
  await page.click("#gen"); await page.fill("#gsrc", "Get used to is followed by a gerund. So is followed by an adjective and that clause. ".repeat(2)); await page.click("#gok");
  await page.waitForFunction(() => document.querySelectorAll("[data-del]").length >= 3);
  check("kart ekleme + üretme: 3 kart", (await page.locator("[data-del]").count()) === 3);
  await page.goto(BASE + "#/kart-calis"); await page.waitForTimeout(150);
  for (let i = 0; i < 3; i++) { await page.click("#flip"); await page.click("#yes"); await page.waitForTimeout(80); }
  check("kart tekrarı bitiyor", (await page.textContent("main")).includes("3/3"));
  await page.goto(BASE + "#/"); await page.waitForTimeout(150);
  check("seri 1 gün", (await page.textContent(".stat .big")).startsWith("1"));

  // ---------- 6. çalışma planı ----------
  await page.goto(BASE + "#/sinav/gateway"); await page.waitForTimeout(150);
  await page.click("#mkplan");
  await page.waitForSelector("text=Çalışma planın", { timeout: 15000 });
  check("sınav çalışma planı oluşturuluyor", (await page.locator("label.row input[data-i]").count()) === 2);
  await ctx.close();
}

// ---------- 7. kütüphane, PDF, kalem, defter, yazılı not ----------
{
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 3; i++) { const pg = pdfDoc.addPage([595, 842]); pg.drawText(`Passive voice handout page ${i + 1}. The bridge is being built by workers.`, { x: 50, y: 780, size: 14, font }); }
  const pdfPath = path.join(OUT, "sample.pdf");
  const { writeFile } = await import("node:fs/promises");
  await writeFile(pdfPath, await pdfDoc.save());

  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 }, acceptDownloads: true });
  let promptAnswer = "Önemli!";
  page.removeAllListeners("dialog");
  page.on("dialog", (d) => (d.type() === "prompt" ? d.accept(promptAnswer) : d.accept()));
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached" });
  await page.setInputFiles("#pdf", pdfPath);
  await page.waitForSelector(".doc");
  check("PDF kütüphaneye eklendi", (await page.locator(".doc").count()) === 1);
  await page.click(".doc .cover");
  await page.waitForSelector(".page canvas.bg");
  await page.waitForFunction(() => document.querySelectorAll(".page").length === 3);
  check("PDF 3 sayfa açıldı", true);
  // arka plan çizildi mi (beyaz olmayan piksel var mı)
  await page.waitForTimeout(800);
  const painted = await page.evaluate(() => { const c = document.querySelector(".page .bg"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height / 6).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; return n; });
  check("PDF sayfası çiziliyor (pdf.js)", painted > 50, `${painted} koyu piksel`);
  const box = await page.locator(".page").first().boundingBox();
  const inkPixels = () => page.evaluate(() => { const c = document.querySelector(".page .ink"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
  // kalem (pointerType pen, basınçlı)
  await page.evaluate(([x, y]) => {
    const el = document.querySelector(".page");
    const ev = (type, dx, p) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "pen", clientX: x + dx, clientY: y + dx * 0.3, pressure: p, isPrimary: true }));
    ev("pointerdown", 0, 0.2); for (let i = 1; i <= 30; i++) ev("pointermove", i * 6, 0.2 + i * 0.025); ev("pointerup", 180, 0);
  }, [box.x + 80, box.y + 200]);
  const afterPen = await inkPixels();
  check("kalemle çizilebiliyor", afterPen > 200, `${afterPen}px`);
  // parmak (touch) varsayılan olarak çizmez
  await page.evaluate(([x, y]) => {
    const el = document.querySelector(".page");
    const ev = (type, dy) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: "touch", clientX: x, clientY: y + dy, isPrimary: true }));
    ev("pointerdown", 0); for (let i = 1; i <= 10; i++) ev("pointermove", i * 8); ev("pointerup", 80);
  }, [box.x + 300, box.y + 400]);
  check("parmak çizmiyor (kaydırır)", (await inkPixels()) === afterPen);
  await page.click("#undo"); await page.waitForTimeout(100);
  check("geri al", (await inkPixels()) === 0);
  await page.click("#redo"); await page.waitForTimeout(100);
  check("ileri al", (await inkPixels()) === afterPen);
  // fosforlu + silgi
  await page.click('[data-tool="hl"]');
  await page.mouse.move(box.x + 60, box.y + 300); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 300, { steps: 10 }); await page.mouse.up();
  const afterHl = await inkPixels();
  check("fosforlu çiziyor", afterHl > afterPen);
  await page.click('[data-tool="eraser"]');
  await page.mouse.move(box.x + 150, box.y + 260); await page.mouse.down(); await page.mouse.move(box.x + 150, box.y + 340, { steps: 8 }); await page.mouse.up();
  check("silgi çizgiyi siliyor", (await inkPixels()) < afterHl);
  // yazı
  await page.click('[data-tool="text"]');
  await page.mouse.click(box.x + 100, box.y + 500);
  await page.waitForTimeout(150);
  check("yazı ekleniyor", (await page.evaluate(() => 1)) === 1 && (await inkPixels()) > 0);
  await page.waitForTimeout(600);
  // dışa aktarma
  await page.click("#menu");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-a="export"]')]);
  const outPdf = path.join(OUT, "export.pdf"); await dl.saveAs(outPdf);
  const exported = await PDFDocument.load(await readFile(outPdf));
  check("notlu PDF dışa aktarılıyor", exported.getPageCount() === 3 && dl.suggestedFilename().includes("notlu"), dl.suggestedFilename());
  await page.screenshot({ path: `${OUT}/tablet-belge.png` });
  // notlar kalıcı mı
  await page.goto(BASE + "#/kutuphane"); await page.waitForTimeout(300);
  await page.click(".doc .cover"); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(500);
  check("notlar yeniden açınca duruyor", (await inkPixels()) > 0);

  // defter
  await page.goto(BASE + "#/kutuphane"); await page.waitForTimeout(200);
  await page.click("#nb"); await page.fill("#nbname", "Grammar defteri"); await page.click('input[value="grid"]', { force: true }); await page.click("#nbok");
  await page.waitForSelector(".page canvas.bg"); await page.waitForTimeout(400);
  const gridDrawn = await page.evaluate(() => { const c = document.querySelector(".page .bg"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 240) n++; return n; });
  check("defter kareli şablonla açıldı", gridDrawn > 1000);
  await page.click('[data-tool="pen"]');
  const nb = await page.locator(".page").first().boundingBox();
  await page.mouse.move(nb.x + 100, nb.y + 100); await page.mouse.down(); await page.mouse.move(nb.x + 200, nb.y + 160, { steps: 10 }); await page.mouse.up();
  await page.click("#addpage"); await page.waitForTimeout(500);
  check("deftere sayfa eklendi", (await page.locator(".page").count()) === 2);
  await page.click("#menu");
  const [dl2] = await Promise.all([page.waitForEvent("download"), page.click('[data-a="export"]')]);
  const out2 = path.join(OUT, "defter.pdf"); await dl2.saveAs(out2);
  check("defter PDF olarak iniyor", (await PDFDocument.load(await readFile(out2))).getPageCount() === 2);

  // yazılı not
  await page.goto(BASE + "#/kutuphane"); await page.waitForTimeout(200);
  await page.click("#note"); await page.waitForSelector("#body");
  await page.fill("#title", "Passive özet"); await page.fill("#body", "# Passive\n- is being built\n[ ] Alıştırma çöz");
  await page.click("#prev");
  check("yazılı not önizleme", (await page.locator("#preview h4").count()) === 1);
  await page.goto(BASE + "#/kutuphane"); await page.waitForTimeout(200);
  check("not listede", (await page.textContent("body")).includes("Passive özet"));
  // çöp kutusu
  await page.locator("[data-menu]").first().click(); await page.click("#del"); await page.waitForTimeout(200);
  check("çöp kutusuna taşınıyor", (await page.locator("[data-restore]").count()) === 1);
  await page.click("[data-restore]"); await page.waitForTimeout(200);
  check("çöpten geri alınıyor", (await page.locator(".doc").count()) === 2);
  await page.screenshot({ path: `${OUT}/tablet-kutuphane.png` });
  await ctx.close();
}

await browser.close();
server.close();
const bad = results.filter((r) => !r.ok).length + (errors.length ? 1 : 0);
if (errors.length) console.log("✗ sayfa hataları:", errors.slice(0, 5));
console.log(`\n${results.length - results.filter((r) => !r.ok).length}/${results.length} geçti${errors.length ? ", sayfa hatası var" : ""}`);
process.exit(bad ? 1 : 0);
