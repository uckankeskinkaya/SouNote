// Listening pratiği (Android ListeningScreen + ListeningPlayer): hız, ±5 sn, A–B bölüm tekrarı (arada bekleme), kaldığın yer.
import { cat, driveId, esc, files, header, icon, markActive, Resource, store, toast } from "./core";
import type { View } from "./main";
import { resourceRow } from "./study";

const SPEEDS = [0.75, 0.9, 1, 1.25, 1.5];
const GAPS = [0, 2, 4, 8];
const fmt = (s: number) => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "--:--");
/** Drive dosyasını doğrudan çalınabilir adrese çevirir (audio etiketi yönlendirmeyi izler, CORS gerekmez). */
export const audioSrc = (url: string) => { const id = driveId(url); return id ? `https://drive.usercontent.google.com/download?id=${id}&export=download` : url; };

function findResource(url: string): { r: Resource; topic: string; related: Resource[] } | null {
  for (const c of cat.courses) for (const t of c.topics) {
    const r = t.resources.find((x) => x.url === url);
    if (r) {
      const sameDay = cat.courses.flatMap((cc) => cc.topics.flatMap((tt) => tt.resources))
        .filter((x) => x.url !== url && x.week && x.week === r.week && x.day === r.day);
      const related = [...new Map([...sameDay, ...t.resources.filter((x) => x.url !== url)].map((x) => [x.url ?? x.title, x])).values()].slice(0, 8);
      return { r, topic: t.name, related };
    }
  }
  return null;
}

export function listeningView(url: string): View {
  const found = findResource(url);
  const title = found?.r.title ?? "Ses kaydı";
  const key = driveId(url) ?? url;
  const pos = store.get<Record<string, number>>("listenPos", {});
  const note = store.get<Record<string, string>>("listenNote", {});
  return {
    html: `${header(title, found ? found.topic : "Listening", "#/calis")}
  <div class="card pad player">
    <audio id="au" preload="metadata" src="${esc(audioSrc(url))}"></audio>
    <input type="range" id="seek" min="0" max="1000" value="0" aria-label="Konum">
    <div class="ptime"><span id="cur">0:00</span><span id="dur">--:--</span></div>
    <div class="pctl">
      <button class="iconbtn" id="back5" aria-label="5 saniye geri"><b>−5</b></button>
      <button class="mic play" id="play" aria-label="Oynat">${icon("play")}</button>
      <button class="iconbtn" id="fwd5" aria-label="5 saniye ileri"><b>+5</b></button>
    </div>
    <div class="seg wrap" id="speed">${SPEEDS.map((s) => `<a data-s="${s}" class="${s === 1 ? "on" : ""}">${s}×</a>`).join("")}</div>
    <div class="ab">
      <button class="chip" id="setA">A</button><button class="chip" id="setB">B</button>
      <span class="s" id="abInfo">Bölüm tekrarı için A ve B noktalarını işaretle</span>
      <label class="s">Arada <select id="gap">${GAPS.map((g) => `<option value="${g}">${g} sn</option>`).join("")}</select></label>
      <button class="chip" id="abClear" hidden>Temizle</button>
    </div>
    <div id="err" hidden><p class="s">Drive, tarayıcıdaki sitelerin sesi doğrudan çalmasına izin vermiyor. Aşağıda Drive'ın kendi oynatıcısıyla dinleyebilirsin. Hız, ±5 sn ve A–B tekrarı için dosyayı Drive'dan indirip seç; bu cihazda saklanır, bir daha sormaz.</p>
      ${driveId(url) ? `<iframe class="drivepl" src="https://drive.google.com/file/d/${driveId(url)}/preview" allow="autoplay" title="Drive oynatıcısı"></iframe>` : ""}
      <div class="actions"><a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">${icon("download")}Drive'da aç → İndir</a><label class="btn">${icon("upload")}İndirdiğim dosyayı seç<input type="file" id="localau" accept="audio/*,.mp3,.m4a,.wav" hidden></label></div></div>
  </div>
  <section><div class="sh"><h2>Notların</h2></div><div class="card pad"><textarea id="note" rows="4" placeholder="Duyduğun kelimeler, cevaplar…">${esc(note[key] ?? "")}</textarea></div></section>
  ${found?.related.length ? `<section><div class="sh"><h2>İlgili kaynaklar</h2></div><div class="card list">${found.related.map((r) => resourceRow(r)).join("")}</div></section>` : ""}
  <div class="actions"><a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">${icon("link")}Drive'da aç</a></div>`,
    mount(root) {
      const au = root.querySelector<HTMLAudioElement>("#au")!;
      const seek = root.querySelector<HTMLInputElement>("#seek")!;
      const cur = root.querySelector<HTMLElement>("#cur")!, dur = root.querySelector<HTMLElement>("#dur")!;
      const play = root.querySelector<HTMLButtonElement>("#play")!;
      const abInfo = root.querySelector<HTMLElement>("#abInfo")!, abClear = root.querySelector<HTMLElement>("#abClear")!;
      let a: number | null = null, b: number | null = null, waiting = false, dragging = false;
      const gap = () => Number(root.querySelector<HTMLSelectElement>("#gap")!.value);
      const savePos = () => { const p = store.get<Record<string, number>>("listenPos", {}); p[key] = au.currentTime; store.set("listenPos", p); };
      au.addEventListener("loadedmetadata", () => { dur.textContent = fmt(au.duration); if (pos[key] > 5 && pos[key] < au.duration - 3) { au.currentTime = pos[key]; toast(`Kaldığın yerden: ${fmt(pos[key])}`); } });
      let local = false;
      au.addEventListener("error", () => { if (!local) root.querySelector<HTMLElement>("#err")!.hidden = false; });
      const useBlob = (bl: Blob) => { local = true; au.src = URL.createObjectURL(bl); root.querySelector<HTMLElement>("#err")!.hidden = true; };
      files.get<Blob>("lsn:" + key).then((bl) => { if (bl) useBlob(bl); }).catch(() => undefined);
      root.querySelector<HTMLInputElement>("#localau")!.addEventListener("change", async (e) => {
        const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
        await files.set("lsn:" + key, f); useBlob(f); toast("Ses bu cihaza kaydedildi");
      });
      au.addEventListener("play", () => { play.innerHTML = icon("pause"); play.classList.add("on"); markActive(); });
      au.addEventListener("pause", () => { play.innerHTML = icon("play"); play.classList.remove("on"); savePos(); });
      au.addEventListener("timeupdate", () => {
        cur.textContent = fmt(au.currentTime);
        if (!dragging && au.duration) seek.value = String(Math.round((au.currentTime / au.duration) * 1000));
        if (a !== null && b !== null && au.currentTime >= b && !waiting) {
          au.pause(); au.currentTime = a; waiting = true;
          setTimeout(() => { waiting = false; if (root.isConnected) au.play().catch(() => {}); }, gap() * 1000);
        }
      });
      const t = setInterval(() => { if (!root.isConnected) { clearInterval(t); au.pause(); return; } if (!au.paused) savePos(); }, 5000);
      window.addEventListener("hashchange", () => au.pause(), { once: true });
      play.addEventListener("click", () => (au.paused ? au.play().catch((e) => toast(e.message)) : au.pause()));
      root.querySelector("#back5")!.addEventListener("click", () => { au.currentTime = Math.max(0, au.currentTime - 5); });
      root.querySelector("#fwd5")!.addEventListener("click", () => { au.currentTime = Math.min(au.duration || Infinity, au.currentTime + 5); });
      seek.addEventListener("input", () => { dragging = true; if (au.duration) cur.textContent = fmt((Number(seek.value) / 1000) * au.duration); });
      seek.addEventListener("change", () => { dragging = false; if (au.duration) au.currentTime = (Number(seek.value) / 1000) * au.duration; });
      root.querySelectorAll<HTMLElement>("#speed a").forEach((el) => el.addEventListener("click", () => {
        au.playbackRate = Number(el.dataset.s);
        root.querySelectorAll("#speed a").forEach((x) => x.classList.toggle("on", x === el));
      }));
      const paintAb = () => {
        abInfo.textContent = a === null ? "Bölüm tekrarı için A ve B noktalarını işaretle" : b === null ? `A: ${fmt(a)} · şimdi B'yi işaretle` : `${fmt(a)} – ${fmt(b)} tekrar ediyor`;
        abClear.hidden = a === null;
      };
      root.querySelector("#setA")!.addEventListener("click", () => { a = au.currentTime; if (b !== null && b <= a) b = null; paintAb(); });
      root.querySelector("#setB")!.addEventListener("click", () => {
        if (a === null) { toast("Önce A noktasını işaretle"); return; }
        if (au.currentTime <= a + 0.5) { toast("B, A'dan sonra olmalı"); return; }
        b = au.currentTime; au.currentTime = a; paintAb();
      });
      abClear.addEventListener("click", () => { a = b = null; paintAb(); });
      root.querySelector<HTMLTextAreaElement>("#note")!.addEventListener("input", (e) => {
        const n = store.get<Record<string, string>>("listenNote", {}); n[key] = (e.target as HTMLTextAreaElement).value; store.set("listenNote", n);
      });
    },
  };
}
