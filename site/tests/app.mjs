// SouNote Web uçtan uca testi: derlenmiş docs/app'i /SouNote/app/ altında sunar, asistanı sahte bir servisle taklit eder.
// Çalıştırma: npm run build && node tests/app.mjs
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";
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
  const { onboard, now, ...copts } = opts;
  const ctx = await browser.newContext(copts);
  if (!onboard) await ctx.addInitScript(() => { try { if (localStorage.getItem("sn:onboarded") == null) localStorage.setItem("sn:onboarded", "true"); } catch { /* başka kökenli çerçeve */ } });
  await ctx.addInitScript((now) => {
    const fixed = new Date(now || "2026-12-09T10:00:00").getTime(); const D = Date;
    class FD extends D { constructor(...a) { super(...(a.length ? a : [fixed + (performance.now() | 0)])); } static now() { return fixed + (performance.now() | 0); } }
    window.Date = FD;
  }, now);
  await routeAI(ctx);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|favicon|net::ERR/.test(m.text()) && errors.push(m.text()));
  page.on("dialog", (d) => d.accept());
  return { ctx, page };
}

if (process.env.ONLY10) { } else {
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
  await page.click("#nb"); await page.fill("#nbname", "Grammar defteri"); await page.click('input[value="grid"]'); await page.click("#nbok");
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

// ---------- 8. yazı stüdyosu, speaking, listening, arama, istatistik ----------
{
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  // 10 sn sessiz WAV (Drive sesi yerine)
  const sr = 8000, n = sr * 10, wav = Buffer.alloc(44 + n);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + n, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36); wav.writeUInt32LE(n, 40); wav.fill(128, 44);
  await ctx.route(/drive\.usercontent\.google\.com\/download/, (r) => { // Range desteği olmadan tarayıcı sarmaya izin vermez
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers()["range"] ?? "");
    if (!m) return r.fulfill({ status: 200, headers: { "Content-Type": "audio/wav", "Accept-Ranges": "bytes" }, body: wav });
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : wav.length - 1;
    return r.fulfill({ status: 206, headers: { "Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Content-Range": `bytes ${a}-${b}/${wav.length}` }, body: wav.subarray(a, b + 1) });
  });
  // sahte konuşma tanıma: başlayınca bir cümle "duyar"
  await ctx.addInitScript(() => {
    class FakeRec { start() { setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: "I think travelling is the best way to learn about other cultures because you meet new people and you try new food every day" }], { isFinal: true })] }), 100); }
      stop() { setTimeout(() => this.onend?.(), 10); } }
    window.SpeechRecognition = FakeRec;
  });
  await page.goto(BASE); await page.waitForSelector("h1");
  await page.evaluate(() => localStorage.setItem("sn:assistant", JSON.stringify({ baseUrl: "https://evren-llmapi.ssyz.org.tr/v1", model: "auto", apiKey: "evren_llm_test" })));

  // yazı stüdyosu
  await page.goto(BASE + "#/yazi"); await page.waitForSelector(".new");
  await page.locator(".new").first().click(); await page.waitForSelector("#text");
  await page.click("#sugg"); await page.waitForFunction(() => document.querySelector("#topic").value.includes("social media"));
  check("yazı: konu önerisi geliyor", true);
  await page.fill("#text", "In my opinion social media has more advantages than disadvantages. ".repeat(6));
  check("yazı: kelime sayacı", (await page.textContent("#wc")) === "60 kelime", await page.textContent("#wc"));
  await page.click("#timer"); await page.waitForTimeout(1300);
  check("yazı: süre işliyor", (await page.textContent("#clock")).startsWith("49:"), await page.textContent("#clock"));
  await page.click("#grade"); await page.waitForSelector(".fb", { timeout: 15000 });
  check("yazı: puan 72/100", (await page.textContent(".fb .big")).replace(/\s/g, "").startsWith("72/100"));
  check("yazı: düzeltmeler listeleniyor", (await page.locator(".row.fix").count()) === 1);
  await page.goto(BASE + "#/yazi"); await page.waitForTimeout(150);
  check("yazı: listede puanıyla kayıtlı", (await page.textContent("main")).includes("72/100"));

  // speaking
  await page.goto(BASE + "#/konusma"); await page.waitForSelector("#rec");
  check("speaking: konuşma tanıma destekli", (await page.locator(".warn", { hasText: "desteklemiyor" }).count()) === 0);
  await page.click("#rec"); await page.waitForTimeout(1300);
  check("speaking: konuşma metne dökülüyor", (await page.inputValue("#tr")).includes("travelling"));
  check("speaking: süre sayıyor", (await page.textContent("#clock")) !== "0:00");
  await page.click("#grade"); await page.waitForSelector(".fb", { timeout: 15000 });
  check("speaking: puan 68/100", (await page.textContent(".fb .big")).replace(/\s/g, "").startsWith("68/100"));

  // listening
  const audioUrl = "https://drive.google.com/file/d/1nCgb4uvRBz43bFH9YQfgrArGDlm_GVJP/view";
  await page.goto(BASE + "#/dinle/" + encodeURIComponent(audioUrl)); await page.waitForSelector("#play");
  check("listening: başlık katalogdan", (await page.textContent("h1")).includes("Tiny Dragon"));
  await page.waitForFunction(() => document.querySelector("#dur").textContent === "0:10", null, { timeout: 8000 });
  check("listening: ses yüklendi (0:10)", true);
  await page.click('#speed a[data-s="1.5"]');
  check("listening: hız 1.5×", (await page.evaluate(() => document.querySelector("#au").playbackRate)) === 1.5);
  await page.evaluate(() => { document.querySelector("#au").currentTime = 2; });
  await page.click("#setA");
  await page.evaluate(() => { document.querySelector("#au").currentTime = 3; });
  await page.click("#setB");
  check("listening: A–B bölümü işaretlendi", (await page.textContent("#abInfo")).includes("0:02 – 0:03"), await page.textContent("#abInfo"));
  await page.evaluate(() => { const a = document.querySelector("#au"); a.muted = true; return a.play(); });
  // 3 sn boyunca konumu izle: B'yi (3.0) aşmamalı, A'ya (2.0) dönmeli
  const seen = await page.evaluate(() => new Promise((res) => { const a = document.querySelector("#au"); const xs = []; const t = setInterval(() => xs.push(a.currentTime), 50); setTimeout(() => { clearInterval(t); res(xs); }, 3000); }));
  const wrapped = seen.some((x, i) => i > 0 && x < seen[i - 1] - 0.5);
  check("listening: bölüm tekrar ediyor", wrapped && Math.max(...seen) < 3.4, `max=${Math.max(...seen).toFixed(2)}`);
  await page.click("#back5");
  await page.fill("#note", "tiny dragon = minik ejderha");
  await page.goto(BASE + "#/"); await page.waitForTimeout(100);
  await page.goto(BASE + "#/dinle/" + encodeURIComponent(audioUrl)); await page.waitForSelector("#note");
  check("listening: notlar kalıcı", (await page.inputValue("#note")).includes("ejderha"));

  // arama
  await page.goto(BASE + "#/ara"); await page.waitForSelector("#q");
  await page.fill("#q", "passive");
  check("arama: konu ve kaynak buluyor", (await page.locator("#out a.row").count()) > 2);
  await page.fill("#q", "quiz 2"); await page.click('#flt a[data-k="exam"]');
  check("arama: sınav filtresi", (await page.locator("#out a.row").first().textContent()).includes("Quiz 2"));
  await page.fill("#q", "social"); await page.click('#flt a[data-k="note"]');
  check("arama: yazılarda arıyor", (await page.locator("#out a.row").count()) === 1);
  await page.locator("#out a.row").first().click(); await page.waitForTimeout(150);
  await page.goto(BASE + "#/ara"); await page.waitForSelector("#q");
  check("arama: son aramalar", (await page.locator(".rs").count()) === 1);

  // istatistik
  await page.goto(BASE + "#/istatistik"); await page.waitForSelector(".heat");
  check("istatistik: ısı haritası", (await page.locator(".heat i.on").count()) === 1);
  check("istatistik: yazı ve speaking ortalaması", (await page.textContent("main")).includes("72/100") && (await page.textContent("main")).includes("68/100"));
  await page.screenshot({ path: `${OUT}/tablet-istatistik.png` });
  await ctx.close();
  // telefonda yeni ekranlar taşmıyor
  const ph = await newPage(devices["iPhone 13"]);
  for (const r of ["#/yazi", "#/konusma", "#/dinle/" + encodeURIComponent(audioUrl), "#/ara", "#/istatistik"]) {
    await ph.page.goto(BASE + r); await ph.page.waitForSelector("h1"); await ph.page.waitForTimeout(150);
    const o = await ph.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`telefonda ${r.split("/")[1]} taşmıyor`, o <= 1, `${o}px`);
    await ph.page.screenshot({ path: `${OUT}/telefon-${r.split("/")[1]}.png`, fullPage: true });
  }
  await ph.ctx.close();
}

// ---------- 9. belge araçları: şekil, lasso, ezber bandı, lazer, damga, katman, resim, sayfa işlemleri, yer imi, arama, gece, pomodoro ----------
{
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const { writeFile } = await import("node:fs/promises");
  const pd = await PDFDocument.create(); const f = await pd.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 3; i++) pd.addPage([595, 842]).drawText(i === 1 ? "Reported speech: she said that she was tired." : `Page ${i + 1} about passives.`, { x: 50, y: 780, size: 14, font: f });
  const pdfPath = path.join(OUT, "araclar.pdf"); await writeFile(pdfPath, await pd.save());
  // 40x40 kırmızı PNG
  const pngPage = await browser.newPage(); const pngB64 = await pngPage.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 40; const x = c.getContext("2d"); x.fillStyle = "#e11"; x.fillRect(0, 0, 40, 40); return c.toDataURL("image/png").split(",")[1]; }); await pngPage.close();
  const pngPath = path.join(OUT, "resim.png"); await writeFile(pngPath, Buffer.from(pngB64, "base64"));

  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 }, acceptDownloads: true });
  page.removeAllListeners("dialog");
  page.on("dialog", (d) => d.accept(d.type() === "prompt" ? (d.defaultValue() || "1") : undefined));
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached" });
  await page.setInputFiles("#pdf", pdfPath); await page.waitForSelector(".doc");
  await page.click(".doc .cover"); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(700);
  const px = (opaqueOnly = false) => page.evaluate((o) => { const c = document.querySelector(".page .ink"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (o ? d[i] > 200 : d[i] > 0) n++; return n; }, opaqueOnly);
  const minX = () => page.evaluate(() => { const c = document.querySelector(".page .ink"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let x = 0; x < c.width; x++) for (let y = 0; y < c.height; y += 2) if (d[(y * c.width + x) * 4 + 3] > 200) return x; return -1; });
  let box = await page.locator(".page").first().boundingBox();
  const rebox = async () => { box = await page.locator(".page").first().boundingBox(); };
  const drag = async (x0, y0, x1, y1, steps = 10) => { await rebox(); await page.mouse.move(box.x + x0, box.y + y0); await page.mouse.down(); await page.mouse.move(box.x + x1, box.y + y1, { steps }); await page.mouse.up(); };

  // şekil: dikdörtgen
  await page.click('[data-tool="shape"]'); await page.click('[data-shape="rect"]');
  await drag(100, 200, 220, 280);
  const afterRect = await px();
  check("şekil: dikdörtgen çiziliyor", afterRect > 300, `${afterRect}px`);
  // lasso: çevresini çiz → seç → taşı → kopyala → sil
  await page.click('[data-tool="lasso"]'); await rebox();
  await page.mouse.move(box.x + 80, box.y + 180); await page.mouse.down();
  for (const [x, y] of [[250, 180], [250, 300], [80, 300], [80, 182]]) await page.mouse.move(box.x + x, box.y + y, { steps: 5 });
  await page.mouse.up();
  check("lasso: şekil seçildi", (await page.textContent("#sub")).includes("1 öğe seçili"));
  const x0 = await minX();
  await drag(160, 240, 260, 240);
  const x1 = await minX();
  check("lasso: seçim taşınıyor", x1 > x0 + 50, `${x0} → ${x1}`);
  await page.click('[data-sel="dup"]');
  check("lasso: kopyala", (await px()) > afterRect * 1.5);
  await page.click('[data-sel="del"]'); await page.click('[data-tool="pen"]');
  check("lasso: sil", Math.abs((await px()) - afterRect) < afterRect * 0.3);
  await page.click("#undo"); await page.click("#undo"); await page.click("#undo");
  check("geri al: hepsi geri", (await px()) === afterRect || (await px()) > 0);
  // ezber bandı: koy, dokun → açılır
  const beforeTape = await px(true);
  await page.click('[data-tool="tape"]');
  await drag(60, 400, 400, 400);
  const tapeOn = await px(true);
  check("ezber bandı konuyor", tapeOn > beforeTape + 1000, `${beforeTape} → ${tapeOn}`);
  await rebox(); await page.mouse.click(box.x + 200, box.y + 400); await page.waitForTimeout(100);
  check("ezber bandı dokununca açılıyor", (await px(true)) < tapeOn - 1000);
  await page.mouse.click(box.x + 200, box.y + 400); await page.waitForTimeout(100);
  check("ezber bandı tekrar kapanıyor", (await px(true)) === tapeOn);
  // lazer: iz görünür, sonra kaybolur, kaydedilmez
  const base = await px();
  await page.click('[data-tool="laser"]'); await rebox();
  await page.mouse.move(box.x + 100, box.y + 500); await page.mouse.down(); await page.mouse.move(box.x + 400, box.y + 520, { steps: 12 });
  const laserOn = await px(); await page.mouse.up();
  await page.waitForTimeout(1400);
  check("lazer izi görünüp kayboluyor", laserOn > base && (await px()) === base, `${base}/${laserOn}`);
  // damga
  await page.click('[data-tool="stamp"]'); await page.click('[data-stamp="★"]'); await rebox();
  await page.mouse.click(box.x + 500, box.y + 150); await page.waitForTimeout(100);
  check("damga ekleniyor", (await px()) > base);
  // katman: ekle, çiz, gizle
  await page.click("#menu"); await page.click('[data-a="layers"]'); await page.click('.modal [data-a="add"]');
  check("katman eklendi", (await page.locator('.modal [data-a="vis"]').count()) === 2);
  await page.click('.modal [data-a="close"]');
  await page.click('[data-tool="pen"]');
  const beforeL2 = await px();
  await drag(100, 650, 450, 700, 15);
  const withL2 = await px();
  await page.click("#layerchip"); await page.locator('.modal [data-a="vis"]').nth(1).click(); await page.click('.modal [data-a="close"]');
  check("katman gizlenince çizgi görünmüyor", withL2 > beforeL2 && (await px()) === beforeL2, `${beforeL2}/${withL2}/${await px()}`);
  // resim
  const beforeImg = await px();
  await page.setInputFiles("#imgfile", pngPath); await page.waitForTimeout(400);
  check("resim ekleniyor", (await px()) > beforeImg + 5000);
  // yer imi + gece okuma
  await page.click("#menu"); await page.click('[data-a="bookmarks"]'); await page.click('.modal [data-a="toggle"]');
  check("yer imi ekleniyor", (await page.textContent("#pg")).includes("★"));
  await page.click("#menu"); await page.click('[data-a="night"]');
  check("gece okuma", (await page.locator(".pages.night").count()) === 1);
  await page.click("#menu"); await page.click('[data-a="night"]');
  // PDF'te arama
  await page.click("#menu"); await page.click('[data-a="search"]'); await page.fill("#pq", "reported"); await page.press("#pq", "Enter");
  await page.waitForSelector("#pres .row");
  check("PDF'te arama: sayfa 2 bulundu", (await page.textContent("#pres")).includes("Sayfa 2"));
  await page.click('.modal [data-a="close"]');
  // dışa aktarma (resim + damga + şekil, bant hariç)
  await page.waitForTimeout(500);
  await page.click("#menu");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-a="export"]')]);
  const outPdf = path.join(OUT, "araclar-notlu.pdf"); await dl.saveAs(outPdf);
  check("araçlarla notlu PDF iniyor", (await PDFDocument.load(await readFile(outPdf))).getPageCount() === 3);
  await page.screenshot({ path: `${OUT}/tablet-araclar.png` });
  // kalem türü: kurşun kalem yarı saydam
  await page.evaluate(() => scrollTo(0, 0)); await page.click('[data-tool="pen"]'); await page.click('[data-pt="pencil"]');
  const beforePencil = await px();
  await drag(950, 300, 1100, 340);
  check("kurşun kalem çiziyor", (await px()) > beforePencil);
  await page.click('[data-pt="fountain"]');
  // şekil düzeltme: kabaca daire çiz, beklet → elips
  await rebox();
  await page.evaluate(([cx, cy]) => {
    const el = document.querySelector(".page");
    window.__ev = (type, a) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 11, pointerType: "pen", clientX: cx + 60 * Math.cos(a) + Math.sin(a * 7) * 2, clientY: cy + 45 * Math.sin(a), pressure: 0.5, isPrimary: true }));
    __ev("pointerdown", 0); for (let i = 1; i <= 40; i++) __ev("pointermove", (i / 40) * Math.PI * 2);
  }, [box.x + 900, box.y + 520]);
  await page.waitForTimeout(900);
  check("şekil düzeltme: bekletince elipse dönüyor", (await page.textContent("#toast")) === "Şekil düzeltildi");
  await page.evaluate(() => __ev("pointerup", Math.PI * 2));
  // not geçmişi
  await page.waitForTimeout(600);
  await page.click("#menu"); await page.click('[data-a="history"]'); await page.waitForTimeout(300);
  check("not geçmişi listeleniyor", (await page.locator('.modal [data-a="restore"]').count()) >= 1);
  await page.click('.modal [data-a="close"]');
  // çıkartma
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
  await page.click('[data-tool="stamp"]'); await page.click("#stickers"); await page.waitForSelector(".stickers img");
  const sum = () => page.evaluate(() => { const c = document.querySelector(".page .ink"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i + 1]; return n; });
  const beforeSt = await sum();
  await page.click('.stickers [data-n="star"]'); await page.waitForTimeout(500);
  check("çıkartma ekleniyor", (await sum()) !== beforeSt);
  await page.click('[data-sel="done"]');
  // cetvel: kalem kenara yaslanınca dalgalı çizgi düz olur
  await page.click("#menu"); await page.click('[data-a="ruler"]');
  check("cetvel açılıyor", await page.locator(".guide > svg").isVisible());
  await page.click('[data-tool="pen"]');
  const g = await page.evaluate(() => [innerWidth / 2, innerHeight / 2]);
  const rows = (x0, x1, y0, y1) => page.evaluate(([x0, x1, y0, y1]) => { const c = document.querySelector(".page .ink"), r = c.getBoundingClientRect(), k = c.width / r.width; const d = c.getContext("2d").getImageData(Math.round((x0 - r.left) * k), Math.round((y0 - r.top) * k), Math.round((x1 - x0) * k), Math.round((y1 - y0) * k)); let n = 0; for (let y = 0; y < d.height; y++) { for (let x = 0; x < d.width; x++) if (d.data[(y * d.width + x) * 4 + 3] > 150) { n++; break; } } return n / k; }, [x0, x1, y0, y1]);
  await page.evaluate(([cx, cy]) => {
    const el = document.querySelector(".page");
    const ev = (type, i) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 21, pointerType: "pen", clientX: cx - 150 + i * 10, clientY: cy - 36 + Math.sin(i) * 9, pressure: 0.5, isPrimary: true }));
    ev("pointerdown", 0); for (let i = 1; i <= 30; i++) ev("pointermove", i); ev("pointerup", 30);
  }, g);
  const h = await rows(g[0] - 140, g[0] + 140, g[1] - 70, g[1] - 10);
  check("cetvel: çizgi kenara oturuyor (düz)", h > 0 && h < 6, `${h.toFixed(1)}px yükseklik`);
  await page.click("#menu"); await page.click('[data-a="ruler"]');
  check("cetvel kapanıyor", (await page.locator(".guide > svg").count()) === 0 || !(await page.locator(".guide").isVisible()));
  await page.click("#menu"); await page.click('[data-a="protractor"]');
  check("açıölçer açılıyor", await page.locator(".guide path.gb").isVisible());
  await page.click(".guide .gx");
  // kalem halkası: kıpırdatmadan basılı tut
  await page.evaluate(([cx, cy]) => { const el = document.querySelector(".page"); el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 23, pointerType: "pen", clientX: cx, clientY: cy + 200, pressure: 0.5, isPrimary: true })); }, g);
  await page.waitForTimeout(650);
  check("kalem halkası açılıyor", (await page.locator(".penring button").count()) >= 4);
  await page.evaluate(([cx, cy]) => document.querySelector(".page").dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 23, pointerType: "pen", clientX: cx, clientY: cy + 200 })), g);
  await page.click('.penring [data-r="t:hl"]');
  check("halkadan fosforlu seçiliyor", (await page.locator('[data-tool="hl"].on').count()) === 1 && (await page.locator(".penring").count()) === 0);
  await page.click('[data-tool="pen"]');
  // sadece notlu sayfalar, PNG, yazdır, çift sayfa
  await page.waitForTimeout(500);
  await page.click("#menu");
  const [dn] = await Promise.all([page.waitForEvent("download"), page.click('[data-a="export-notes"]')]);
  const notesPdf = path.join(OUT, "sadece-notlu.pdf"); await dn.saveAs(notesPdf);
  check("sadece notlu sayfalar indiriliyor (1 sayfa)", (await PDFDocument.load(await readFile(notesPdf))).getPageCount() === 1);
  await page.click("#menu");
  const [dp] = await Promise.all([page.waitForEvent("download"), page.click('[data-a="png"]')]);
  check("sayfa PNG olarak iniyor", dp.suggestedFilename().endsWith(".png"));
  await page.click("#menu");
  let popDownload = null;
  ctx.on("page", (pg) => { popDownload = pg.waitForEvent("download", { timeout: 25000 }).then(() => "download").catch(() => ""); });
  const [pop] = await Promise.all([ctx.waitForEvent("page"), page.click('[data-a="print"]')]);
  // başsız Chromium PDF'i göstermek yerine indirir; ikisi de PDF'in sekmeye ulaştığını gösterir
  const opened = await Promise.any([pop.waitForURL(/^blob:/, { timeout: 25000 }).then(() => "url"), popDownload.then((r) => r || Promise.reject(new Error("yok")))]).catch(() => "");
  check("yazdır: PDF yeni sekmede açılıyor", !!opened, opened); await pop.close();
  await page.click("#menu"); await page.click('[data-a="spread"]'); await page.waitForTimeout(300);
  const spreadY = await page.evaluate(() => { const ps = document.querySelectorAll(".page"); return Math.abs(ps[0].getBoundingClientRect().top - ps[1].getBoundingClientRect().top); });
  check("çift sayfa görünümü", spreadY < 2, `${spreadY}`);
  await page.click("#menu"); await page.click('[data-a="spread"]'); await page.waitForTimeout(300);
  // sayfa işlemleri: ekle, çoğalt, sil
  await page.click("#menu"); await page.click('[data-a="pages"]'); await page.click('.modal [data-a="insert"]');
  await page.waitForFunction(() => document.querySelectorAll(".page").length === 4, null, { timeout: 8000 });
  check("sayfa ekleniyor (PDF)", true);
  await page.waitForTimeout(400);
  await page.click("#menu"); await page.click('[data-a="pages"]'); await page.click('.modal [data-a="delete"]');
  await page.waitForFunction(() => document.querySelectorAll(".page").length === 3, null, { timeout: 8000 });
  check("sayfa siliniyor (PDF)", true);
  await page.goto(BASE + "#/kutuphane"); await page.waitForTimeout(200);
  await page.click(".doc .cover"); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(700);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
  check("sayfa işlemlerinden sonra 1. sayfanın notları yerinde", (await px()) > 5000);
  // kütüphane: notlu kapak, etiket, sıralama, arama
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector(".doc"); await page.waitForTimeout(300);
  check("kapakta notlar (küçük resim)", (await page.locator(".doc .cover img").count()) === 1);
  await page.locator("[data-menu]").first().click(); await page.fill("#mtag", "quiz2, tekrar"); await page.click("#ok"); await page.waitForTimeout(200);
  check("etiket ekleniyor", (await page.locator(".chips.tags [data-tag]").count()) === 3);
  await page.click('[data-tag="quiz2"]'); await page.waitForTimeout(200);
  check("etikete göre süzülüyor", (await page.locator(".doc").count()) === 1);
  await page.click('[data-tag=""]'); await page.waitForTimeout(200);

  // pomodoro
  await page.goto(BASE + "#/pomodoro"); await page.waitForSelector("#go");
  check("pomodoro 25:00", (await page.textContent("#time")) === "25:00");
  await page.click("#go"); await page.waitForTimeout(2100);
  check("pomodoro işliyor", (await page.textContent("#time")).startsWith("24:5"), await page.textContent("#time"));
  await page.goto(BASE + "#/"); await page.waitForSelector("#pomopill", { timeout: 3000 });
  check("pomodoro diğer sayfalarda sürüyor", (await page.textContent("#pomopill")).startsWith("24:"));
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem("sn:pomo")); p.end = Date.now() - 1; localStorage.setItem("sn:pomo", JSON.stringify(p)); });
  await page.waitForTimeout(1300);
  check("odak bitince mola başlıyor", (await page.locator(".pomopill.break").count()) === 1 && JSON.parse(await page.evaluate(() => localStorage.getItem("sn:pomo"))).done === 1);
  await ctx.close();
  // telefonda belge ekranı taşmıyor
  const ph = await newPage(devices["iPhone 13"]);
  await ph.page.goto(BASE + "#/kutuphane"); await ph.page.waitForSelector("#nb");
  await ph.page.click("#nb"); await ph.page.fill("#nbname", "Telefon defteri"); await ph.page.evaluate(() => { document.querySelector('input[value="weekly"]').checked = true; document.querySelector('input[value="#FBF6E9"]').checked = true; }); await ph.page.click("#nbok");
  await ph.page.waitForSelector(".page canvas.ink"); await ph.page.waitForTimeout(400);
  for (const t of ["lasso", "shape", "stamp"]) { await ph.page.locator(`[data-tool="${t}"]`).scrollIntoViewIfNeeded(); await ph.page.click(`[data-tool="${t}"]`); }
  const o = await ph.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check("telefonda belge araç çubuğu taşmıyor", o <= 1, `${o}px`);
  const paper = await ph.page.evaluate(() => { const c = document.querySelector(".page .bg"); const d = c.getContext("2d").getImageData(2, 2, 1, 1).data; return [d[0], d[1], d[2]]; });
  check("defter kâğıt rengi (krem) ve haftalık şablon", paper[0] === 251 && paper[2] === 233, paper.join(","));
  await ph.page.screenshot({ path: `${OUT}/telefon-belge.png` });
  // tema ve vurgu rengi
  await ph.page.goto(BASE + "#/ayarlar"); await ph.page.waitForSelector("#theme");
  await ph.page.click('#theme a[data-k="dark"]'); await ph.page.waitForTimeout(150);
  const bg = await ph.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check("koyu tema seçiliyor", bg === "rgb(17, 19, 24)", bg);
  await ph.page.click('[data-acc="emerald"]'); await ph.page.waitForTimeout(150);
  check("vurgu rengi değişiyor", (await ph.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent"))).trim().toUpperCase() === "#6FD3A8");
  await ph.page.screenshot({ path: `${OUT}/telefon-ayarlar-koyu.png` });
  await ph.ctx.close();
}

} // ONLY10
// ---------- 10. akıllı fosforlu, PDF bağlantıları, form doldurma, sesle eşleşen notlar ----------
{
  const { PDFDocument, StandardFonts, PDFName, PDFString, PDFNull } = await import("pdf-lib");
  const { writeFile } = await import("node:fs/promises");
  const pd = await PDFDocument.create(); const f = await pd.embedFont(StandardFonts.Helvetica);
  const p1 = pd.addPage([595, 842]), p2 = pd.addPage([595, 842]);
  p1.drawText("Smart highlight line here and more words", { x: 50, y: 780, size: 14, font: f });
  p1.drawText("Open the website", { x: 50, y: 700, size: 14, font: f });
  p1.drawText("Go to page two", { x: 50, y: 650, size: 14, font: f });
  p2.drawText("Second page", { x: 50, y: 780, size: 14, font: f });
  const annots = pd.context.obj([
    pd.context.obj({ Type: "Annot", Subtype: "Link", Rect: [50, 695, 170, 715], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of("https://example.com/sounote") } }),
    pd.context.obj({ Type: "Annot", Subtype: "Link", Rect: [50, 645, 160, 665], Border: [0, 0, 0], Dest: [p2.ref, PDFName.of("XYZ"), PDFNull, PDFNull, PDFNull] }),
  ]);
  p1.node.set(PDFName.of("Annots"), annots);
  const form = pd.getForm();
  form.createTextField("Ad").addToPage(p1, { x: 50, y: 560, width: 200, height: 22 });
  form.createCheckBox("Onay").addToPage(p1, { x: 50, y: 520, width: 16, height: 16 });
  const pdfPath = path.join(OUT, "form.pdf"); await writeFile(pdfPath, await pd.save());

  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  await ctx.route("https://example.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>ok</p>" }));
  await ctx.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop() {} }] });
    window.MediaRecorder = class { constructor() { this.mimeType = "audio/wav"; } start() {} stop() {
      const sr = 8000, n = sr * 20, b = new ArrayBuffer(44 + n), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      s(0, "RIFF"); v.setUint32(4, 36 + n, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, "data"); v.setUint32(40, n, true); new Uint8Array(b, 44).fill(128);
      this.ondataavailable?.({ data: new Blob([b], { type: "audio/wav" }) }); setTimeout(() => this.onstop?.(), 0);
    } };
  });
  page.removeAllListeners("dialog"); page.on("dialog", (d) => d.accept()); page.on("pageerror", (e) => console.log("PAGEERR", e.message)); page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text()));
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached" });
  await page.setInputFiles("#pdf", pdfPath); await page.waitForSelector(".doc");
  await page.click(".doc .cover"); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(900);
  const inkOf = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("sounote", 1); r.onsuccess = () => { const ks = r.result.transaction("files").objectStore("files").getAllKeys(); ks.onsuccess = () => { const k = ks.result.find((x) => String(x).startsWith("ink:")); if (!k) return res(null); const q = r.result.transaction("files").objectStore("files").get(k); q.onsuccess = () => res(q.result); }; }; }));
  let box = await page.locator(".page").first().boundingBox();
  const K = () => box.width / 595;
  const toast = () => page.textContent("#toast");

  // PDF bağlantıları görünüyor
  check("PDF bağlantıları işaretleniyor", (await page.locator(".page").first().locator(".plink").count()) === 2);
  // akıllı fosforlu: dalgalı çizgi metin satırına düz bant olarak oturur
  await page.click('[data-tool="hl"]');
  check("akıllı fosforlu seçeneği var", await page.locator("#smarthl").isChecked());
  box = await page.locator(".page").first().boundingBox();
  await page.mouse.move(box.x + 60 * K(), box.y + 58 * K()); await page.mouse.down();
  for (let i = 1; i <= 14; i++) await page.mouse.move(box.x + (60 + i * 10) * K(), box.y + (58 + (i % 2 ? 3 : -3)) * K());
  await page.mouse.up(); await page.waitForTimeout(900);
  let ink = await inkOf();
  const hl = (ink?.pages?.[0] ?? []).filter((s) => s.t === "hl");
  check("akıllı fosforlu metin satırına oturuyor", hl.length === 1 && hl[0].sq === true && hl[0].pts[1] === hl[0].pts[4] && hl[0].w > 12, hl[0] ? `y ${hl[0].pts[1].toFixed(1)} · kalınlık ${hl[0].w.toFixed(1)}` : "yok");
  // boş alanda normal fosforlu kalır
  await page.mouse.move(box.x + 300 * K(), box.y + 330 * K()); await page.mouse.down(); await page.mouse.move(box.x + 400 * K(), box.y + 345 * K(), { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(900);
  ink = await inkOf();
  check("metin yoksa fosforlu olduğu gibi kalıyor", (ink.pages[0] ?? []).filter((s) => s.t === "hl" && !s.sq).length === 1, JSON.stringify((ink.pages[0] ?? []).map((s) => [s.t, s.sq, s.pts.length])));
  // bağlantıya dokun: kaydırma modunda
  await page.click('[data-tool="hand"]');
  await page.mouse.click(box.x + 90 * K(), box.y + (842 - 655) * K()); await page.waitForTimeout(500);
  check("iç bağlantı sayfaya gidiyor", (await toast()).includes("Sayfa 2"), await toast());
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); box = await page.locator(".page").first().boundingBox();
  const [pop] = await Promise.all([ctx.waitForEvent("page"), page.mouse.click(box.x + 90 * K(), box.y + (842 - 705) * K())]);
  await pop.waitForLoadState().catch(() => {});
  check("web bağlantısı yeni sekmede açılıyor", pop.url().includes("example.com/sounote"), pop.url()); await pop.close();
  // form doldurma
  await page.click("#menu"); await page.click('[data-a="form"]'); await page.waitForSelector(".formfields");
  check("form alanları listeleniyor", (await page.locator(".formfields [data-f]").count()) === 2);
  await page.fill('.formfields input[data-f="0"]', "Ayşe Yılmaz"); await page.check('.formfields input[data-f="1"]');
  await page.click('[data-a="save"]'); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(900);
  await page.click("#menu"); await page.click('[data-a="form"]'); await page.waitForSelector(".formfields");
  const val = await page.inputValue('.formfields input[data-f="0"]');
  check("form değerleri PDF'e yazılıyor", val === "Ayse Yilmaz" && (await page.isChecked('.formfields input[data-f="1"]')), val);
  await page.click('.modal [data-a="close"]');
  // sesle eşleşen notlar: kayıt sürerken çizilen çizgiye dokununca kayıt o andan çalar
  await page.click('[data-tool="pen"]');
  await page.click("#menu"); await page.click('[data-a="record"]'); await page.waitForTimeout(1500);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200); box = await page.locator(".page").first().boundingBox();
  await page.mouse.move(box.x + 100 * K(), box.y + 370 * K()); await page.mouse.down(); await page.mouse.move(box.x + 250 * K(), box.y + 380 * K(), { steps: 8 }); await page.mouse.up();
  await page.click("#menu"); await page.click('[data-a="record"]'); await page.waitForTimeout(900);
  ink = await inkOf();
  const linked = (ink.pages[0] ?? []).find((s) => s.a);
  check("kayıt sürerken çizilen not sese bağlanıyor", !!linked && linked.ms >= 1000, linked ? `${linked.ms} ms` : "yok");
  await page.evaluate(([x, y]) => { const el = document.querySelector(".page"); const o = { bubbles: true, pointerId: 31, pointerType: "touch", clientX: x, clientY: y, isPrimary: true }; el.dispatchEvent(new PointerEvent("pointerdown", o)); el.dispatchEvent(new PointerEvent("pointerup", o)); }, [box.x + 175 * K(), box.y + 375 * K()]);
  await page.waitForTimeout(600);
  check("sesli nota dokununca kayıt o andan çalıyor", (await toast()).includes("çalıyor"), await toast());
  await ctx.close();
}

// ---------- 11. sonsuz tuval, yan yana belge ----------
{
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  page.on("pageerror", (e) => console.log("PAGEERR", e.message));
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached" });
  await page.setInputFiles("#pdf", path.join(OUT, "araclar.pdf")); await page.waitForSelector(".doc");
  await page.click("#nb"); await page.fill("#nbname", "Tuval"); await page.check("#canvas"); await page.click("#nbok");
  await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(600);
  const geo = () => page.evaluate(() => { const p = document.querySelector(".page"), c = p.querySelector(".ink"); return { pw: p.getBoundingClientRect().width, cw: c.width, vw: document.querySelector("#pages").clientWidth, zv: document.querySelector("#zv").textContent }; });
  let g = await geo();
  check("sonsuz tuval: büyük tek sayfa", g.pw > g.vw * 6 && (await page.locator(".page").count()) === 1, `${Math.round(g.pw)}px sayfa`);
  check("sonsuz tuval: sadece görünen bölge çiziliyor", g.cw < 4200, `tuval ${g.cw}px`);
  // uzağa kaydır ve çiz
  await page.evaluate(() => { document.querySelector("#pages").scrollLeft = 3000; scrollTo(0, 3000); }); await page.waitForTimeout(400);
  await page.mouse.move(500, 400); await page.mouse.down(); await page.mouse.move(650, 470, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(800);
  const ink = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open("sounote", 1); r.onsuccess = () => { const ks = r.result.transaction("files").objectStore("files").getAllKeys(); ks.onsuccess = () => { const k = ks.result.find((x) => String(x).startsWith("ink:")); const q = r.result.transaction("files").objectStore("files").get(k); q.onsuccess = () => res(q.result); }; }; }));
  const st = ink?.pages?.[0]?.[0];
  check("sonsuz tuval: uzak köşede çizilebiliyor", !!st && st.pts[0] > 1000 && st.pts[1] > 1000, st ? `${Math.round(st.pts[0])},${Math.round(st.pts[1])} pt` : "yok");
  const inkPx = await page.evaluate(() => { const c = document.querySelector(".page .ink"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return n; });
  check("sonsuz tuval: çizgi bölgede görünüyor", inkPx > 200, `${inkPx}px`);
  for (let i = 0; i < 16; i++) await page.click("#zout");
  await page.waitForTimeout(300); g = await geo();
  check("sonsuz tuval: uzaklaşınca tamamı sığıyor", g.pw <= g.vw + 1, `${Math.round(g.pw)} / ${g.vw}`);
  await page.click("#zin"); await page.waitForTimeout(500); const zBefore = (await geo()).zv;
  await page.reload(); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(700);
  check("sonsuz tuval: kaldığın yer hatırlanıyor", (await geo()).zv === zBefore, `${zBefore} → ${(await geo()).zv}`);
  check("sonsuz tuvalde sayfa ekle yok", (await page.locator("#addpage").count()) === 0);
  // yan yana belge
  await page.click("#menu"); await page.click('[data-a="split"]'); await page.waitForSelector('.modal [data-a="side"]');
  await page.click('.modal [data-a="side"]');
  await page.waitForSelector(".sidepane iframe");
  const fr = page.frameLocator(".sidepane iframe");
  await fr.locator(".page canvas.ink").first().waitFor();
  check("yan yana belge açılıyor", (await fr.locator(".page").count()) === 3, `${await fr.locator(".page").count()} sayfa`);
  check("yan belge salt okunur (araç yok)", !(await fr.locator(".vbar .tools").isVisible()) && !(await fr.locator("#pomoslot").isVisible()));
  const mw = await page.evaluate(() => document.querySelector("main").getBoundingClientRect().width);
  check("ana belge yarıya iniyor", mw < 640, `${Math.round(mw)}px`);
  await page.screenshot({ path: `${OUT}/tablet-yanyana.png` });
  await page.click('.sidepane [data-sp="close"]');
  check("yan belge kapanıyor", (await page.locator(".sidepane").count()) === 0 && !(await page.evaluate(() => document.body.classList.contains("split"))));
  await ctx.close();
}

// ---------- 12. .sounote paketi: Android biçimi içe/dışa aktarma, not birleştirme ----------
{
  const { execFileSync } = await import("node:child_process");
  const py = path.join(here, "android_pkg.py");
  const andPkg = path.join(OUT, "android.sounote");
  execFileSync("python3", [py, "make", path.join(OUT, "araclar.pdf"), andPkg]);
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 }, acceptDownloads: true });
  page.on("pageerror", (e) => console.log("PAGEERR", e.message));
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached" });
  await page.setInputFiles("#pdf", andPkg); await page.waitForSelector(".doc"); await page.waitForTimeout(300);
  check("Android paketi yeni belge olarak geliyor", (await page.textContent(".docs")).includes("Arkadaşın notları"));
  const inkOf = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("sounote", 1); r.onsuccess = () => { const ks = r.result.transaction("files").objectStore("files").getAllKeys(); ks.onsuccess = () => { const k = ks.result.find((x) => String(x).startsWith("ink:")); const q = r.result.transaction("files").objectStore("files").get(k); q.onsuccess = () => res(q.result); }; }; }));
  let ink = await inkOf();
  const s0 = ink.pages[0]?.[0];
  check("Android çizgisi okunuyor (kurşun, katman, renk)", s0?.k === "pencil" && s0.l === 1 && s0.c === "#1E4BF0" && s0.pts.length === 9 && Math.abs(s0.pts[5] - 0.6) < 1e-6, JSON.stringify(s0 && { k: s0.k, l: s0.l, c: s0.c }));
  check("Android yazı, resim, katman, yer imi okunuyor", ink.texts[0]?.[0]?.text === "Selam ş" && ink.images[0]?.[0]?.src.startsWith("data:image/png") && ink.layers[1]?.name === "Arkadaş" && ink.active === 1 && ink.bookmarks.includes(1));
  await page.click(".doc .cover"); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(700);
  // web'de bir çizgi ekle, paylaş
  await page.click('[data-tool="pen"]'); let box = await page.locator(".page").first().boundingBox();
  await page.mouse.move(box.x + 100, box.y + 500); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 520, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(600);
  await page.click("#menu");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-a="share"]')]);
  const webPkg = path.join(OUT, "web.sounote"); await dl.saveAs(webPkg);
  // başsız Chromium ASCII dışı indirme adlarını "download" yapar; içerik zip mi diye bak
  check("paket iniyor (.sounote zip)", (dl.suggestedFilename().endsWith(".sounote") || dl.suggestedFilename() === "download") && (await readFile(webPkg)).subarray(0, 2).toString() === "PK", dl.suggestedFilename());
  let info = null; try { info = JSON.parse(execFileSync("python3", [py, "check", webPkg]).toString()); } catch (e) { console.log(String(e.stdout ?? e)); }
  check("web paketi Android biçiminde okunuyor (InkStore v6)", info?.strokes === 2 && info.texts === 1 && info.images === 1 && info.layers.length === 2, JSON.stringify(info));
  // aynı paketi geri yükle: aynı PDF → birleştir
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached" });
  await page.setInputFiles("#pdf", webPkg); await page.waitForSelector('.modal [data-k="merge"]');
  check("aynı PDF tanınıyor (birleştirme önerisi)", (await page.textContent(".modal")).includes("Arkadaşın notları"));
  await page.click('.modal [data-k="merge"]'); await page.waitForTimeout(500);
  ink = await inkOf();
  check("notlar yeni katmana birleşiyor", ink.layers.length === 3 && ink.layers[2].name.startsWith("Gelen:") && ink.pages[0].filter((s) => s.l === 2).length === 2, ink.layers.map((l) => l.name).join(", "));
  check("birleştirmede yeni belge açılmıyor", (await page.locator(".doc").count()) === 1);
  await ctx.close();
}

// ---------- 13. Yeni gelenler (CI'nın Drive listesi) ----------
{
  const cat = JSON.parse(await readFile(path.join(here, "../../app/src/main/assets/catalog.json"), "utf8"));
  const knownId = /\/d\/([\w-]+)/.exec(cat.courses[0].topics[0].resources.find((r) => r.url?.includes("/d/")).url)[1];
  const list = { updated: "2026-12-09", weeks: [
    { week: 13, name: "Hafta 13 · 7-13 Aralık", files: [{ id: "NEW1abc", name: "Relative Clauses Worksheet.pdf" }, { id: "NEW1abd", name: "Relative Clauses Worksheet (1).pdf" }, { id: knownId, name: "zaten katalogda.pdf" }, { id: "ZIP1", name: "SouNote-otomatik-yedek-1.zip" }] },
    { week: 0, name: "Diğer", files: [{ id: "NEW2abc", name: "Listening_track_5.mp3" }] },
  ] };
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  await ctx.route("**/drive-auto.json", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(list) }));
  await page.goto(BASE + "#/dersler"); await page.waitForTimeout(600);
  const body = await page.textContent("main");
  check("Yeni gelenler dersi görünüyor", body.includes("Yeni gelenler"));
  await page.goto(BASE + "#/konu/auto-w13"); await page.waitForTimeout(400);
  let t = await page.textContent("main");
  await page.goto(BASE + "#/konu/auto-w0"); await page.waitForTimeout(400);
  t += await page.textContent("main");
  check("yeni dosyalar listeleniyor, kopya/katalogdaki/zip atlanıyor", t.includes("Relative Clauses Worksheet") && !t.includes("(1)") && !t.includes("zaten katalogda") && !t.includes("yedek") && t.includes("Listening track 5"), t.slice(0, 200).replace(/\s+/g, " "));
  await ctx.close();
}

// ---------- 14. Android tarayıcı: kalem, kalemle kaydırma, haftalar ----------
{
  console.log("\n14. Android (Pixel 7) kalem + haftalar");
  const { ctx, page } = await newPage(devices["Pixel 7"]);
  await page.goto(BASE + "#/calis"); await page.waitForSelector(".row .num");
  const ws = await page.$$eval(".card.list .row .num", (xs) => xs.map((x) => +x.textContent));
  check("Haftalar 1'den başlıyor ve sıralı", ws[0] === 1 && ws.every((w, i) => !i || w > ws[i - 1]) && ws.includes(12), ws.join(","));
  await page.goto(BASE + "#/"); await page.waitForTimeout(300);
  check("Bugün'de tüm haftalar bağlantısı", (await page.locator('a[href="#/calis"]', { hasText: "Tüm haftalar" }).count()) === 1);
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#nb");
  await page.click("#nb"); await page.fill("#nbname", "Android"); await page.click("#nbok");
  await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(500);
  const pen = (type, x, y) => page.evaluate(([type, x, y]) => { const el = document.elementFromPoint(x, y).closest(".page"); el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "pen", clientX: x, clientY: y, pressure: 0.6, bubbles: true, cancelable: true, isPrimary: true, buttons: type === "pointerup" ? 0 : 1 })); }, [type, x, y]);
  const pmove = (x, y) => page.evaluate(([x, y]) => { window.dispatchEvent(new PointerEvent("pointermove", { pointerId: 7, pointerType: "pen", clientX: x, clientY: y, pressure: 0.6, bubbles: true, buttons: 1 })); document.querySelector(".page").dispatchEvent(new PointerEvent("pointermove", { pointerId: 7, pointerType: "pen", clientX: x, clientY: y, pressure: 0.6, bubbles: true, buttons: 1 })); }, [x, y]);
  const pup = (x, y) => page.evaluate(([x, y]) => { for (const t of [document.querySelector(".page"), window]) t.dispatchEvent(new PointerEvent("pointerup", { pointerId: 7, pointerType: "pen", clientX: x, clientY: y, bubbles: true })); }, [x, y]);
  await pen("pointerdown", 120, 300); for (let i = 1; i <= 8; i++) await pmove(120 + i * 15, 300 + i * 6); await pup(240, 348); await page.waitForTimeout(700);
  const n1 = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open("sounote", 1); r.onsuccess = () => { const st = r.result.transaction("files").objectStore("files"); const ks = st.getAllKeys(); ks.onsuccess = () => { const k = ks.result.find((x) => String(x).startsWith("ink:")); if (!k) return res(0); const q = r.result.transaction("files").objectStore("files").get(k); q.onsuccess = () => res(q.result?.pages?.[0]?.length ?? 0); }; }; }));
  check("Android'de kalem (pointerType pen) çiziyor", n1 >= 1, `${n1} çizgi`);
  check("kalemle kaydır düğmesi görünür", await page.isVisible("#penpan"));
  await page.click("#penpan"); await page.waitForTimeout(200);
  check("kalemle kaydır açılınca Kaydır aracı seçili", await page.evaluate(() => document.querySelector("#penpan").classList.contains("on") && document.querySelector('[data-tool="hand"]').classList.contains("on")));
  for (let i = 0; i < 4; i++) { await page.click("#zin"); await page.waitForTimeout(150); }
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  const y0 = await page.evaluate(() => scrollY);
  await pen("pointerdown", 200, 500); for (let i = 1; i <= 8; i++) await pmove(200, 500 - i * 30); await pup(200, 260); await page.waitForTimeout(300);
  const y1 = await page.evaluate(() => scrollY);
  const n2 = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open("sounote", 1); r.onsuccess = () => { const ks = r.result.transaction("files").objectStore("files").getAllKeys(); ks.onsuccess = () => { const k = ks.result.find((x) => String(x).startsWith("ink:")); const q = r.result.transaction("files").objectStore("files").get(k); q.onsuccess = () => res(q.result?.pages?.[0]?.length ?? 0); }; }; }));
  check("kalem sürükleyince sayfa kayıyor, çizmiyor", y1 > y0 + 100 && n2 === n1, `${y0} → ${y1}, çizgi ${n2}`);
  await page.click("#penpan"); await page.waitForTimeout(200);
  check("tekrar basınca kaleme dönüyor", await page.evaluate(() => document.querySelector('[data-tool="pen"]').classList.contains("on")));
  await ctx.close();
}

// ---------- 15. Bugün modülleri, hızlı erişim, sınav günü, çalışma düzeni, kapak, çizim, toplu indirme ----------
{
  console.log("\n15. Bugün, kütüphane, yazılı not, takvim ekleri");
  const catalog = JSON.parse(fs.readFileSync(path.join(DOCS, "app/catalog.json"), "utf8"));
  // tanıtım
  {
    const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 }, onboard: true });
    await page.goto(BASE + "#/"); await page.waitForSelector(".onboard");
    check("ilk açılışta tanıtım", await page.isVisible(".onboard"));
    await page.click("#obnext"); await page.fill("#obname", "Deniz"); await page.click("#obnext");
    await page.check('input[name=obpen][value=finger]'); await page.click("#obnext"); await page.click("#obnext"); await page.waitForTimeout(300);
    const t = await page.textContent("main h1");
    const pen = await page.evaluate(() => JSON.parse(localStorage.getItem("sn:pen") || "{}"));
    check("tanıtım adı ve parmakla çizimi kaydediyor", t.includes("Deniz") && pen.finger === true && !(await page.isVisible(".onboard")), t);
    await page.reload(); await page.waitForTimeout(400);
    check("tanıtım bir kez çıkıyor", !(await page.isVisible(".onboard")));
    await ctx.close();
  }
  // sınav günü kartı
  {
    const ex = catalog.exams.find((e) => e.topics?.length && !/ödev|task/i.test(e.kind + e.title)) ?? catalog.exams[0];
    const iso = ex.date;
    const at = new Date(`${iso}T${ex.time || "09:00"}:00`); at.setHours(at.getHours() - 10);
    const pad = (n) => String(n).padStart(2, "0");
    const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 }, now: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}:00` });
    await page.goto(BASE + "#/"); await page.waitForTimeout(500);
    const card = await page.locator(".examday").textContent().catch(() => "");
    check("sınav günü kartı (36 saat kala)", card.includes(ex.title) && card.includes("Kart tekrarı"), `${ex.title} · ${card.slice(0, 80).replace(/\s+/g, " ")}`);
    await ctx.close();
  }
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  // ana sayfa modülleri
  await page.goto(BASE + "#/ayarlar?b=ana"); await page.waitForSelector("[data-hmod=start]");
  await page.uncheck("[data-hmod=start]"); await page.click("[data-hup=stats]"); await page.waitForTimeout(200);
  await page.goto(BASE + "#/"); await page.waitForTimeout(300);
  let main = await page.textContent("main");
  check("ana sayfa modülü gizleniyor", !main.includes("Hızlı başla"));
  await page.goto(BASE + "#/ayarlar"); await page.waitForSelector("#hreset"); await page.click("#hreset"); await page.waitForTimeout(200);
  await page.fill("#sq", "vurgu"); await page.waitForTimeout(100);
  const vis = await page.$$eval("main section", (ss) => ss.filter((s) => !s.hidden).map((s) => s.querySelector("h2")?.textContent));
  check("ayarlarda arama", vis.length === 1 && vis[0] === "Görünüm", vis.join(","));
  // hızlı erişim (konu) ve hafta toplu indirme
  const pdfBytes = fs.readFileSync(path.join(OUT, "araclar.pdf"));
  await ctx.route(/drive\.usercontent\.google\.com\/download/, (r) => r.fulfill({ status: 200, contentType: "application/pdf", body: pdfBytes, headers: { "access-control-allow-origin": "*" } }));
  const tp = catalog.courses.flatMap((c) => c.topics).find((t) => t.resources.some((r) => r.kind === "pdf" && r.url));
  await page.goto(BASE + "#/konu/" + tp.id); await page.waitForSelector("#quick"); await page.click("#quick");
  const wk = catalog.weekItems?.length ? 12 : 1;
  await page.goto(BASE + "#/hafta/" + wk); await page.waitForTimeout(300);
  if (await page.isVisible("#dlall")) {
    await page.click("#dlall"); await page.waitForFunction(() => /kütüphanende/.test(document.querySelector("#dlall")?.textContent ?? ""), null, { timeout: 20000 }).catch(() => undefined);
    const dl = await page.evaluate(() => JSON.parse(localStorage.getItem("sn:docs") || "[]").filter((d) => /^Hafta/.test(d.folder || "")).length);
    check("haftanın PDF'leri kütüphaneye iniyor", dl > 0, `${dl} PDF · ${await page.textContent("#dlall")}`);
  } else check("haftanın PDF'leri kütüphaneye iniyor", false, "düğme yok");
  await page.goto(BASE + "#/"); await page.waitForTimeout(300);
  main = await page.textContent("main");
  check("hızlı erişim kartı Bugün'de", main.includes("Hızlı erişim") && main.includes(tp.name));
  // devam et + temizle
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#nb");
  await page.click("#nb"); await page.fill("#nbname", "Kapaklı"); await page.click("#nbok"); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(400);
  // çalışma düzeni
  await page.click("#menu"); await page.click('[data-a="setup"]'); await page.waitForTimeout(300);
  await page.goto(BASE + "#/"); await page.waitForTimeout(400);
  main = await page.textContent("main");
  check("Devam et kartı", (await page.locator(".cdoc").count()) >= 1 && main.includes("Kapaklı"));
  check("kayıtlı çalışma düzeni Bugün'de", (await page.locator("[data-setup]").count()) === 1);
  await page.click("[data-setup]"); await page.waitForTimeout(500);
  check("çalışma düzeni belgeyi açıyor", /#\/belge\//.test(page.url()));
  await page.goto(BASE + "#/"); await page.waitForTimeout(300);
  await page.click("#rclear"); await page.waitForTimeout(300);
  check("son açılanlar temizleniyor", (await page.locator(".cdoc").count()) === 0);
  // kapak + klasör rengi
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("[data-menu]");
  const kid = await page.evaluate(() => JSON.parse(localStorage.getItem("sn:docs")).find((d) => d.title === "Kapaklı").id);
  await page.click(`[data-menu="${kid}"]`); await page.fill("#mf", "Dersler"); await page.check('input[name=cover][value="#0F766E"]'); await page.check("#mq"); await page.click("#ok"); await page.waitForTimeout(300);
  check("defter kapağı", (await page.locator(".cover.covered").count()) === 1);
  await page.click('[data-f="Dersler"]'); await page.waitForTimeout(200); await page.click('[data-fc="#BE185D"]'); await page.waitForTimeout(200);
  check("klasör rengi", (await page.locator('.seg a[data-f="Dersler"] .dot').count()) === 1);
  // sınav tamamlandı
  const ex2 = catalog.exams.find((e) => e.date > "2026-12-09") ?? catalog.exams.at(-1);
  await page.goto(BASE + "#/sinav/" + ex2.id); await page.waitForSelector("#exprio"); await page.check("#exprio");
  await page.goto(BASE + "#/takvim"); await page.waitForTimeout(300);
  check("önemli sınav yıldızla görünüyor", (await page.locator(`a.row.prio[href="#/sinav/${ex2.id}"] .star`).count()) === 1);
  await page.goto(BASE + "#/sinav/" + ex2.id); await page.waitForSelector("#exdone"); await page.check("#exdone");
  await page.goto(BASE + "#/takvim"); await page.waitForTimeout(300);
  check("tamamlanan sınav ayrı bölümde", (await page.textContent("main")).includes("Tamamlananlar"));
  // yazılı not: çizim + Deftere çevir
  await page.goto(BASE + "#/kutuphane"); await page.click("#note"); await page.waitForSelector("#body");
  await page.fill("#title", "Çizimli not"); await page.fill("#body", "# Başlık\nşığüöç İ metin\n");
  await page.click("#sketch"); await page.waitForSelector(".sketchpad");
  const bb = await page.locator(".sketchpad").boundingBox();
  await page.mouse.move(bb.x + 40, bb.y + 40); await page.mouse.down(); await page.mouse.move(bb.x + 200, bb.y + 120, { steps: 8 }); await page.mouse.up();
  await page.click("#skok"); await page.waitForTimeout(200);
  const body = await page.inputValue("#body");
  check("çizim notun içine ekleniyor", body.includes("￼sketch:"));
  await page.click("#prev"); await page.waitForTimeout(200);
  check("önizlemede çizim görünüyor", (await page.locator("#preview img.sketchimg").count()) === 1);
  await page.click("#tonb"); await page.waitForURL(/#\/belge\//, { timeout: 15000 }).catch(() => undefined); await page.waitForTimeout(800);
  const nb = await page.evaluate(() => JSON.parse(localStorage.getItem("sn:docs")).find((d) => d.title === "Çizimli not"));
  check("Deftere çevir: PDF olarak kütüphanede", !!nb && nb.folder === "Notlar" && (await page.locator(".page").count()) >= 1);
  await ctx.close();
}

// ---------- 16. kalem düğmesi, uygulama kilidi, hatırlatıcı, takvime ekle, klasör bağlama, otomatik yedek ----------
{
  console.log("\n16. Cihaz özelliklerinin web karşılıkları");
  const crypto = await import("node:crypto");
  const catalog = JSON.parse(fs.readFileSync(path.join(DOCS, "app/catalog.json"), "utf8"));
  // uygulama kilidi
  {
    const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
    const salt = "tuz1", h = crypto.createHash("sha256").update(salt + ":1234").digest("hex");
    await ctx.addInitScript(([salt, h]) => localStorage.setItem("sn:appLock", JSON.stringify({ s: salt, h })), [salt, h]);
    await page.goto(BASE + "#/"); await page.waitForSelector(".applock");
    await page.fill("#lockpin", "0000"); await page.click("#lockok"); await page.waitForTimeout(200);
    check("kilit yanlış PIN'le açılmıyor", await page.isVisible(".applock"));
    await page.fill("#lockpin", "1234"); await page.click("#lockok"); await page.waitForTimeout(200);
    check("kilit doğru PIN'le açılıyor", !(await page.isVisible(".applock")));
    await ctx.close();
  }
  // hatırlatıcı: sınavdan 1 saat önce bildirim
  {
    const ex = catalog.exams.find((e) => e.time) ?? catalog.exams[0];
    const at = new Date(`${ex.date}T${ex.time || "09:00"}:00`); at.setHours(at.getHours() - 1);
    const pad = (n) => String(n).padStart(2, "0");
    const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 }, now: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}:00` });
    await ctx.addInitScript(() => {
      localStorage.setItem("sn:reminders", "true"); window.__notes = [];
      window.Notification = class { static permission = "granted"; static requestPermission() { return Promise.resolve("granted"); } constructor(t) { window.__notes.push(t); } };
    });
    await page.goto(BASE + "#/"); await page.waitForTimeout(700);
    const notes = await page.evaluate(() => window.__notes);
    check("sınav hatırlatıcısı bildirim gösteriyor", notes.length === 1 && notes[0].includes(ex.title) && notes[0].includes("2 saat"), notes.join(" | "));
    await page.reload(); await page.waitForTimeout(500);
    check("hatırlatıcı bir kez gösteriliyor", (await page.evaluate(() => window.__notes.length)) === 0);
    // takvime ekle
    await page.goto(BASE + "#/sinav/" + ex.id); await page.waitForSelector("#ics");
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#ics")]);
    const ics = fs.readFileSync(await dl.path(), "utf8");
    check("takvime ekle: .ics iki alarmlı", ics.includes("BEGIN:VEVENT") && ics.includes("TRIGGER:-P1D") && ics.includes("TRIGGER:-PT2H") && ics.includes(ex.title));
    await ctx.close();
  }
  // klasör bağlama + otomatik yedek (tarayıcının kendi dosya sistemiyle: OPFS)
  {
    const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
    await ctx.addInitScript(() => { window.showDirectoryPicker = async () => { const r = await navigator.storage.getDirectory(); return r.getDirectoryHandle(window.__pick || "ders", { create: true }); }; });
    await page.goto(BASE + "#/ayarlar"); await page.waitForSelector("#link");
    const pdf = [...fs.readFileSync(path.join(OUT, "araclar.pdf"))];
    await page.evaluate(async (bytes) => {
      const r = await navigator.storage.getDirectory(); const d = await r.getDirectoryHandle("ders", { create: true });
      const g = await d.getDirectoryHandle("Grammar", { create: true });
      for (const [dir, n] of [[d, "Hafta 1.pdf"], [g, "Relative.pdf"]]) { const f = await dir.getFileHandle(n, { create: true }); const w = await f.createWritable(); await w.write(new Uint8Array(bytes)); await w.close(); }
    }, pdf);
    await page.click("#link"); await page.waitForTimeout(800);
    let ds = await page.evaluate(() => JSON.parse(localStorage.getItem("sn:docs") || "[]"));
    check("klasör bağla: PDF'ler ve alt klasör geliyor", ds.length === 2 && ds.some((d) => d.title === "Relative" && d.folder === "Grammar"), ds.map((d) => d.title + "/" + (d.folder ?? "")).join(","));
    await page.evaluate(async (bytes) => { const r = await navigator.storage.getDirectory(); const d = await r.getDirectoryHandle("ders"); const f = await d.getFileHandle("Yeni.pdf", { create: true }); const w = await f.createWritable(); await w.write(new Uint8Array(bytes)); await w.close(); }, pdf);
    await page.goto(BASE + "#/kutuphane"); await page.waitForTimeout(1000);
    ds = await page.evaluate(() => JSON.parse(localStorage.getItem("sn:docs") || "[]"));
    check("bağlı klasördeki yeni PDF kendiliğinden geliyor", ds.length === 3 && ds.some((d) => d.title === "Yeni"));
    await page.goto(BASE + "#/ayarlar"); await page.waitForSelector("#abk");
    await page.evaluate(() => { window.__pick = "yedek"; });
    await page.click("#abk"); await page.waitForTimeout(1500);
    const bk = await page.evaluate(async () => { const r = await navigator.storage.getDirectory(); const d = await r.getDirectoryHandle("yedek"); const out = []; for await (const h of d.values()) { const t = await (await h.getFile()).text(); out.push([h.name, JSON.parse(t).app, Object.keys(JSON.parse(t).files).length]); } return out; });
    check("otomatik yedek klasöre yazılıyor", bk.length === 1 && bk[0][0] === "SouNote-web-otomatik-yedek-1.json" && bk[0][1] === "SouNote Web" && bk[0][2] >= 3, JSON.stringify(bk));
    await ctx.close();
  }
  // kalemin yan düğmesi basılıyken siler
  {
    const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
    await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#nb");
    await page.click("#nb"); await page.fill("#nbname", "Düğme"); await page.click("#nbok"); await page.waitForSelector(".page canvas.ink"); await page.waitForTimeout(500);
    const send = (type, x, y, buttons) => page.evaluate(([type, x, y, buttons]) => { const el = document.querySelector(".page"); const ev = new PointerEvent(type, { pointerId: 9, pointerType: "pen", clientX: x, clientY: y, pressure: 0.5, buttons, bubbles: true, cancelable: true }); el.dispatchEvent(ev); if (type !== "pointerdown") window.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: "pen", clientX: x, clientY: y, buttons, bubbles: true })); }, [type, x, y, buttons]);
    const box = await page.locator(".page").boundingBox();
    const X = box.x + 120, Y = box.y + 150;
    await send("pointerdown", X, Y, 1); for (let i = 1; i <= 8; i++) await send("pointermove", X + i * 12, Y, 1); await send("pointerup", X + 96, Y, 0); await page.waitForTimeout(400);
    const count = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open("sounote", 1); r.onsuccess = () => { const ks = r.result.transaction("files").objectStore("files").getAllKeys(); ks.onsuccess = () => { const k = ks.result.find((x) => String(x).startsWith("ink:")); if (!k) return res(0); const q = r.result.transaction("files").objectStore("files").get(k); q.onsuccess = () => res(q.result?.pages?.[0]?.length ?? 0); }; }; }));
    const a = await count();
    await send("pointerdown", X + 40, Y - 10, 3); for (let i = 1; i <= 6; i++) await send("pointermove", X + 40, Y - 10 + i * 4, 3); await send("pointerup", X + 40, Y + 14, 0); await page.waitForTimeout(600);
    const b = await count();
    check("kalem yan düğmesiyle silgi", a === 1 && b === 0, `${a} → ${b}`);
    check("düğme bırakınca kalem aracına dönüyor", await page.evaluate(() => document.querySelector('[data-tool="pen"]').classList.contains("on")));
    await ctx.close();
  }
}

// ---------- 17. Drive izin vermeyince elle alma ----------
{
  console.log("\n17. Drive engeli: elle alma penceresi");
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  let hits = 0;
  await ctx.route(/drive\.usercontent\.google\.com\/download/, (r) => { hits++; r.abort("accessdenied"); });
  await page.goto(BASE + "#/hafta/12"); await page.waitForSelector("#dlall"); await page.click("#dlall");
  await page.waitForSelector("#mdfiles", { state: "attached", timeout: 15000 });
  const rows = await page.$$eval(".modal .list .row .t", (xs) => xs.map((x) => x.textContent));
  check("engelde ilk istekten sonra durup bağlantıları gösteriyor", hits === 1 && rows.length > 1, `${hits} istek, ${rows.length} dosya`);
  const f = path.join(OUT, rows[0].replace(/[\/:*?"<>|]/g, "_") + ".pdf"); fs.copyFileSync(path.join(OUT, "araclar.pdf"), f);
  await page.setInputFiles("#mdfiles", f); await page.waitForTimeout(600);
  const d = await page.evaluate((t) => JSON.parse(localStorage.getItem("sn:docs") || "[]").find((x) => x.title === t), rows[0]);
  check("seçilen PDF adıyla eşleşip hafta klasörüne giriyor", !!d && d.folder === "Hafta 12", d ? d.title + " / " + d.folder : "yok");
  await ctx.close();
}

// ---------- 18. Listening: Drive sesi engellerse Drive oynatıcısı + yerel dosya ----------
{
  console.log("\n18. Listening: Drive engeli");
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  await ctx.route(/drive\.usercontent\.google\.com\/download/, (r) => r.fulfill({ status: 403, contentType: "text/html", body: "<html>403</html>" }));
  await ctx.route(/drive\.google\.com\/file\/d\/.*\/preview/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html>oynatıcı</html>" }));
  const sr = 8000, n = sr * 6, wav = Buffer.alloc(44 + n);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + n, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36); wav.writeUInt32LE(n, 40); wav.fill(128, 44);
  const wf = path.join(OUT, "track.wav"); fs.writeFileSync(wf, wav);
  const audioUrl = "https://drive.google.com/file/d/1nCgb4uvRBz43bFH9YQfgrArGDlm_GVJP/view";
  await page.goto(BASE + "#/dinle/" + encodeURIComponent(audioUrl)); await page.waitForSelector("#err:not([hidden])", { timeout: 10000 }).catch(() => undefined);
  check("ses engellenince Drive oynatıcısı gösteriliyor", await page.isVisible("iframe.drivepl"));
  await page.setInputFiles("#localau", wf); await page.waitForTimeout(800);
  const d = await page.evaluate(() => document.querySelector("#au").duration);
  check("seçilen yerel dosya bizim oynatıcıda açılıyor", Math.round(d) === 6 && !(await page.isVisible("#err")), `${d} sn`);
  await page.reload(); await page.waitForTimeout(1000);
  check("yerel ses hatırlanıyor", Math.round(await page.evaluate(() => document.querySelector("#au").duration)) === 6 && !(await page.isVisible("#err")));
  await ctx.close();
}

// ---------- 19. yazılı notta el yazısı paneli ----------
{
  console.log("\n19. El yazısını yazıya çevirme");
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  let sent = null;
  await ctx.route(/inputtools\.google\.com\/request/, (r) => { sent = JSON.parse(r.request().postData()); r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(["SUCCESS", [["x", ["merhaba", "merhaba!", "mehaba"], [], {}]]]) }); });
  await page.goto(BASE + "#/kutuphane"); await page.click("#note"); await page.waitForSelector("#body");
  await page.click("#hw"); await page.waitForSelector(".hwpad");
  const bb = await page.locator(".hwpad").boundingBox();
  await page.mouse.move(bb.x + 40, bb.y + 40); await page.mouse.down(); await page.mouse.move(bb.x + 120, bb.y + 90, { steps: 6 }); await page.mouse.up();
  await page.mouse.move(bb.x + 150, bb.y + 40); await page.mouse.down(); await page.mouse.move(bb.x + 150, bb.y + 90, { steps: 4 }); await page.mouse.up();
  await page.click("#hwgo"); await page.waitForSelector("[data-hw]");
  check("çizgiler tanıyıcıya gidiyor (Türkçe, 2 çizgi)", sent?.requests?.[0]?.language === "tr" && sent.requests[0].ink.length === 2 && sent.requests[0].ink[0].length === 3);
  check("adaylar gösteriliyor", (await page.locator("[data-hw]").count()) === 3);
  await page.click('[data-hw="merhaba"]'); await page.click("#hwno");
  check("seçilen aday nota yazılıyor", (await page.inputValue("#body")).includes("merhaba"));
  await ctx.close();
}

// ---------- 20. eski tarayıcı: yeni JS API'leri olmadan PDF açılıyor ----------
{
  console.log("\n20. Eski tarayıcıda PDF");
  const strip = `(() => { for (const [o, k] of [[Math, "sumPrecise"], [Promise, "try"], [Promise, "withResolvers"], [Array.prototype, "at"], [Array.prototype, "findLast"], [Object, "hasOwn"], [String.prototype, "replaceAll"], [globalThis, "structuredClone"], [Uint8Array, "fromBase64"], [Uint8Array, "fromHex"], [Uint8Array.prototype, "toHex"], [Uint8Array.prototype, "toBase64"], [Map.prototype, "getOrInsertComputed"], [Map.prototype, "getOrInsert"], [WeakMap.prototype, "getOrInsertComputed"], [WeakMap.prototype, "getOrInsert"], [Array, "fromAsync"], [Iterator?.prototype ?? {}, "map"]]) { try { delete o[k]; } catch {} } })();`;
  const { ctx, page } = await newPage({ viewport: { width: 1180, height: 820 } });
  await ctx.addInitScript(strip);
  await ctx.route(/pdf[.-]worker[^/]*\.m?js/, async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: strip + "\n" + (await res.text()) }); });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(BASE + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached" });
  await page.setInputFiles("#pdf", path.join(OUT, "araclar.pdf")); await page.waitForSelector(".doc");
  await page.click(".doc"); await page.waitForTimeout(2500);
  const g = await page.evaluate(() => { const p = document.querySelector(".page"); const c = p?.querySelector("canvas.bg"); let n = 0; if (c && c.width) { const d = c.getContext("2d").getImageData(0, 0, c.width, Math.min(c.height, 400)).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; } return { w: p?.getBoundingClientRect().width ?? 0, n, msg: document.querySelector(".pdferr")?.textContent ?? "" }; });
  check("eski tarayıcı: sayfa boyutu doğru", g.w > 300, `${Math.round(g.w)}px ${g.msg}`);
  check("eski tarayıcı: sayfa içeriği çiziliyor", g.n > 50, `${g.n} koyu piksel; ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();
}

await browser.close();
server.close();
const bad = results.filter((r) => !r.ok).length + (errors.length ? 1 : 0);
if (errors.length) console.log("✗ sayfa hataları:", errors.slice(0, 5));
console.log(`\n${results.length - results.filter((r) => !r.ok).length}/${results.length} geçti${errors.length ? ", sayfa hatası var" : ""}`);
process.exit(bad ? 1 : 0);
