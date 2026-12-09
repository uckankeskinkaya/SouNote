// Deneme sınavı (konu analiziyle) ve alıştırma (Android PracticeTestScreen + ExerciseScreen).
import { checkLocally, configured, Exercise, EX_TYPES, ExType, generateExercises, gradeExercises, loadConfig, practiceTest, Question, Verdict } from "./ai";
import { withTerms } from "./assistant";
import { cat, esc, header, icon, markActive, store, studyCourses, toast, topicById } from "./core";
import type { View } from "./main";
import { recordScore } from "./study";

function topicOptions(selected: string): string {
  return studyCourses().map((c) => `<optgroup label="${esc(c.name)}">${c.topics.map((t) => `<option value="${t.id}" ${t.id === selected ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</optgroup>`).join("");
}
const needSetup = () => configured() ? "" : `<div class="card warn"><b>Asistan ayarlı değil.</b> Sorular asistanla hazırlanır. <a href="#/ayarlar">Ayarlar → Asistan</a></div>`;

// ---------- deneme sınavı ----------
export function practiceSetupView(topicId: string, q: URLSearchParams): View {
  const examId = q.get("sinav");
  const exam = examId ? cat.exams.find((e) => e.id === examId) : undefined;
  return {
    html: `${header("Deneme sınavı", "Okulun sınav tarzında, denetlenmiş sorular", "#/calis")}
  ${needSetup()}
  <div class="card pad">
    <label class="field"><span>Kapsam</span><select id="scope">
      <option value="">Ders geneli (konulara dağıt)</option>
      ${exam ? `<option value="exam:${exam.id}" selected>${esc(exam.title)} konuları</option>` : ""}
      ${topicOptions(exam ? "" : topicId)}</select></label>
    <label class="field"><span>Soru sayısı</span><select id="count"><option>10</option><option selected>15</option><option>20</option></select></label>
    <label class="field"><span>Ders metni (isteğe bağlı)</span><textarea id="src" rows="4" placeholder="PDF'ten kopyaladığın metni yapıştırırsan sorular ona dayanır ve kaynak alıntısı gösterilir."></textarea></label>
    <div class="actions"><button class="btn" id="go">${icon("quiz")}Başla</button></div>
    <p class="s" id="stat"></p>
  </div>`,
    mount(root) {
      root.querySelector("#go")!.addEventListener("click", async (ev) => {
        const b = ev.currentTarget as HTMLButtonElement;
        const stat = root.querySelector<HTMLElement>("#stat")!;
        const scope = (root.querySelector("#scope") as HTMLSelectElement).value;
        const count = Number((root.querySelector("#count") as HTMLSelectElement).value);
        const src = (root.querySelector("#src") as HTMLTextAreaElement).value;
        let title: string, topics: string[] = [];
        if (scope.startsWith("exam:")) {
          const e = cat.exams.find((x) => x.id === scope.slice(5))!;
          title = e.title; topics = e.topics.map((t) => topicById(t)?.topic.name).filter(Boolean) as string[];
        } else if (scope) { title = topicById(scope)!.topic.name; }
        else { title = "Level 4 general review"; topics = studyCourses().filter((c) => ["grammar", "vocabulary"].includes(c.id)).flatMap((c) => c.topics.map((t) => t.name)); }
        b.disabled = true;
        try {
          const qs = await withTerms(() => practiceTest(loadConfig(), title, src, count, topics, (s) => (stat.textContent = s)));
          store.set("practice", { title, qs, answers: [] as number[], done: false, at: Date.now() });
          location.hash = "#/deneme-coz";
        } catch (e) { stat.textContent = (e as Error).message; b.disabled = false; }
      });
    },
  };
}

type Practice = { title: string; qs: Question[]; answers: number[]; done: boolean; at: number };
export function practiceRunView(): View {
  const p = store.get<Practice | null>("practice", null);
  if (!p) return { html: `${header("Deneme sınavı", "", "#/deneme")}<p class="body">Aktif deneme yok.</p>` };
  if (p.done) return practiceResult(p);
  return {
    html: `${header(p.title, `${p.qs.length} soru`, "#/deneme")}
  ${p.qs.map((q, i) => `<div class="card q" data-i="${i}"><div class="qn">${i + 1}</div><div class="qt md">${esc(q.q).replace(/\n/g, "<br>")}</div>
    <div class="opts">${q.options.map((o, k) => `<button class="opt ${p.answers[i] === k ? "on" : ""}" data-k="${k}"><b>${"ABCD"[k]}</b>${esc(o)}</button>`).join("")}</div></div>`).join("")}
  <div class="actions sticky"><span class="s" id="cnt"></span><button class="btn" id="finish">Bitir ve puanla</button></div>`,
    mount(root) {
      const cnt = root.querySelector<HTMLElement>("#cnt")!;
      const upd = () => (cnt.textContent = `${p.answers.filter((a) => a != null).length}/${p.qs.length} cevaplandı`);
      upd();
      root.querySelectorAll<HTMLElement>(".q").forEach((card) => card.querySelectorAll<HTMLElement>(".opt").forEach((o) => o.addEventListener("click", () => {
        const i = Number(card.dataset.i); p.answers[i] = Number(o.dataset.k); store.set("practice", p);
        card.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === o)); upd();
      })));
      root.querySelector("#finish")!.addEventListener("click", () => {
        const empty = p.qs.length - p.answers.filter((a) => a != null).length;
        if (empty && !confirm(`${empty} soru boş. Yine de bitirilsin mi?`)) return;
        p.done = true; store.set("practice", p);
        // konu puanlarını kaydet
        const by = new Map<string, [number, number]>();
        p.qs.forEach((q, i) => { const k = q.topic || p.title; const v = by.get(k) ?? [0, 0]; v[1]++; if (p.answers[i] === q.answer) v[0]++; by.set(k, v); });
        by.forEach(([ok, n], k) => recordScore(k, (ok / n) * 100));
        markActive();
        dispatchEvent(new HashChangeEvent("hashchange"));
      });
    },
  };
}
function practiceResult(p: Practice): View {
  const ok = p.qs.filter((q, i) => p.answers[i] === q.answer).length;
  const pct = Math.round((ok / p.qs.length) * 100);
  const by = new Map<string, [number, number]>();
  p.qs.forEach((q, i) => { if (!q.topic) return; const v = by.get(q.topic) ?? [0, 0]; v[1]++; if (p.answers[i] === q.answer) v[0]++; by.set(q.topic, v); });
  const topicId = (name: string) => studyCourses().flatMap((c) => c.topics).find((t) => t.name === name)?.id;
  const analysis = [...by.entries()].sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
  return {
    html: `${header("Sonuç", p.title, "#/deneme")}
  <div class="card result"><div class="big">${ok} <span>/ ${p.qs.length}</span></div><div class="s">%${pct} doğru</div></div>
  ${analysis.length ? `<section><div class="sh"><h2>Konu konu</h2></div><div class="card list">${analysis.map(([name, [o, n]]) => {
    const id = topicId(name); const r = o / n;
    return `<div class="row"><div class="grow"><div class="t">${esc(name)}</div><div class="bar sm"><i style="width:${r * 100}%;background:${r >= 0.75 ? "#15803D" : r >= 0.5 ? "#B45309" : "#C2410C"}"></i></div></div><span class="left">${o}/${n}</span>${id ? `<a class="chip" href="#/alistirma/${id}">Alıştırma</a>` : ""}</div>`;
  }).join("")}</div></section>` : ""}
  <section><div class="sh"><h2>Cevaplar</h2></div>${p.qs.map((q, i) => {
    const a = p.answers[i]; const right = a === q.answer;
    return `<div class="card q ${right ? "ok" : "bad"}"><div class="qn">${i + 1}</div><div class="qt">${esc(q.q).replace(/\n/g, "<br>")}</div>
    <div class="opts">${q.options.map((o, k) => `<div class="opt ${k === q.answer ? "right" : k === a ? "wrong" : ""}"><b>${"ABCD"[k]}</b>${esc(o)}</div>`).join("")}</div>
    ${q.why ? `<p class="why">${esc(q.why)}</p>` : ""}${!right && q.source ? `<p class="src">Kaynak: “${esc(q.source)}”</p>` : ""}</div>`;
  }).join("")}</section>
  <div class="actions"><a class="btn" href="#/deneme">Yeni deneme</a><a class="btn ghost" href="#/harita">Konu haritası</a></div>` };
}

// ---------- alıştırma ----------
type ExState = { topic: string; items: Exercise[]; mode: "answer" | "show"; answers: { choice: number; text: string }[]; verdicts?: Verdict[] };
export function exerciseSetupView(topicId: string): View {
  return {
    html: `${header("Alıştırma", "Çoktan seçmeli, boşluk doldurma, rewrite, açık uçlu", "#/calis")}
  ${needSetup()}
  <div class="card pad">
    <label class="field"><span>Konu</span><select id="topic">${topicOptions(topicId)}</select></label>
    <div class="field"><span>Soru türleri</span><div class="checks">${EX_TYPES.map((t) => `<label><input type="checkbox" value="${t.key}" checked> ${t.label}</label>`).join("")}</div></div>
    <label class="field"><span>Madde sayısı</span><select id="count"><option>6</option><option selected>10</option><option>15</option></select></label>
    <label class="field"><span>Mod</span><select id="mode"><option value="answer">Önce cevapla, sonra kontrol</option><option value="show">Cevabı hemen göster</option></select></label>
    <label class="field"><span>Ders metni (isteğe bağlı)</span><textarea id="src" rows="3" placeholder="Metin yapıştırırsan maddeler ona dayanır."></textarea></label>
    <div class="actions"><button class="btn" id="go">${icon("task")}Hazırla</button></div>
    <p class="s" id="stat"></p>
  </div>`,
    mount(root) {
      root.querySelector("#go")!.addEventListener("click", async (ev) => {
        const b = ev.currentTarget as HTMLButtonElement;
        const stat = root.querySelector<HTMLElement>("#stat")!;
        const topic = topicById((root.querySelector("#topic") as HTMLSelectElement).value)!.topic.name;
        const types = [...root.querySelectorAll<HTMLInputElement>(".checks input:checked")].map((c) => c.value as ExType);
        if (!types.length) { stat.textContent = "En az bir soru türü seç"; return; }
        b.disabled = true;
        try {
          const items = await withTerms(() => generateExercises(loadConfig(), topic, (root.querySelector("#src") as HTMLTextAreaElement).value, Number((root.querySelector("#count") as HTMLSelectElement).value), types, (s) => (stat.textContent = s)));
          store.set("exercise", { topic, items, mode: (root.querySelector("#mode") as HTMLSelectElement).value, answers: items.map(() => ({ choice: -1, text: "" })) } as ExState);
          location.hash = "#/alistirma-coz";
        } catch (e) { stat.textContent = (e as Error).message; b.disabled = false; }
      });
    },
  };
}
export function exerciseRunView(): View {
  const s = store.get<ExState | null>("exercise", null);
  if (!s) return { html: `${header("Alıştırma", "", "#/alistirma")}<p class="body">Aktif alıştırma yok.</p>` };
  const v = s.verdicts;
  const score = v ? v.reduce((a, x) => a + x.score, 0) : 0;
  const label = (t: ExType) => EX_TYPES.find((x) => x.key === t)!.label;
  return {
    html: `${header(s.topic, `${s.items.length} madde`, "#/alistirma")}
  ${v ? `<div class="card result"><div class="big">${score % 1 ? score.toFixed(1) : score} <span>/ ${s.items.length}</span></div><div class="s">%${Math.round((score / s.items.length) * 100)}</div></div>` : ""}
  ${s.items.map((e, i) => {
    const a = s.answers[i]; const vd = v?.[i]; const show = s.mode === "show" || !!v;
    const cls = vd ? (vd.score >= 1 ? "ok" : vd.score > 0 ? "half" : "bad") : "";
    let body = "";
    if (e.type === "mcq") body = `<div class="opts">${e.options.map((o, k) => `<button class="opt ${a.choice === k ? "on" : ""} ${show && k === e.answerIndex ? "right" : ""} ${v && a.choice === k && k !== e.answerIndex ? "wrong" : ""}" data-k="${k}" ${v ? "disabled" : ""}><b>${"ABCD"[k]}</b>${esc(o)}</button>`).join("")}</div>`;
    else body = `${e.given ? `<p class="given">${esc(e.given)}</p>` : ""}<textarea class="ans" rows="${e.type === "open" ? 3 : 1}" ${v ? "disabled" : ""} placeholder="Cevabın">${esc(a.text)}</textarea>`;
    const fb = show ? `<p class="why">${e.type !== "mcq" ? `<b>Doğru cevap:</b> ${esc(e.answer)}<br>` : ""}${esc(e.why)}</p>` : "";
    const vfb = vd && (vd.feedback || vd.fix) ? `<p class="src">${esc(vd.feedback)}${vd.fix ? `<br><b>Düzeltme:</b> ${esc(vd.fix)}` : ""}</p>` : "";
    return `<div class="card q ${cls}" data-i="${i}"><div class="qn">${i + 1}</div><div class="tag">${label(e.type)}</div><div class="qt">${esc(e.question).replace(/\n/g, "<br>")}</div>${body}${fb}${vfb}</div>`;
  }).join("")}
  <div class="actions sticky">${v ? `<a class="btn" href="#/alistirma">Yeni alıştırma</a>` : `<span class="s" id="stat"></span><button class="btn" id="check">Kontrol et</button>`}</div>`,
    mount(root) {
      root.querySelectorAll<HTMLElement>(".q").forEach((card) => {
        const i = Number(card.dataset.i);
        card.querySelectorAll<HTMLElement>(".opt").forEach((o) => o.addEventListener("click", () => { s.answers[i].choice = Number(o.dataset.k); store.set("exercise", s); card.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === o)); }));
        card.querySelector<HTMLTextAreaElement>(".ans")?.addEventListener("input", (ev) => { s.answers[i].text = (ev.target as HTMLTextAreaElement).value; store.set("exercise", s); });
      });
      root.querySelector("#check")?.addEventListener("click", async (ev) => {
        const b = ev.currentTarget as HTMLButtonElement; const stat = root.querySelector<HTMLElement>("#stat")!;
        b.disabled = true; stat.textContent = "Değerlendiriliyor…";
        const verdicts: (Verdict | null)[] = s.items.map((e, i) => checkLocally(e, s.answers[i].choice, s.answers[i].text));
        const ask = s.items.map((e, i) => ({ e, user: s.answers[i].text, i })).filter((x) => !verdicts[x.i]);
        try {
          if (ask.length) { const g = await withTerms(() => gradeExercises(loadConfig(), ask)); ask.forEach((x, k) => (verdicts[x.i] = g[k])); }
          s.verdicts = verdicts as Verdict[];
          store.set("exercise", s);
          recordScore(s.topic, (s.verdicts.reduce((a, x) => a + x.score, 0) / s.items.length) * 100);
          markActive();
          dispatchEvent(new HashChangeEvent("hashchange"));
        } catch (e) { toast((e as Error).message, 5000); stat.textContent = ""; b.disabled = false; }
      });
    },
  };
}
