// Pomodoro (Android: 25/5, 50/10). Zamanlayıcı her sayfada sürer: köşedeki hap kalan süreyi gösterir, süre bitince ses + bildirim.
import { esc, header, icon, markActive, store, toast } from "./core";
import type { View } from "./main";

export type Plan = "25" | "50";
export interface Pomo { plan: Plan; phase: "focus" | "break"; end: number | null; left: number; done: number; day: string; minutes: number }
const PLANS: Record<Plan, [number, number]> = { "25": [25, 5], "50": [50, 10] };
const today = () => new Date().toDateString();
export function load(): Pomo {
  const p = store.get<Pomo>("pomo", { plan: "25", phase: "focus", end: null, left: 25 * 60, done: 0, day: today(), minutes: 0 });
  if (p.day !== today()) { p.day = today(); p.done = 0; p.minutes = 0; }
  return p;
}
const save = (p: Pomo) => store.set("pomo", p);
const phaseSecs = (p: Pomo) => PLANS[p.plan][p.phase === "focus" ? 0 : 1] * 60;
export const remaining = (p: Pomo) => (p.end ? Math.max(0, Math.round((p.end - Date.now()) / 1000)) : p.left);
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function beep() {
  try {
    const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.2, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
    o.start(); o.stop(ctx.currentTime + 1.2);
  } catch { /* ses yok */ }
}
/** Süre dolduysa sonraki evreye geçer. Her saniye main.ts çağırır. */
export function tick(): Pomo {
  const p = load();
  if (p.end && Date.now() >= p.end) {
    if (p.phase === "focus") { p.done++; p.minutes += PLANS[p.plan][0]; markActive(); }
    const msg = p.phase === "focus" ? `Odak bitti! ${PLANS[p.plan][1]} dk mola.` : "Mola bitti, yeni odak başlıyor.";
    p.phase = p.phase === "focus" ? "break" : "focus";
    p.left = phaseSecs(p); p.end = Date.now() + p.left * 1000; save(p);
    beep(); toast(msg, 5000);
    try { if ("Notification" in window && Notification.permission === "granted") new Notification("SouNote", { body: msg }); } catch { /* */ }
  }
  return p;
}
export function pill(): string {
  const p = load();
  if (!p.end) return "";
  return `<a class="pomopill ${p.phase}" href="#/pomodoro" id="pomopill">${icon("timer")}<span>${fmt(remaining(p))}</span></a>`;
}

export function pomodoroView(): View {
  return {
    html: `${header("Pomodoro", "Odaklan, mola ver; zamanlayıcı diğer sayfalarda da sürer", "#/calis")}
  <div class="card pad center pomo">
    <div class="seg" id="plan">${(Object.keys(PLANS) as Plan[]).map((k) => `<a data-p="${k}">${PLANS[k][0]}/${PLANS[k][1]}</a>`).join("")}</div>
    <div class="phase" id="phase"></div>
    <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" class="bgc"/><circle cx="60" cy="60" r="54" class="fg" id="arc"/></svg><div class="big" id="time"></div></div>
    <div class="actions center"><button class="btn" id="go"></button><button class="btn ghost" id="reset">${icon("refresh")}Sıfırla</button><button class="btn ghost" id="skip">Atla</button></div>
    <p class="s" id="stat"></p>
  </div>`,
    mount(root) {
      const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
      const paint = () => {
        const p = tick(); const r = remaining(p); const total = phaseSecs(p);
        $("#time").textContent = fmt(r);
        $("#phase").textContent = p.phase === "focus" ? "Odak" : "Mola";
        $("#phase").className = "phase " + p.phase;
        $("#go").innerHTML = p.end ? `${icon("pause")}Duraklat` : `${icon("play")}${r < total ? "Devam et" : "Başlat"}`;
        const C = 2 * Math.PI * 54; const arc = $<HTMLElement>("#arc");
        arc.style.strokeDasharray = String(C); arc.style.strokeDashoffset = String(C * (1 - r / total));
        root.querySelectorAll<HTMLElement>("#plan a").forEach((a) => a.classList.toggle("on", a.dataset.p === p.plan));
        $("#stat").innerHTML = `Bugün <b>${p.done}</b> pomodoro · ${p.minutes} dk odak`;
        document.title = p.end ? `${fmt(r)} · ${p.phase === "focus" ? "Odak" : "Mola"}` : "SouNote";
      };
      paint();
      const t = setInterval(() => { if (!root.isConnected) { clearInterval(t); document.title = "SouNote"; return; } paint(); }, 1000);
      $("#go").addEventListener("click", () => {
        const p = load();
        if (p.end) { p.left = remaining(p); p.end = null; }
        else { p.end = Date.now() + p.left * 1000; if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {}); }
        save(p); paint();
      });
      $("#reset").addEventListener("click", () => { const p = load(); p.phase = "focus"; p.end = null; p.left = phaseSecs(p); save(p); paint(); });
      $("#skip").addEventListener("click", () => { const p = load(); p.phase = p.phase === "focus" ? "break" : "focus"; p.left = phaseSecs(p); p.end = p.end ? Date.now() + p.left * 1000 : null; save(p); paint(); });
      root.querySelectorAll<HTMLElement>("#plan a").forEach((a) => a.addEventListener("click", () => {
        const p = load(); if (p.end && !confirm("Zamanlayıcı sıfırlansın mı?")) return;
        p.plan = a.dataset.p as Plan; p.phase = "focus"; p.end = null; p.left = phaseSecs(p); save(p); paint(); toast(`${esc(PLANS[p.plan][0] + "/" + PLANS[p.plan][1])} seçildi`);
      }));
    },
  };
}
