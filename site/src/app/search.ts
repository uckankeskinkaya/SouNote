// Genel arama (Android SearchDialog: ders/konu/kaynak/sınav/belge/not + filtre çipleri + son aramalar) ve istatistik.
import type { Card } from "./cards";
import { cat, dayKey, esc, examType, fmtDate, header, icon, kindIcon, KIND, parseDate, store, streak, studyCourses } from "./core";
import type { Doc, Note } from "./library";
import type { View } from "./main";
import type { Essay } from "./writing";

type Kind = "topic" | "res" | "exam" | "doc" | "note" | "card";
interface Hit { kind: Kind; title: string; sub: string; href: string; icon: string; external?: boolean; score: number }
const FILTERS: [Kind | "", string][] = [["", "Tümü"], ["topic", "Konular"], ["res", "Kaynaklar"], ["exam", "Sınavlar"], ["doc", "Kütüphane"], ["note", "Notlar"], ["card", "Kartlar"]];
const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

/** Bütün kelimeler geçiyorsa puan verir; başlıkta geçmesi ve başta olması öne alır. */
function match(q: string[], title: string, extra = ""): number {
  const t = norm(title), x = norm(extra);
  let s = 0;
  for (const w of q) {
    if (t.includes(w)) s += t.startsWith(w) ? 3 : 2;
    else if (x.includes(w)) s += 1;
    else return 0;
  }
  return s;
}

export function search(query: string): Hit[] {
  const q = norm(query).split(/\s+/).filter(Boolean);
  if (!q.length) return [];
  const hits: Hit[] = [];
  const add = (h: Omit<Hit, "score">, title: string, extra = "") => { const s = match(q, title, extra); if (s) hits.push({ ...h, score: s }); };
  for (const c of studyCourses()) for (const t of c.topics) {
    add({ kind: "topic", title: t.name, sub: c.name, href: `#/konu/${t.id}`, icon: "book" }, t.name, c.name);
    for (const r of t.resources) {
      if (!r.url) continue;
      add({ kind: "res", title: r.title, sub: `${KIND[r.kind] ?? r.kind} · ${t.name}${r.week ? ` · Hafta ${r.week}` : ""}`,
        href: r.kind === "audio" ? `#/dinle/${encodeURIComponent(r.url)}` : r.url, external: r.kind !== "audio", icon: kindIcon(r.kind) }, r.title, t.name);
    }
  }
  for (const e of cat.exams) {
    const topics = e.topics.map((id) => studyCourses().flatMap((c) => c.topics).find((t) => t.id === id)?.name ?? "").join(" ");
    add({ kind: "exam", title: e.title, sub: `${examType(e).label} · ${fmtDate(parseDate(e.date))}${e.time ? " " + e.time : ""}`, href: `#/sinav/${e.id}`, icon: examType(e).icon }, e.title, `${e.notes} ${topics}`);
  }
  for (const d of store.get<Doc[]>("docs", []).filter((d) => !d.deleted))
    add({ kind: "doc", title: d.title, sub: d.type === "pdf" ? "PDF · Kütüphane" : "Defter · Kütüphane", href: `#/belge/${d.id}`, icon: d.type === "pdf" ? "pdf" : "note" }, d.title);
  for (const n of store.get<Note[]>("notes", []))
    add({ kind: "note", title: n.title || "Adsız not", sub: n.body.replace(/\s+/g, " ").slice(0, 80), href: `#/not-yaz/${n.id}`, icon: "note" }, n.title, n.body);
  for (const e of store.get<Essay[]>("essays", []))
    add({ kind: "note", title: e.topic || "Konusuz yazı", sub: "Yazı stüdyosu", href: `#/yazi/${e.id}`, icon: "pen" }, e.topic, e.text);
  for (const c of store.get<Card[]>("cards", []))
    add({ kind: "card", title: c.front, sub: `${c.deck} · ${c.back.slice(0, 60)}`, href: "#/kartlar", icon: "cards" }, c.front, `${c.back} ${c.deck}`);
  return hits.sort((a, b) => b.score - a.score);
}

const hitRow = (h: Hit) => `<a class="row" href="${esc(h.href)}" ${h.external ? 'target="_blank" rel="noopener"' : ""}>${icon(h.icon, "i ri")}<div class="grow"><div class="t">${esc(h.title)}</div><div class="s">${esc(h.sub)}</div></div>${icon(h.external ? "link" : "next", "i chev")}</a>`;

export function searchView(): View {
  return {
    html: `${header("Ara", "Konular, kaynaklar, sınavlar, belgeler, notlar, kartlar", "#/")}
  <div class="searchbox">${icon("search")}<input id="q" type="search" placeholder="Ör. passive, Quiz 2, hafta 9" autocomplete="off" enterkeyhint="search"></div>
  <div class="seg wrap" id="flt">${FILTERS.map(([k, l]) => `<a data-k="${k}" class="${k === "" ? "on" : ""}">${l}</a>`).join("")}</div>
  <div id="out"></div>`,
    mount(root) {
      const inp = root.querySelector<HTMLInputElement>("#q")!;
      const out = root.querySelector<HTMLElement>("#out")!;
      let filter: Kind | "" = "";
      const recent = () => store.get<string[]>("recentSearches", []);
      const remember = (s: string) => { s = s.trim(); if (s.length < 2) return; store.set("recentSearches", [s, ...recent().filter((x) => x !== s)].slice(0, 8)); };
      const paint = () => {
        const q = inp.value.trim();
        if (!q) {
          const r = recent();
          out.innerHTML = r.length ? `<section><div class="sh"><h2>Son aramalar</h2><a class="link" id="clr">Temizle</a></div><div class="chips">${r.map((s) => `<a class="chip rs">${esc(s)}</a>`).join("")}</div></section>` : `<p class="empty">Aramak istediğini yaz.</p>`;
          out.querySelectorAll<HTMLElement>(".rs").forEach((el) => el.addEventListener("click", () => { inp.value = el.textContent!; paint(); }));
          out.querySelector("#clr")?.addEventListener("click", () => { store.set("recentSearches", []); paint(); });
          return;
        }
        const all = search(q);
        const hits = filter ? all.filter((h) => h.kind === filter) : all;
        out.innerHTML = hits.length ? `<p class="s rc">${hits.length} sonuç</p><div class="card list">${hits.slice(0, 80).map(hitRow).join("")}</div>` : `<p class="empty">“${esc(q)}” için sonuç yok.</p>`;
        out.querySelectorAll("a.row").forEach((a) => a.addEventListener("click", () => remember(q)));
      };
      inp.addEventListener("input", paint);
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") remember(inp.value); });
      root.querySelectorAll<HTMLElement>("#flt a").forEach((el) => el.addEventListener("click", () => {
        filter = el.dataset.k as Kind | ""; root.querySelectorAll("#flt a").forEach((x) => x.classList.toggle("on", x === el)); paint();
      }));
      paint(); inp.focus();
    },
  };
}

// ---------- istatistik ----------
export function statsView(): View {
  const days = new Set(store.get<string[]>("activeDays", []));
  const best = Math.max(store.get<number>("bestStreak", 0), streak());
  store.set("bestStreak", best);
  // son 12 hafta, pazartesiden başlayan sütunlar
  const end = new Date(); const start = new Date(end); start.setDate(end.getDate() - 7 * 11 - ((end.getDay() + 6) % 7));
  const cells: string[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) cells.push(`<i class="${days.has(dayKey(d)) ? "on" : ""}" title="${dayKey(d)}"></i>`);
  const last30 = [...Array(30).keys()].filter((i) => { const d = new Date(); d.setDate(d.getDate() - i); return days.has(dayKey(d)); }).length;
  const cards = store.get<Card[]>("cards", []);
  const boxes = [1, 2, 3, 4, 5].map((b) => cards.filter((c) => c.box === b).length);
  const scores = Object.entries(store.get<Record<string, number>>("testScores", {})).sort((a, b) => a[1] - b[1]);
  const essays = store.get<Essay[]>("essays", []).filter((e) => e.feedback);
  const talks = store.get<{ feedback?: { total: number } }[]>("speaking", []).filter((t) => t.feedback);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const stat = (ic: string, c: string, big: string, s: string) => `<div class="card stat"><span class="badge" style="--c:${c}">${icon(ic)}</span><div><div class="big">${big}</div><div class="s">${s}</div></div></div>`;
  const color = (r: number) => (r >= 75 ? "#15803D" : r >= 50 ? "#B45309" : "#C2410C");
  return {
    html: `${header("İstatistik", "Bu cihazdaki çalışman", "#/")}
  <div class="grid2">
    ${stat("fire", "#B45309", `${streak()} gün`, "Çalışma serisi")}
    ${stat("trophy", "#7C3AED", `${best} gün`, "En uzun seri")}
    ${stat("cal", "#0369A1", `${last30}/30`, "Son 30 günde çalıştığın gün")}
    ${stat("cards", "#15803D", `${cards.length}`, `Bilgi kartı · ${cards.filter((c) => c.due <= Date.now()).length} tekrar bekliyor`)}
  </div>
  ${(() => {
    const st = store.get<Record<string, Record<string, number>>>("studyTime", {}), tot = store.get<Record<string, number>>("docTime", {});
    const today = Object.values(st[dayKey()] ?? {}).reduce((a, b) => a + b, 0);
    const week = [...Array(7).keys()].reduce((a, i) => { const d = new Date(); d.setDate(d.getDate() - i); return a + Object.values(st[dayKey(d)] ?? {}).reduce((x, y) => x + y, 0); }, 0);
    const titles = new Map(store.get<{ id: string; title: string }[]>("docs", []).map((d) => [d.id, d.title]));
    const top = Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const fm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk`);
    return `<section><div class="sh"><h2>Belgede çalışma süresi</h2></div><div class="card list"><div class="row"><div class="grow"><div class="t">Bugün ${fm(today)} · son 7 gün ${fm(week)}</div></div></div>${top.map(([id, m]) => `<a class="row" href="#/belge/${id}"><div class="grow"><div class="t">${esc(titles.get(id) ?? "Silinmiş belge")}</div></div><span class="left">${fm(m)}</span></a>`).join("")}</div></section>`;
  })()}
  <section><div class="sh"><h2>Son 12 hafta</h2></div><div class="card pad"><div class="heat">${cells.join("")}</div><p class="s">Her kare bir gün; dolu kareler çalıştığın günler (deneme, kart, yazı, speaking, listening, belge).</p></div></section>
  ${cards.length ? `<section><div class="sh"><h2>Kart kutuları</h2></div><div class="card pad boxes">${boxes.map((n, i) => `<div><div class="vb"><i style="height:${cards.length ? (n / cards.length) * 100 : 0}%"></i></div><b>${n}</b><span class="s">Kutu ${i + 1}</span></div>`).join("")}</div></section>` : ""}
  <section><div class="sh"><h2>Pratik</h2></div><div class="grid2">
    ${stat("pen", "#3346D3", essays.length ? `${avg(essays.map((e) => e.feedback!.total))}/100` : "—", `Yazı ortalaması · ${essays.length} değerlendirme`)}
    ${stat("mic", "#BE185D", talks.length ? `${avg(talks.map((t) => t.feedback!.total))}/100` : "—", `Speaking ortalaması · ${talks.length} konuşma`)}
  </div></section>
  ${scores.length ? `<section><div class="sh"><h2>Konu puanları</h2><a class="link" href="#/harita">Konu haritası</a></div><div class="card list">${scores.map(([n, p]) => `<div class="row"><div class="grow"><div class="t">${esc(n)}</div><div class="bar sm"><i style="width:${p}%;background:${color(p)}"></i></div></div><span class="left">%${Math.round(p)}</span></div>`).join("")}</div></section>` : ""}`,
  };
}
