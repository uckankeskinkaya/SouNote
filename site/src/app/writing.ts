// Yazı stüdyosu (Android WritingScreen + EssayGraderScreen) ve Speaking pratiği (SpeakingScreen).
import { configured, EssayKind, essayTopicPrompt, ESSAY_TYPES, Feedback, gradeEssay, gradeSpeaking, loadConfig, speakingTopicPrompt, suggestTopic } from "./ai";
import { confirmDialog, withTerms } from "./assistant";
import { esc, header, icon, markActive, md, store, toast, uid } from "./core";
import type { View } from "./main";

export interface Essay { id: string; kind: EssayKind; topic: string; text: string; seconds: number; created: number; updated: number; feedback?: Feedback }
const essays = () => store.get<Essay[]>("essays", []);
const saveEssay = (e: Essay) => store.set("essays", [e, ...essays().filter((x) => x.id !== e.id)]);
export const words = (s: string) => (s.trim().match(/[A-Za-zÀ-ÿ0-9'’-]+/g) ?? []).length;
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const needSetup = () => configured() ? "" : `<div class="card warn"><b>Asistan ayarlı değil.</b> Konu önerisi ve değerlendirme asistanla yapılır. <a href="#/ayarlar">Ayarlar → Asistan</a></div>`;
/** Sayfa değişince durması gereken zamanlayıcılar için: kök DOM'dan çıkınca kendini temizler. */
function tick(root: HTMLElement, fn: () => void, ms = 1000) {
  const t = setInterval(() => { if (!root.isConnected) { clearInterval(t); return; } fn(); }, ms);
  return t;
}

export function feedbackHtml(f: Feedback): string {
  const color = f.total >= 70 ? "#15803D" : f.total >= 50 ? "#B45309" : "#C2410C";
  return `<div class="card result fb"><div class="big" style="color:${color}">${Math.round(f.total)} <span>/ 100</span></div><p class="s">${esc(f.summary)}</p>
    <table><tr><th>Ölçüt</th><th>Puan</th></tr>${f.criteria.map((c) => `<tr><td><b>${esc(c.name)}</b><div class="s">${esc(c.comment)}</div></td><td>${c.score}/${c.max}</td></tr>`).join("")}</table></div>
  ${f.strengths.length ? `<section><div class="sh"><h2>İyi yaptıkların</h2></div><div class="card pad"><ul class="plain">${f.strengths.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></div></section>` : ""}
  ${f.mistakes.length ? `<section><div class="sh"><h2>Düzeltmeler</h2></div><div class="card list">${f.mistakes.map((m) => `<div class="row fix"><div class="grow"><div class="t"><s>${esc(m.wrong)}</s> → <b>${esc(m.right)}</b></div><div class="s">${esc(m.why)}</div></div></div>`).join("")}</div></section>` : ""}
  ${f.improved ? `<section><div class="sh"><h2>Geliştirilmiş hâli</h2></div><div class="card pad md">${md(f.improved)}</div></section>` : ""}`;
}

// ---------- yazı stüdyosu ----------
export function writingView(id: string): View {
  if (id) {
    const e = essays().find((x) => x.id === id);
    return e ? editorView(e) : { html: `${header("Yazı", "", "#/yazi")}<p class="body">Bu yazı yok.</p>` };
  }
  const list = essays();
  return {
    html: `${header("Yazı stüdyosu", "Süreli yaz, asistan sınav ölçütleriyle puanlasın", "#/calis")}
  ${needSetup()}
  <section><div class="sh"><h2>Yeni yazı</h2></div><div class="grid2">
    ${(Object.keys(ESSAY_TYPES) as EssayKind[]).map((k) => `<button class="card pad tile new" data-kind="${k}">${icon(k === "essay" ? "note" : "pen")}<span>${ESSAY_TYPES[k].label}</span><span class="s">${ESSAY_TYPES[k].min}–${ESSAY_TYPES[k].max} kelime · ${ESSAY_TYPES[k].minutes} dk</span></button>`).join("")}
  </div></section>
  <section><div class="sh"><h2>Yazıların</h2></div>${list.length ? `<div class="card list">${list.map((e) => `<a class="row" href="#/yazi/${e.id}">${icon("pen", "i ri")}<div class="grow"><div class="t">${esc(e.topic || "Konusuz yazı")}</div><div class="s">${ESSAY_TYPES[e.kind].label} · ${words(e.text)} kelime${e.feedback ? ` · <b>${Math.round(e.feedback.total)}/100</b>` : ""}</div></div>${icon("next", "i chev")}</a>`).join("")}</div>` : `<p class="empty">Henüz yazı yok.</p>`}</section>`,
    mount(root) {
      root.querySelectorAll<HTMLElement>(".new").forEach((b) => b.addEventListener("click", () => {
        const e: Essay = { id: uid(), kind: b.dataset.kind as EssayKind, topic: "", text: "", seconds: 0, created: Date.now(), updated: Date.now() };
        saveEssay(e); location.hash = `#/yazi/${e.id}`;
      }));
    },
  };
}

function editorView(e: Essay): View {
  const t = ESSAY_TYPES[e.kind];
  return {
    html: `${header(t.label, `${t.min}–${t.max} kelime · ${t.minutes} dk`, "#/yazi", `<button class="iconbtn" id="del" aria-label="Sil">${icon("trash")}</button>`)}
  ${needSetup()}
  <div class="card pad">
    <label class="field"><span>Konu</span><textarea id="topic" rows="2" placeholder="Konuyu yaz ya da öner">${esc(e.topic)}</textarea></label>
    <div class="actions"><button class="btn ghost" id="sugg">${icon("spark")}Konu öner</button></div>
  </div>
  <div class="card pad">
    <div class="wbar"><span id="wc" class="pill"></span><span id="clock" class="pill" style="--c:#475569"></span><button class="chip" id="timer">${icon("timer")}<span>Süreyi başlat</span></button></div>
    <textarea id="text" class="essay" rows="16" spellcheck="true" lang="en" placeholder="Write here…">${esc(e.text)}</textarea>
    <p class="s">${esc(t.brief)}</p>
    <div class="actions"><button class="btn" id="grade">${icon("check")}Değerlendir</button><button class="btn ghost" id="dl">${icon("download")}İndir</button></div>
    <p class="s" id="stat"></p>
  </div>
  <div id="fb">${e.feedback ? feedbackHtml(e.feedback) : ""}</div>`,
    mount(root) {
      const topic = root.querySelector<HTMLTextAreaElement>("#topic")!;
      const text = root.querySelector<HTMLTextAreaElement>("#text")!;
      const wc = root.querySelector<HTMLElement>("#wc")!;
      const clock = root.querySelector<HTMLElement>("#clock")!;
      const stat = root.querySelector<HTMLElement>("#stat")!;
      let running = false;
      const save = () => { e.topic = topic.value.trim(); e.text = text.value; e.updated = Date.now(); saveEssay(e); };
      const paint = () => {
        const n = words(text.value);
        wc.textContent = `${n} kelime`;
        wc.style.setProperty("--c", n < t.min ? "#B45309" : n > t.max ? "#C2410C" : "#15803D");
        const left = t.minutes * 60 - e.seconds;
        clock.textContent = left >= 0 ? `${fmtTime(left)} kaldı` : `${fmtTime(-left)} aşıldı`;
        clock.style.setProperty("--c", left < 0 ? "#C2410C" : left < 300 ? "#B45309" : "#475569");
      };
      paint();
      topic.addEventListener("input", save);
      text.addEventListener("input", () => { save(); paint(); });
      const tb = root.querySelector<HTMLButtonElement>("#timer")!;
      tb.addEventListener("click", () => { running = !running; tb.querySelector("span")!.textContent = running ? "Duraklat" : "Devam et"; if (running) markActive(); });
      tick(root, () => { if (!running) return; e.seconds++; if (e.seconds % 10 === 0) save(); paint(); if (e.seconds === t.minutes * 60) toast("Süre doldu"); });
      root.querySelector("#sugg")!.addEventListener("click", async (ev) => {
        const b = ev.currentTarget as HTMLButtonElement; b.disabled = true;
        try { topic.value = await withTerms(() => suggestTopic(loadConfig(), essayTopicPrompt(e.kind))); save(); }
        catch (err) { toast((err as Error).message); } finally { b.disabled = false; }
      });
      root.querySelector("#grade")!.addEventListener("click", async (ev) => {
        save();
        if (words(e.text) < 30) { toast("Değerlendirme için en az 30 kelime yaz"); return; }
        const b = ev.currentTarget as HTMLButtonElement; b.disabled = true; running = false;
        stat.textContent = "Asistan değerlendiriyor…";
        try {
          e.feedback = await withTerms(() => gradeEssay(loadConfig(), e.kind, e.topic || "(konu yok)", e.text));
          saveEssay(e); markActive(); stat.textContent = "";
          const fb = root.querySelector<HTMLElement>("#fb")!; fb.innerHTML = feedbackHtml(e.feedback); fb.scrollIntoView({ behavior: "smooth" });
        } catch (err) { stat.textContent = (err as Error).message; } finally { b.disabled = false; }
      });
      root.querySelector("#dl")!.addEventListener("click", () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([`${e.topic}\n\n${e.text}\n`], { type: "text/plain" }));
        a.download = `${(e.topic || "yazi").slice(0, 40).replace(/[^\w\s-]/g, "").trim() || "yazi"}.txt`; a.click();
      });
      root.querySelector("#del")!.addEventListener("click", async () => {
        if (!(await confirmDialog("Yazıyı sil", "Bu yazı ve değerlendirmesi silinsin mi?", "Sil"))) return;
        store.set("essays", essays().filter((x) => x.id !== e.id)); location.hash = "#/yazi";
      });
    },
  };
}

// ---------- speaking ----------
interface Talk { id: string; topic: string; transcript: string; seconds: number; at: number; feedback?: Feedback }
const SPEAK_TOPICS = [
  "Talk about a place you would like to visit and explain why.",
  "Describe a person who has influenced you.",
  "Talk about the advantages and disadvantages of social media.",
  "Describe a memorable day in your life.",
  "Talk about how technology has changed the way we learn.",
  "Should university education be free? Give your opinion.",
];
const Recognition: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

export function speakingView(): View {
  const talks = store.get<Talk[]>("speaking", []);
  const draft = store.get<string>("speakTopic", "") || SPEAK_TOPICS[new Date().getDate() % SPEAK_TOPICS.length];
  return {
    html: `${header("Speaking", "Konuş, metne dökülsün, asistan puanlasın", "#/calis")}
  ${needSetup()}
  ${Recognition ? "" : `<div class="card warn">Bu tarayıcı konuşma tanımayı desteklemiyor (iPhone/iPad'de Safari kullan). Konuşmanı aşağıya yazarak da değerlendirtebilirsin.</div>`}
  <div class="card pad">
    <label class="field"><span>Konu</span><textarea id="topic" rows="2">${esc(draft)}</textarea></label>
    <div class="actions"><button class="btn ghost" id="sugg">${icon("spark")}Konu öner</button></div>
  </div>
  <div class="card pad center speak">
    <div class="big" id="clock">0:00</div>
    <button class="mic" id="rec" aria-label="Kaydı başlat">${icon("mic")}</button>
    <p class="s" id="hint">${Recognition ? "Mikrofona dokun ve 1–2 dakika konuş" : "Mikrofon yok, yazarak dene"}</p>
  </div>
  <div class="card pad">
    <label class="field"><span>Söylediklerin</span><textarea id="tr" rows="7" lang="en" placeholder="Konuştukça burada görünür; düzeltebilirsin."></textarea></label>
    <div class="actions"><button class="btn" id="grade">${icon("check")}Değerlendir</button></div>
    <p class="s" id="stat"></p>
  </div>
  <div id="fb"></div>
  ${talks.length ? `<section><div class="sh"><h2>Önceki konuşmalar</h2></div><div class="card list">${talks.slice(0, 20).map((t) => `<button class="row btnrow old" data-id="${t.id}">${icon("mic", "i ri")}<div class="grow"><div class="t">${esc(t.topic)}</div><div class="s">${fmtTime(t.seconds)} · ${t.feedback ? `${Math.round(t.feedback.total)}/100` : "puansız"}</div></div></button>`).join("")}</div></section>` : ""}`,
    mount(root) {
      const topic = root.querySelector<HTMLTextAreaElement>("#topic")!;
      const tr = root.querySelector<HTMLTextAreaElement>("#tr")!;
      const clock = root.querySelector<HTMLElement>("#clock")!;
      const rec = root.querySelector<HTMLButtonElement>("#rec")!;
      const hint = root.querySelector<HTMLElement>("#hint")!;
      const stat = root.querySelector<HTMLElement>("#stat")!;
      let seconds = 0, on = false, finalText = "", r: any = null;
      topic.addEventListener("input", () => store.set("speakTopic", topic.value));
      const stop = () => { on = false; rec.classList.remove("on"); hint.textContent = "Durdu. Metni kontrol edip değerlendir."; try { r?.stop(); } catch { /* */ } };
      const start = () => {
        if (!Recognition) { toast("Konuşma tanıma bu tarayıcıda yok"); return; }
        finalText = tr.value ? tr.value.trim() + " " : "";
        r = new Recognition(); r.lang = "en-US"; r.continuous = true; r.interimResults = true;
        r.onresult = (ev: any) => {
          let interim = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const s = ev.results[i][0].transcript;
            if (ev.results[i].isFinal) finalText += s.trim() + " "; else interim += s;
          }
          tr.value = (finalText + interim).trim();
        };
        r.onerror = (ev: any) => { if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { toast("Mikrofon izni verilmedi"); stop(); } };
        r.onend = () => { if (on && root.isConnected) { try { r.start(); } catch { /* */ } } }; // duraklamada kapanırsa yeniden başlat
        try { r.start(); } catch (err) { toast((err as Error).message); return; }
        on = true; rec.classList.add("on"); hint.textContent = "Dinliyorum… bitince dokun"; markActive();
      };
      rec.addEventListener("click", () => (on ? stop() : start()));
      window.addEventListener("hashchange", () => { if (on) stop(); }, { once: true });
      tick(root, () => { if (on) { seconds++; clock.textContent = fmtTime(seconds); } });
      root.querySelector("#sugg")!.addEventListener("click", async (ev) => {
        const b = ev.currentTarget as HTMLButtonElement; b.disabled = true;
        try { topic.value = await withTerms(() => suggestTopic(loadConfig(), speakingTopicPrompt)); store.set("speakTopic", topic.value); }
        catch (err) { toast((err as Error).message); } finally { b.disabled = false; }
      });
      root.querySelector("#grade")!.addEventListener("click", async (ev) => {
        if (on) stop();
        const text = tr.value.trim();
        if (words(text) < 15) { toast("Değerlendirme için biraz daha konuş (en az 15 kelime)"); return; }
        const b = ev.currentTarget as HTMLButtonElement; b.disabled = true; stat.textContent = "Asistan değerlendiriyor…";
        const secs = seconds || Math.round(words(text) / 2); // yazarak girildiyse ~120 kelime/dk say
        try {
          const f = await withTerms(() => gradeSpeaking(loadConfig(), topic.value.trim(), text, secs, words(text)));
          store.set("speaking", [{ id: uid(), topic: topic.value.trim(), transcript: text, seconds: secs, at: Date.now(), feedback: f }, ...store.get<Talk[]>("speaking", [])].slice(0, 50));
          stat.textContent = ""; markActive();
          const fb = root.querySelector<HTMLElement>("#fb")!; fb.innerHTML = feedbackHtml(f); fb.scrollIntoView({ behavior: "smooth" });
        } catch (err) { stat.textContent = (err as Error).message; } finally { b.disabled = false; }
      });
      root.querySelectorAll<HTMLElement>(".old").forEach((el) => el.addEventListener("click", () => {
        const t = store.get<Talk[]>("speaking", []).find((x) => x.id === el.dataset.id); if (!t) return;
        topic.value = t.topic; tr.value = t.transcript; seconds = t.seconds; clock.textContent = fmtTime(seconds);
        const fb = root.querySelector<HTMLElement>("#fb")!; fb.innerHTML = t.feedback ? feedbackHtml(t.feedback) : ""; topic.scrollIntoView({ behavior: "smooth" });
      }));
    },
  };
}
