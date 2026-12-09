// Asistan sohbeti ve ayarları (Android AssistantDialog + AssistantSetup).
import { acceptTerms, chat, configured, EVREN_URL, loadConfig, models, Msg, recommendedModel, saveConfig, systemPrompt, TermsError, termsText } from "./ai";
import { esc, header, icon, md, store, toast, topicById, markActive } from "./core";
import type { View } from "./main";

type Turn = { role: "user" | "assistant"; content: string };
const SUGGEST = [
  "Present perfect ile past simple farkını örneklerle anlat",
  "Reported speech kurallarını özetle ve 3 alıştırma sor",
  "Passive voice: tüm zamanlarda örnek ver",
  "Opinion essay için giriş paragrafı şablonu ver",
  "Gateway'e 3 haftada nasıl hazırlanayım?",
];

export function assistantView(query: URLSearchParams): View {
  const turns = store.get<Turn[]>("chat", []);
  const ozet = query.get("ozet");
  const prefill = ozet ? `"${topicById(ozet)?.topic.name ?? ozet}" konusunu L4 sınavına göre özetle: kurallar, örnek cümleler, sık yapılan hatalar ve 3 kısa alıştırma (cevaplarıyla).` : query.get("q") ?? "";
  const setup = !configured();
  return {
    html: `${header("Asistan", "SouNote Asistan · Evren", "", `<button class="iconbtn" id="clear" aria-label="Sohbeti temizle">${icon("trash")}</button>`)}
  ${setup ? setupCard() : ""}
  <div class="chat" id="chat">${turns.length ? turns.map(bubble).join("") : `<div class="hello">${icon("spark", "i big")}<p>Merhaba! Grammar, kelime, writing ya da sınavlarınla ilgili her şeyi sorabilirsin.</p><div class="sugg">${SUGGEST.map((s) => `<button class="chip" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>`}</div>
  <form class="composer" id="form"><textarea id="inp" rows="1" placeholder="Bir şey sor…">${esc(prefill)}</textarea><button class="send" aria-label="Gönder">${icon("send")}</button></form>`,
    mount(root) {
      const box = root.querySelector<HTMLElement>("#chat")!;
      const inp = root.querySelector<HTMLTextAreaElement>("#inp")!;
      const grow = () => { inp.style.height = "auto"; inp.style.height = Math.min(160, inp.scrollHeight) + "px"; };
      inp.addEventListener("input", grow); grow();
      box.scrollTop = box.scrollHeight;
      window.scrollTo(0, document.body.scrollHeight);
      mountSetup(root);
      root.querySelector("#clear")?.addEventListener("click", () => { store.set("chat", []); location.hash = "#/asistan"; dispatchEvent(new HashChangeEvent("hashchange")); });
      root.querySelectorAll<HTMLElement>("[data-s]").forEach((b) => b.addEventListener("click", () => { inp.value = b.dataset.s!; send(); }));
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !matchMedia("(pointer: coarse)").matches) { e.preventDefault(); send(); } });
      root.querySelector("#form")!.addEventListener("submit", (e) => { e.preventDefault(); send(); });
      let busy = false;
      async function send() {
        const text = inp.value.trim();
        if (!text || busy) return;
        if (!configured()) { toast("Önce asistanı ayarla"); return; }
        busy = true;
        const turns = store.get<Turn[]>("chat", []);
        turns.push({ role: "user", content: text });
        store.set("chat", turns);
        inp.value = ""; grow();
        box.querySelector(".hello")?.remove();
        box.insertAdjacentHTML("beforeend", bubble({ role: "user", content: text }) + `<div class="b a typing"><span></span><span></span><span></span></div>`);
        window.scrollTo(0, document.body.scrollHeight);
        try {
          const msgs: Msg[] = [{ role: "system", content: systemPrompt(store.get("userName", "")) }, ...turns.slice(-16)];
          const reply = await withTerms(() => chat(loadConfig(), msgs));
          turns.push({ role: "assistant", content: reply });
          store.set("chat", turns);
          box.querySelector(".typing")?.remove();
          box.insertAdjacentHTML("beforeend", bubble({ role: "assistant", content: reply }));
          markActive();
        } catch (e) {
          box.querySelector(".typing")?.remove();
          box.insertAdjacentHTML("beforeend", `<div class="b err">${esc((e as Error).message)}</div>`);
        }
        window.scrollTo(0, document.body.scrollHeight);
        busy = false;
      }
    },
  };
}

function bubble(t: Turn): string {
  return t.role === "user" ? `<div class="b u">${esc(t.content).replace(/\n/g, "<br>")}</div>` : `<div class="b a md">${md(t.content)}</div>`;
}

/** Evren ilk kullanımda kullanım şartlarını onaylatır: şartlar gösterilir, kabul edilirse istek tekrarlanır. */
export async function withTerms<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); }
  catch (e) {
    if (!(e instanceof TermsError)) throw e;
    const cfg = loadConfig();
    const { text, version } = await termsText(cfg);
    const ok = await confirmDialog("Evren kullanım şartları", text, "Kabul ediyorum");
    if (!ok) throw new Error("Şartlar kabul edilmeden asistan kullanılamaz");
    await acceptTerms(cfg, version);
    return fn();
  }
}

export function confirmDialog(title: string, body: string, ok: string): Promise<boolean> {
  return new Promise((res) => {
    const d = document.createElement("div");
    d.className = "modal";
    d.innerHTML = `<div class="sheet"><h3>${esc(title)}</h3><div class="scroll">${esc(body).replace(/\n/g, "<br>")}</div><div class="actions"><button class="btn ghost" data-r="0">Vazgeç</button><button class="btn" data-r="1">${esc(ok)}</button></div></div>`;
    document.body.appendChild(d);
    d.querySelectorAll<HTMLElement>("[data-r]").forEach((b) => b.addEventListener("click", () => { d.remove(); res(b.dataset.r === "1"); }));
  });
}

// ---------- kurulum kartı (asistan ve ayarlar sayfasında) ----------
export function setupCard(): string {
  const c = loadConfig();
  return `<div class="card setup" id="setup">
    <div class="t">Asistanı kur (ücretsiz)</div>
    <ol class="steps"><li><a href="https://evren.ssyz.org.tr/api-keys" target="_blank" rel="noopener">evren.ssyz.org.tr/api-keys</a> adresini aç, e-Devlet ile giriş yap.</li><li>"Yeni anahtar oluştur"a bas, anahtarı kopyala.</li><li>Aşağıya yapıştır, <b>Kaydet ve dene</b>'ye bas.</li></ol>
    <label class="field"><span>API anahtarı</span><input id="key" type="password" autocomplete="off" placeholder="evren_llm_…" value="${esc(c.apiKey)}"></label>
    <details><summary>Gelişmiş</summary>
      <label class="field"><span>Adres</span><input id="url" value="${esc(c.baseUrl)}"></label>
      <label class="field"><span>Model</span><input id="model" value="${esc(c.model)}" placeholder="auto"></label>
      <button class="btn ghost sm" id="pick" type="button">Modelleri getir ve en iyisini seç</button>
    </details>
    <div class="actions"><button class="btn" id="save" type="button">Kaydet ve dene</button></div>
    <p class="s" id="stat">Anahtar sadece bu cihazda, tarayıcında saklanır.</p>
  </div>`;
}
export function mountSetup(root: ParentNode) {
  const s = root.querySelector("#setup");
  if (!s) return;
  const val = (id: string) => (s.querySelector<HTMLInputElement>("#" + id)?.value ?? "").trim();
  const stat = s.querySelector<HTMLElement>("#stat")!;
  const read = () => ({ apiKey: val("key"), baseUrl: val("url") || EVREN_URL, model: val("model") || "auto" });
  s.querySelector("#pick")?.addEventListener("click", async () => {
    stat.textContent = "Modeller alınıyor…";
    try {
      const ids = await models(read());
      const best = recommendedModel(ids);
      if (best) (s.querySelector("#model") as HTMLInputElement).value = best;
      stat.textContent = `${ids.length} model bulundu${best ? `, önerilen: ${best}` : ""}`;
    } catch (e) { stat.textContent = (e as Error).message; }
  });
  s.querySelector("#save")?.addEventListener("click", async () => {
    const c = read();
    if (!c.apiKey) { stat.textContent = "Anahtarı yapıştır"; return; }
    saveConfig(c);
    stat.textContent = "Deneniyor…";
    try {
      const r = await withTerms(() => chat(c, [{ role: "user", content: "Sadece 'Hazırım' yaz." }], 0));
      stat.textContent = "Bağlantı tamam: " + r.slice(0, 60);
      toast("Asistan hazır");
    } catch (e) { stat.textContent = (e as Error).message; }
  });
}
