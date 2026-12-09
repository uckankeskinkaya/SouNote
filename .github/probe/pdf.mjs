// Geçici: canlı sitede PDF'in WebKit (Safari), Firefox ve Chromium'da açıldığını dener.
import { webkit, firefox, chromium, devices } from "playwright";
import fs from "node:fs";
const URL = "https://uckankeskinkaya.github.io/SouNote/app/";
// küçük, elle yazılmış PDF (metin + kalın çizgi)
const content = "BT /F1 36 Tf 60 700 Td (SouNote deneme) Tj ET 20 w 60 600 m 500 600 l S";
const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  `<< /Length ${content.length} >>\nstream\n${content}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
let pdf = "%PDF-1.4\n"; const off = [];
objs.forEach((o, i) => { off.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
const x = pdf.length; pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
fs.writeFileSync("/tmp/deneme.pdf", pdf);
const runs = [["webkit iPad", webkit, devices["iPad Pro 11"]], ["webkit iPhone", webkit, devices["iPhone 13"]], ["webkit masaüstü Safari", webkit, {}], ["firefox", firefox, {}], ["chromium Android", chromium, devices["Galaxy Tab S4"]]];
let bad = 0;
for (const [name, type, dev] of runs) {
  const b = await type.launch(); const ctx = await b.newContext({ ...dev, serviceWorkers: "block" });
  await ctx.addInitScript(() => { try { localStorage.setItem("sn:onboarded", "true"); } catch {} });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push("PE " + e.message + " " + (e.stack || "").slice(0, 300))); page.on("console", (m) => errs.push(m.type() + ": " + m.text()));
  try {
    await page.goto(URL + "#/kutuphane"); await page.waitForSelector("#pdf", { state: "attached", timeout: 30000 });
    await page.setInputFiles("#pdf", "/tmp/deneme.pdf"); await page.waitForSelector(".doc", { timeout: 20000 });
    await page.click(".doc"); await page.waitForTimeout(5000);
    const g = await page.evaluate(() => { const p = document.querySelector(".page"); const c = p?.querySelector("canvas.bg"); let n = 0; if (c && c.width) { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n++; } return { w: Math.round(p?.getBoundingClientRect().width ?? 0), n, msg: document.querySelector(".pdferr")?.textContent ?? "" }; });
    const ok = g.w > 200 && g.n > 500; if (!ok) bad++;
    console.log(`${ok ? "OK " : "HATA"} ${name}: sayfa ${g.w}px, ${g.n} koyu piksel ${g.msg} ${errs.slice(0, 3).join(" | ")}`);
    await page.screenshot({ path: `/tmp/shot-${name.replace(/\W+/g, "_")}.png` });
  } catch (e) { bad++; console.log(`HATA ${name}: ${e.message.split("\n")[0]} ${errs.slice(0, 12).join(" | ")}`); }
  await b.close();
}
process.exit(bad ? 1 : 0);
