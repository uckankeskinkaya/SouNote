import { chromium } from "playwright";
const b = await chromium.launch(); const ctx = await b.newContext();
await ctx.addInitScript(() => localStorage.setItem("sn:onboarded", "true"));
const p = await ctx.newPage();
await p.goto("https://uckankeskinkaya.github.io/SouNote/app/#/hafta/12"); await p.waitForSelector("#dlall", { timeout: 30000 });
await p.click("#dlall");
await p.waitForSelector("#mdfiles", { state: "attached", timeout: 60000 }).then(async () => console.log("elle alma penceresi:", await p.locator(".modal .list .row").count(), "dosya")).catch(async () => console.log("pencere yok:", await p.textContent("#dlall")));
// Listening: <audio> Drive'dan çalabiliyor mu
const ok = await p.evaluate(() => new Promise((res) => { const a = new Audio("https://drive.usercontent.google.com/download?id=1nCgb4uvRBz43bFH9YQfgrArGDlm_GVJP&export=download"); a.onloadedmetadata = () => res("ses yüklendi, süre " + Math.round(a.duration) + " sn"); a.onerror = () => res("ses hatası " + (a.error && a.error.code)); setTimeout(() => res("zaman aşımı"), 30000); }));
console.log("listening:", ok);
await b.close();
