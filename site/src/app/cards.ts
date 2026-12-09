// Bilgi kartları: elle ekleme, metinden asistanla üretme, Leitner tekrarı (Android Flashcards: kutu 1–5, 1/2/4/8/16 gün).
import { configured, generateCards, loadConfig } from "./ai";
import { withTerms } from "./assistant";
import { DAY, esc, header, icon, markActive, store, toast, uid } from "./core";
import type { View } from "./main";

export interface Card { id: string; deck: string; front: string; back: string; box: number; due: number }
const INTERVAL = [1, 2, 4, 8, 16];
const load = () => store.get<Card[]>("cards", []);
const save = (c: Card[]) => store.set("cards", c);
export const dueCount = () => load().filter((c) => c.due <= Date.now()).length;

export function cardsView(): View {
  const cards = load();
  const decks = [...new Set(cards.map((c) => c.deck))];
  const now = Date.now();
  return {
    html: `${header("Bilgi kartları", `${cards.length} kart · ${cards.filter((c) => c.due <= now).length} tekrar bekliyor`, "#/calis")}
  <div class="actions"><a class="btn" href="#/kart-calis">${icon("play")}Tekrar et</a><button class="btn ghost" id="add">${icon("plus")}Kart ekle</button><button class="btn ghost" id="gen">${icon("spark")}Metinden üret</button></div>
  <div class="card pad hidden" id="addbox">
    <label class="field"><span>Deste</span><input id="deck" list="decks" value="${esc(decks[0] ?? "Genel")}"><datalist id="decks">${decks.map((d) => `<option value="${esc(d)}">`).join("")}</datalist></label>
    <label class="field"><span>Ön yüz</span><textarea id="front" rows="2" placeholder="Ör. get used to + ?"></textarea></label>
    <label class="field"><span>Arka yüz</span><textarea id="back" rows="2" placeholder="Ör. V-ing / isim (I'm getting used to living here)"></textarea></label>
    <div class="actions"><button class="btn" id="save">Kaydet</button></div>
  </div>
  <div class="card pad hidden" id="genbox">
    ${configured() ? "" : `<p class="s">Asistan ayarlı değil: <a href="#/ayarlar">Ayarlar</a></p>`}
    <label class="field"><span>Deste adı</span><input id="gdeck" value="Kelimeler"></label>
    <label class="field"><span>Metin</span><textarea id="gsrc" rows="6" placeholder="Handout ya da PDF'ten kopyaladığın metni yapıştır."></textarea></label>
    <label class="field"><span>Kart sayısı</span><select id="gcount"><option>5</option><option selected>10</option><option>20</option></select></label>
    <div class="actions"><button class="btn" id="gok">${icon("spark")}Üret</button></div><p class="s" id="gstat"></p>
  </div>
  ${decks.map((d) => { const dc = cards.filter((c) => c.deck === d); return `<section><div class="sh"><h2>${esc(d)}</h2><span class="s">${dc.length} kart</span></div><div class="card list">${dc.map((c) => `<div class="row"><span class="num sm">${c.box}</span><div class="grow"><div class="t">${esc(c.front)}</div><div class="s">${esc(c.back)}</div></div><button class="iconbtn sm" data-del="${c.id}" aria-label="Sil">${icon("trash")}</button></div>`).join("")}</div></section>`; }).join("") || `<div class="empty card">Henüz kart yok. Kart ekle ya da bir metinden ürettir.</div>`}`,
    mount(root) {
      root.querySelector("#add")!.addEventListener("click", () => root.querySelector("#addbox")!.classList.toggle("hidden"));
      const pre = store.get("cardSource", "");
      if (pre) { store.del("cardSource"); root.querySelector("#genbox")!.classList.remove("hidden"); (root.querySelector("#gsrc") as HTMLTextAreaElement).value = pre; }
      root.querySelector("#gen")!.addEventListener("click", () => root.querySelector("#genbox")!.classList.toggle("hidden"));
      const v = (id: string) => (root.querySelector<HTMLInputElement>("#" + id)!.value || "").trim();
      root.querySelector("#save")!.addEventListener("click", () => {
        if (!v("front") || !v("back")) { toast("İki yüzü de doldur"); return; }
        save([...load(), { id: uid(), deck: v("deck") || "Genel", front: v("front"), back: v("back"), box: 1, due: 0 }]);
        dispatchEvent(new HashChangeEvent("hashchange"));
      });
      root.querySelector("#gok")!.addEventListener("click", async (ev) => {
        const b = ev.currentTarget as HTMLButtonElement; const st = root.querySelector<HTMLElement>("#gstat")!;
        if (v("gsrc").length < 40) { st.textContent = "Biraz daha uzun bir metin yapıştır"; return; }
        b.disabled = true; st.textContent = "Kartlar hazırlanıyor…";
        try {
          const made = await withTerms(() => generateCards(loadConfig(), v("gsrc"), Number(v("gcount"))));
          save([...load(), ...made.map((m) => ({ id: uid(), deck: v("gdeck") || "Genel", front: m.q, back: m.a, box: 1, due: 0 }))]);
          toast(`${made.length} kart eklendi`);
          dispatchEvent(new HashChangeEvent("hashchange"));
        } catch (e) { st.textContent = (e as Error).message; b.disabled = false; }
      });
      root.querySelectorAll<HTMLElement>("[data-del]").forEach((b) => b.addEventListener("click", () => { save(load().filter((c) => c.id !== b.dataset.del)); dispatchEvent(new HashChangeEvent("hashchange")); }));
    },
  };
}

export function studyView(): View {
  const due = load().filter((c) => c.due <= Date.now()).sort(() => Math.random() - 0.5);
  if (!due.length) return { html: `${header("Tekrar", "", "#/kartlar")}<div class="card pad center"><p class="t">Bugün tekrar edilecek kart yok 🎉</p><p class="s">Kartlar bildikçe daha seyrek gelir (1, 2, 4, 8, 16 gün).</p><a class="btn" href="#/kartlar">Kartlara dön</a></div>` };
  let i = 0, known = 0;
  return {
    html: `${header("Tekrar", `${due.length} kart`, "#/kartlar")}
  <div class="flip" id="flip"><div class="face front"></div><div class="face back"></div></div>
  <p class="s center" id="hint">Karta dokun, çevir</p>
  <div class="actions center" id="btns" style="visibility:hidden"><button class="btn bad" id="no">Bilemedim</button><button class="btn good" id="yes">Bildim</button></div>`,
    mount(root) {
      const flip = root.querySelector<HTMLElement>("#flip")!;
      const show = () => {
        if (i >= due.length) { root.querySelector("main, .flip")?.parentElement; flip.outerHTML = `<div class="card pad center"><p class="t">Bitti! ${known}/${due.length} bildin.</p><a class="btn" href="#/kartlar">Kartlara dön</a></div>`; root.querySelector("#btns")?.remove(); root.querySelector("#hint")?.remove(); markActive(); return; }
        flip.classList.remove("on");
        flip.querySelector(".front")!.innerHTML = esc(due[i].front).replace(/\n/g, "<br>");
        flip.querySelector(".back")!.innerHTML = esc(due[i].back).replace(/\n/g, "<br>");
        (root.querySelector("#btns") as HTMLElement).style.visibility = "hidden";
      };
      flip.addEventListener("click", () => { flip.classList.toggle("on"); (root.querySelector("#btns") as HTMLElement).style.visibility = "visible"; });
      const answer = (ok: boolean) => {
        const all = load(); const c = all.find((x) => x.id === due[i].id);
        if (c) { if (ok) { c.box = Math.min(5, c.box + 1); c.due = Date.now() + INTERVAL[c.box - 1] * DAY; known++; } else { c.box = 1; c.due = Date.now(); } save(all); }
        i++; show();
      };
      root.querySelector("#yes")!.addEventListener("click", () => answer(true));
      root.querySelector("#no")!.addEventListener("click", () => answer(false));
      show();
    },
  };
}
