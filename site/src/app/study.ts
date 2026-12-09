// Bugün, Haftalar, Dersler, Takvim, sınav ayrıntısı ve not ortalaması.
import {
  cat, Course, daysLeft, esc, Exam, examType, fmtDate, header, icon, kindIcon, KIND, MONTHS, parseDate, Resource, store, streak,
  studyCourses, T, Topic, topicById, upcoming, weekOf, weekRange, weekResources, weeks, WEEKDAYS, DAYS,
} from "./core";
import type { View } from "./main";

export function resourceRow(r: Resource, prefix = ""): string {
  const k = KIND[r.kind] ?? r.kind.toUpperCase();
  if (r.missing || !r.url)
    return `<div class="row muted">${icon(kindIcon(r.kind), "i ri")}<div class="grow"><div class="t">${esc(r.title)}</div><div class="s">${prefix}${r.kind === "link" ? "Derste" : "Drive'da yok · kitap/çalışma kitabı"}</div></div></div>`;
  const listen = r.kind === "audio" ? `<a class="chip" href="#/dinle/${encodeURIComponent(r.url)}">${icon("play")}Dinle</a>` : "";
  return `<div class="row">${icon(kindIcon(r.kind), "i ri k-" + r.kind)}<a class="grow" href="${esc(r.url)}" target="_blank" rel="noopener"><div class="t">${esc(r.title)}</div><div class="s">${prefix}${k}</div></a>${listen}${listen ? "" : icon("next", "i chev")}</div>`;
}

export function examRow(e: Exam): string {
  const t = examType(e);
  const d = parseDate(e.date, e.time);
  const left = daysLeft(e);
  return `<a class="row" href="#/sinav/${e.id}"><span class="badge" style="--c:${t.color}">${icon(t.icon)}</span><div class="grow"><div class="t">${esc(e.title)}</div><div class="s">${fmtDate(d)}${e.slot ? " · " + esc(e.slot) : e.time ? " · " + e.time : ""} · ${t.label}</div></div><span class="${left === "Bugün" ? "pill" : "left"}" style="--c:${t.color}">${left}</span></a>`;
}

export function homeView(): View {
  const now = new Date();
  const w = weekOf(now);
  const h = now.getHours();
  const name = store.get("userName", "");
  const hello = (h < 6 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : "İyi akşamlar") + (name ? `, ${name}` : "");
  const dayIdx = now.getDay();
  const today = dayIdx >= 1 && dayIdx <= 5 ? weekResources(w).get(dayIdx) ?? [] : [];
  const ups = upcoming(4);
  const due = store.get<{ due: number }[]>("cards", []).filter((c) => c.due <= Date.now()).length;
  const st = streak();
  return { html: `${header(hello, `${now.getDate()} ${MONTHS[now.getMonth()]} ${WEEKDAYS[dayIdx]}${w > 0 ? " · Hafta " + w : ""}`, "", `<a class="iconbtn" href="#/ara" aria-label="Ara">${icon("search")}</a>`)}
  ${today.length ? `<section><div class="sh"><h2>Bugün derste</h2><span class="links"><a href="#/hafta/${w}">Tüm hafta</a> · <a class="more" href="#/calis">Tüm haftalar (1–${Math.max(...weeks())})</a></span></div><div class="card list">${today.map((r) => resourceRow(r)).join("")}</div></section>` :
    w > 0 ? `<section><div class="sh"><h2>Bu hafta</h2><a class="more" href="#/calis">Tüm haftalar (1–${Math.max(...weeks())})</a></div><a class="card cta" href="#/hafta/${w}"><div><div class="t">Hafta ${w} kaynakları</div><div class="s">${weekRange(w)}</div></div>${icon("next", "i chev")}</a></section>` : ""}
  <section><div class="sh"><h2>Yaklaşanlar</h2><a href="#/takvim">Takvim</a></div><div class="card list">${ups.map(examRow).join("") || `<div class="empty">Yaklaşan sınav yok</div>`}</div></section>
  <section><div class="sh"><h2>Hızlı başla</h2></div><div class="tiles">
    <a class="tile" href="#/deneme">${icon("quiz")}<span>Deneme sınavı</span></a>
    <a class="tile" href="#/alistirma">${icon("task")}<span>Alıştırma</span></a>
    <a class="tile" href="#/asistan">${icon("spark")}<span>Asistan</span></a>
    <a class="tile" href="#/kartlar">${icon("cards")}<span>Bilgi kartları${due ? ` <b class="cnt">${due}</b>` : ""}</span></a>
    <a class="tile" href="#/yazi">${icon("pen")}<span>Yazı stüdyosu</span></a>
    <a class="tile" href="#/kutuphane">${icon("folder")}<span>Kütüphane</span></a>
  </div></section>
  <section><div class="grid2">
    <a class="card stat" href="#/istatistik"><span class="badge" style="--c:#B45309">${icon("fire")}</span><div><div class="big">${st} gün</div><div class="s">Çalışma serisi</div></div></a>
    <a class="card stat" href="#/not"><span class="badge" style="--c:#3346D3">${icon("calc")}</span><div><div class="big">Not</div><div class="s">Ortalama ve Gateway</div></div></a>
  </div></section>
  <section class="foot"><a class="card cta" href="../"><div><div class="t">Android'de tam uygulama</div><div class="s">Widget, hatırlatıcı ve el yazısı tanıma Android'de</div></div>${icon("android", "i chev")}</a>
  <p class="note">Katalog güncellemesi: ${esc(cat.updated)}</p></section>` };
}

export function weeksView(): View {
  const now = weekOf(new Date());
  const ws = weeks().filter((w) => w > 0);
  return { html: `${header("Çalış", "Haftanın kaynakları ve pratik")}
  ${practiceStrip()}
  <nav class="seg"><a class="on" href="#/calis">Haftalar</a><a href="#/dersler">Dersler</a><a href="#/harita">Konu haritası</a></nav>
  <div class="card list">${ws.map((w) => {
    const n = [...weekResources(w).values()].reduce((a, b) => a + b.filter((r) => !r.missing).length, 0);
    const done = store.get<string[]>("weekDone", []).filter((k) => k.startsWith(w + ":")).length;
    return `<a class="row" href="#/hafta/${w}"><span class="num${w === now ? " cur" : ""}">${w}</span><div class="grow"><div class="t">Hafta ${w}${w === now ? " · bu hafta" : ""}</div><div class="s">${weekRange(w)} · ${n} kaynak${done ? ` · ${done} tamam` : ""}</div></div>${icon("next", "i chev")}</a>`;
  }).join("")}</div>`, mount: (root) => { root.querySelector(".num.cur")?.closest(".row")?.scrollIntoView({ block: "center" }); } };
}

export function practiceStrip(): string {
  return `<div class="strip">
    <a href="#/deneme">${icon("quiz")}<span>Deneme sınavı</span></a>
    <a href="#/alistirma">${icon("task")}<span>Alıştırma</span></a>
    <a href="#/yazi">${icon("pen")}<span>Yazı stüdyosu</span></a>
    <a href="#/konusma">${icon("mic")}<span>Speaking</span></a>
    <a href="#/pomodoro">${icon("timer")}<span>Pomodoro</span></a>
    <a href="#/kartlar">${icon("cards")}<span>Kartlar</span></a>
  </div>`;
}

export function weekView(w: number): View {
  const by = weekResources(w);
  const done = new Set(store.get<string[]>("weekDone", []));
  const order = [1, 2, 3, 4, 5, 6, 0];
  const total = [...by.values()].flat().length;
  const n = [...by.entries()].reduce((a, [d, rs]) => a + rs.filter((_, i) => done.has(`${w}:${d}:${i}`)).length, 0);
  return {
    html: `${header(`Hafta ${w}`, weekRange(w), "#/calis")}
  <div class="card prog"><div class="bar"><i style="width:${total ? (n / total) * 100 : 0}%"></i></div><div class="s">${n}/${total} tamamlandı · kutucuğa dokunarak işaretle</div></div>
  ${order.filter((d) => by.has(d)).map((d) => `<section><div class="sh"><h2>${d === 0 ? "Kendi çalışman" : DAYS[d]}</h2></div><div class="card list">${by.get(d)!.map((r, i) => `<div class="chk"><input type="checkbox" data-k="${w}:${d}:${i}" ${done.has(`${w}:${d}:${i}`) ? "checked" : ""} aria-label="Tamamlandı">${resourceRow(r)}</div>`).join("")}</div></section>`).join("")}`,
    mount(root) {
      root.querySelectorAll<HTMLInputElement>("input[data-k]").forEach((c) => c.addEventListener("change", () => {
        const s = new Set(store.get<string[]>("weekDone", []));
        c.checked ? s.add(c.dataset.k!) : s.delete(c.dataset.k!);
        store.set("weekDone", [...s]);
        import("./core").then((m) => m.markActive());
      }));
    },
  };
}

export function coursesView(): View {
  return { html: `${header("Çalış", "Konu konu kaynaklar")}
  ${practiceStrip()}
  <nav class="seg"><a href="#/calis">Haftalar</a><a class="on" href="#/dersler">Dersler</a><a href="#/harita">Konu haritası</a></nav>
  ${[...studyCourses(), ...cat.courses.filter((c) => c.id === "auto")].map((c) => `<section><div class="sh"><h2><i class="dot" style="background:${c.color}"></i>${esc(c.name)}</h2></div><div class="card list">${c.topics.map((t) => `<a class="row" href="#/konu/${t.id}"><div class="grow"><div class="t">${esc(t.name)}</div><div class="s">${t.resources.length} kaynak</div></div>${icon("next", "i chev")}</a>`).join("")}</div></section>`).join("")}` };
}

export function topicView(id: string): View {
  const f = topicById(id);
  if (!f) return notFound();
  const res = [...f.topic.resources].sort((a, b) => (a.week ?? 99) - (b.week ?? 99));
  return { html: `${header(f.topic.name, f.course.name, "#/dersler")}
  <div class="actions"><a class="btn" href="#/deneme/${id}">${icon("quiz")}Deneme sınavı</a><a class="btn ghost" href="#/alistirma/${id}">${icon("task")}Alıştırma</a><a class="btn ghost" href="#/asistan?ozet=${id}">${icon("spark")}Asistanla özet</a></div>
  <div class="card list">${res.map((r) => resourceRow(r, r.week ? `Hafta ${r.week} · ` : "")).join("")}</div>` };
}

/** Konu haritası: deneme/alıştırma puanları (Android vm.mastery gibi, konu → %). */
export function mapView(): View {
  const scores = store.get<Record<string, number>>("testScores", {});
  return { html: `${header("Konu haritası", "Hangi konuda ne kadar hazırsın")}
  <nav class="seg"><a href="#/calis">Haftalar</a><a href="#/dersler">Dersler</a><a class="on" href="#/harita">Konu haritası</a></nav>
  <p class="note">Yüzdeler bu cihazda çözdüğün deneme sınavı ve alıştırmalardan gelir. Konuya dokun, alıştırma yap.</p>
  ${studyCourses().map((c) => `<section><div class="sh"><h2><i class="dot" style="background:${c.color}"></i>${esc(c.name)}</h2></div><div class="card list">${c.topics.map((t) => {
    const s = scores[t.name];
    const col = s == null ? "var(--line)" : s >= 75 ? "#15803D" : s >= 50 ? "#B45309" : "#C2410C";
    return `<a class="row" href="#/alistirma/${t.id}"><div class="grow"><div class="t">${esc(t.name)}</div><div class="bar sm"><i style="width:${s ?? 0}%;background:${col}"></i></div></div><span class="left">${s == null ? "–" : "%" + Math.round(s)}</span></a>`;
  }).join("")}</div></section>`).join("")}` };
}
export function recordScore(topic: string, pct: number) {
  const s = store.get<Record<string, number>>("testScores", {});
  s[topic] = s[topic] == null ? pct : Math.round(s[topic] * 0.4 + pct * 0.6);
  store.set("testScores", s);
}

export function calendarView(): View {
  const now = Date.now();
  const sorted = [...cat.exams].sort((a, b) => parseDate(a.date, a.time).getTime() - parseDate(b.date, b.time).getTime());
  const next = sorted.filter((e) => parseDate(e.date, e.time).getTime() + 2 * 3600_000 > now);
  const past = sorted.filter((e) => !next.includes(e)).reverse();
  const legend = Object.values(T).map((t) => `<span class="lg"><i style="background:${t.color}"></i>${t.label}</span>`).join("");
  return { html: `${header("Takvim", "Sınavlar, sunumlar ve ödevler")}
  <div class="legend">${legend}</div>
  <section><div class="sh"><h2>Yaklaşanlar</h2></div><div class="card list">${next.map(examRow).join("") || `<div class="empty">Yaklaşan yok</div>`}</div></section>
  ${past.length ? `<section><div class="sh"><h2>Geçmiş</h2></div><div class="card list past">${past.map(examRow).join("")}</div></section>` : ""}` };
}

export function examView(id: string): View {
  const e = cat.exams.find((x) => x.id === id);
  if (!e) return notFound();
  const t = examType(e);
  const d = parseDate(e.date, e.time);
  const topics = e.topics.map(topicById).filter(Boolean) as { course: Course; topic: Topic }[];
  const plan = store.get<{ day: number; task: string; date: string; done?: boolean }[]>("plan:" + id, []);
  return {
    html: `${header(e.title, `${fmtDate(d)} ${d.getFullYear()}${e.time ? " · " + e.time : ""}${e.slot ? " · " + e.slot : ""}`, "#/takvim")}
  <div class="card hero" style="--c:${t.color}"><span class="badge big" style="--c:${t.color}">${icon(t.icon)}</span><div><div class="t">${t.label}</div><div class="cd">${daysLeft(e)}</div></div></div>
  ${e.notes ? `<p class="body">${esc(e.notes)}</p>` : ""}
  ${topics.length ? `<div class="actions"><a class="btn" href="#/deneme?sinav=${id}">${icon("quiz")}Bu sınavın denemesi</a><button class="btn ghost" id="mkplan">${icon("cal")}Çalışma planı yap</button></div>` : ""}
  ${plan.length ? `<section><div class="sh"><h2>Çalışma planın</h2><button class="link" id="delplan">Sil</button></div><div class="card list">${plan.map((p, i) => `<label class="row"><input type="checkbox" data-i="${i}" ${p.done ? "checked" : ""}><div class="grow"><div class="t">${esc(p.task)}</div><div class="s">${esc(p.date)}</div></div></label>`).join("")}</div></section>` : ""}
  ${topics.length ? `<section><div class="sh"><h2>Konular</h2></div><div class="card list">${topics.map(({ course, topic }) => `<a class="row" href="#/konu/${topic.id}"><i class="dot" style="background:${course.color}"></i><div class="grow"><div class="t">${esc(topic.name)}</div><div class="s">${esc(course.name)} · ${topic.resources.length} kaynak</div></div>${icon("next", "i chev")}</a>`).join("")}</div></section>` : ""}`,
    mount(root) {
      root.querySelector("#delplan")?.addEventListener("click", () => { store.del("plan:" + id); location.reload(); });
      root.querySelectorAll<HTMLInputElement>("input[data-i]").forEach((c) => c.addEventListener("change", () => {
        const p = store.get<{ done?: boolean }[]>("plan:" + id, []); p[Number(c.dataset.i)].done = c.checked; store.set("plan:" + id, p);
      }));
      root.querySelector("#mkplan")?.addEventListener("click", async (ev) => {
        const b = ev.currentTarget as HTMLButtonElement;
        const { loadConfig, studyPlan } = await import("./ai");
        const { toast } = await import("./core");
        const days = Math.max(1, Math.round((parseDate(e.date).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000));
        if (parseDate(e.date, e.time).getTime() < Date.now()) { toast("Bu sınavın tarihi geçmiş"); return; }
        b.disabled = true; b.textContent = "Plan hazırlanıyor…";
        try {
          const items = await studyPlan(loadConfig(), e.title, `Konular: ${topics.map((x) => x.topic.name).join(", ")}\n${e.notes}`, Math.min(days, 21));
          const start = new Date(); start.setHours(0, 0, 0, 0);
          store.set("plan:" + id, items.map((p) => { const d = new Date(start.getTime() + p.day * 86_400_000); return { ...p, date: `${d.getDate()} ${MONTHS[d.getMonth()]} ${WEEKDAYS[d.getDay()]}` }; }));
          location.reload();
        } catch (err) { toast((err as Error).message, 5000); b.disabled = false; b.textContent = "Çalışma planı yap"; }
      });
    },
  };
}

// ---------- not ortalaması ----------
const TERM: [string, string, number][] = [
  ["q1", "Kısa sınav 1 (Quiz 1)", 10], ["w1", "Yazma 1", 10], ["p1", "Ara sınav 1 (Progress Test 1)", 20], ["s1", "Sözlü 1", 10],
  ["s2", "Sözlü 2", 10], ["q2", "Kısa sınav 2 (Quiz 2)", 10], ["p2", "Ara sınav 2 (Progress Test 2)", 20], ["w2", "Yazma 2", 10],
];
export function gradesView(): View {
  const g = store.get<Record<string, string>>("grades", {});
  return {
    html: `${header("Not ortalaması", "Kur içi %40 + Kur Atlama Sınavı %60 · geçme 70")}
  <section><div class="sh"><h2>Kur içi notlar</h2></div><div class="card list form">${TERM.map(([k, n, w]) => `<label class="row"><div class="grow"><div class="t">${n}</div><div class="s">%${w}</div></div><input inputmode="decimal" data-k="${k}" value="${esc(g[k] ?? "")}" placeholder="–"></label>`).join("")}</div></section>
  <section><div class="card result" id="res"></div></section>
  <section><div class="sh"><h2>Kur Atlama Sınavı (isteğe bağlı)</h2></div><div class="card list form"><label class="row"><div class="grow"><div class="t">Gateway notu</div><div class="s">Girersen final notunu hesaplar</div></div><input inputmode="decimal" data-k="kas" value="${esc(g.kas ?? "")}" placeholder="–"></label></div></section>
  <p class="note">Notlar sadece bu cihazda saklanır. Kaynak: YDYO Öğrenci El Kitabı 2026-2027.</p>`,
    mount(root) {
      const compute = () => {
        const g = store.get<Record<string, string>>("grades", {});
        let got = 0, done = 0;
        for (const [k, , w] of TERM) { const v = parseFloat((g[k] ?? "").replace(",", ".")); if (!isNaN(v)) { got += (v * w) / 100; done += w; } }
        const el = root.querySelector("#res")!;
        if (!done) { el.innerHTML = `<div class="s">Notlarını gir, ortalaman ve Gateway'de gereken not hesaplansın.</div>`; return; }
        const left = 100 - done;
        const kas = parseFloat((g.kas ?? "").replace(",", "."));
        const need = (term: number) => Math.max(0, (70 - 0.4 * term) / 0.6);
        const L: string[] = [`<div class="big">${got.toFixed(1)} <span>/ ${done}</span></div><div class="s">Notlanan kısımda başarı: <b>%${((got / done) * 100).toFixed(1)}</b>${left ? ` · notlanmamış: %${left}` : ""}</div>`];
        if (left > 0) L.push(`<table><tr><th>Kalanların ortalaması</th><th>Kur içi</th><th>Gateway'de gereken</th></tr>${[60, 75, 90].map((a) => { const term = got + (a * left) / 100; return `<tr><td>Kalanlar ${a}</td><td>${term.toFixed(1)}</td><td>${need(term).toFixed(1)}</td></tr>`; }).join("")}</table>`);
        else L.push(`<div class="s">Kur içi notun <b>${got.toFixed(1)}</b> · Gateway'de gereken: <b>${need(got).toFixed(1)}</b></div>`);
        if (!isNaN(kas) && left === 0) { const fin = 0.4 * got + 0.6 * kas; L.push(`<div class="final ${fin >= 70 ? "ok" : "bad"}">Final: ${fin.toFixed(1)} · ${fin >= 70 ? "Geçiyorsun" : "70'in altında"}</div>`); }
        else if (!isNaN(kas)) { const minTerm = (70 - 0.6 * kas) / 0.4; L.push(`<div class="s">Gateway ${kas} alırsan kur içi notunun en az <b>${Math.max(0, minTerm).toFixed(1)}</b> olması yeter; bunun için kalanlardan ortalama <b>${Math.max(0, ((minTerm - got) / left) * 100).toFixed(0)}</b> gerekir.</div>`); }
        el.innerHTML = L.join("");
      };
      compute();
      root.querySelectorAll<HTMLInputElement>("input[data-k]").forEach((inp) => inp.addEventListener("input", () => {
        const g = store.get<Record<string, string>>("grades", {}); g[inp.dataset.k!] = inp.value.trim(); store.set("grades", g); compute();
      }));
    },
  };
}

export function notFound(): View { return { html: `${header("Bulunamadı", "", "#/")}<p class="body">Bu sayfa yok.</p>` }; }
