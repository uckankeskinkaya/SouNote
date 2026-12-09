import { chromium } from "playwright";
const b = await chromium.launch(); const ctx = await b.newContext();
await ctx.addInitScript(() => localStorage.setItem("sn:onboarded", "true"));
const p = await ctx.newPage(); p.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
await p.goto("https://uckankeskinkaya.github.io/SouNote/app/#/hafta/12"); await p.waitForSelector("#dlall", { timeout: 30000 });
console.log("haftalar:", await p.evaluate(async () => { location.hash = "#/calis"; await new Promise((r) => setTimeout(r, 800)); return [...document.querySelectorAll(".card.list .row .num")].map((x) => x.textContent).join(","); }));
await p.evaluate(() => { location.hash = "#/hafta/12"; }); await p.waitForSelector("#dlall");
await p.click("#dlall");
await p.waitForFunction(() => /kütüphanende/.test(document.querySelector("#dlall")?.textContent ?? ""), null, { timeout: 180000 });
console.log("sonuç:", await p.textContent("#dlall"));
const docs = await p.evaluate(() => JSON.parse(localStorage.getItem("sn:docs") || "[]"));
console.log("kütüphane:", docs.length, docs.slice(0, 3).map((d) => d.title + " / " + d.folder).join(" | "));
const id = docs[0]?.id; if (id) { await p.goto(`https://uckankeskinkaya.github.io/SouNote/app/#/belge/${id}`); await p.waitForSelector(".page canvas.bg", { timeout: 30000 }); await p.waitForTimeout(2500); console.log("PDF açıldı, sayfa:", await p.locator(".page").count()); }
await b.close();
