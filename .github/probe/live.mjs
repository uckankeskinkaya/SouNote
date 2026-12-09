import { chromium } from "playwright";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1180, height: 820 } });
await ctx.addInitScript(() => { try { localStorage.setItem("sn:onboarded", "true"); } catch {} });
const p = await ctx.newPage(); p.on("dialog", (d) => d.accept());
await p.goto("https://uckankeskinkaya.github.io/SouNote/app/#/kutuphane"); await p.waitForSelector("#note"); await p.click("#note"); await p.waitForSelector("#hw", { timeout: 30000 });
await p.click("#hw"); await p.waitForSelector(".hwpad");
const bb = await p.locator(".hwpad").boundingBox();
const k = bb.width / 1000;
// "hi": h = dikey + kambur, i = dikey + nokta
const S = [[[100, 100, 100], [60, 160, 260]], [[100, 130, 160, 170, 170], [200, 175, 175, 200, 260]], [[230, 230], [170, 260]], [[230, 231], [120, 122]]];
for (const [xs, ys] of S) { await p.mouse.move(bb.x + xs[0] * k, bb.y + ys[0] * k); await p.mouse.down(); for (let i = 1; i < xs.length; i++) await p.mouse.move(bb.x + xs[i] * k, bb.y + ys[i] * k, { steps: 6 }); await p.mouse.up(); }
await p.click("#hwgo");
await p.waitForSelector("[data-hw], #hwc .s:not(:empty)", { timeout: 20000 }); await p.waitForTimeout(1500);
console.log("tanıma sonucu:", (await p.textContent("#hwc")).trim());
await b.close();
