// Asistan: Android AssistantClient + QuestionQuality + Exercises ile aynı istemler ve kalite denetimi (OpenAI uyumlu /chat/completions).
import { cat, parseDate, store, topicById, upcoming, WEEKDAYS, MONTHS } from "./core";

export interface Config { baseUrl: string; model: string; apiKey: string }
export const EVREN_URL = "https://evren-llmapi.ssyz.org.tr/v1";
export const loadConfig = (): Config => store.get<Config>("assistant", { baseUrl: EVREN_URL, model: "auto", apiKey: "" });
export const saveConfig = (c: Config) => store.set("assistant", c);
export const configured = () => loadConfig().apiKey.trim().length > 0;

export type Msg = { role: "system" | "user" | "assistant"; content: string };
export class TermsError extends Error {}
export class NetworkError extends Error {}

const base = (c: Config) => c.baseUrl.trim().replace(/\/+$/, "").replace(/\/chat\/completions$/, "");

async function http(c: Config, path: string, body?: unknown, timeout = 150_000): Promise<{ code: number; text: string }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(base(c) + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${c.apiKey.trim()}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    });
    return { code: res.status, text: await res.text() };
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new NetworkError("Asistan çok uzun süre cevap vermedi, tekrar dene");
    // Tarayıcı CORS ya da ağ hatası (sunucu tarayıcıdan gelen isteğe izin vermiyor olabilir)
    if (/evren-llmapi\.ssyz\.org\.tr/.test(base(c)) && navigator.onLine)
      throw new NetworkError("Evren şimdilik web sitelerinden gelen isteklere izin vermiyor (CORS), bu yüzden asistan sitede Evren'le çalışmıyor. Android uygulamasında çalışır. Sitede kullanmak için Ayarlar → Asistan'da tarayıcıya izin veren OpenAI uyumlu başka bir servis adresi girebilirsin.");
    throw new NetworkError("Asistana bağlanılamadı. İnternet bağlantını kontrol et; sorun sürerse servis tarayıcıdan bağlanmaya izin vermiyor olabilir (Ayarlar → Bağlantıyı dene).");
  } finally { clearTimeout(t); }
}

async function chatOnce(c: Config, messages: Msg[], temperature: number): Promise<string> {
  const { code, text } = await http(c, "/chat/completions", { model: c.model, temperature, messages });
  if (code < 200 || code > 299) {
    let msg = "";
    try { msg = JSON.parse(text).error?.message ?? ""; } catch { /* düz metin */ }
    if (code === 403 && text.includes("terms_not_accepted")) throw new TermsError(msg || "Kullanım şartları onaylanmamış");
    const m: Record<number, string> = {
      401: "Anahtar yanlış ya da iptal edilmiş. Evren → API Anahtarları'ndan yeni anahtar oluşturup Ayarlar'a yapıştır (HTTP 401)",
      403: "Bu anahtarın erişim izni yok (HTTP 403)",
      404: "Adres ya da model bulunamadı (HTTP 404)",
      429: "Evren şu an yoğun ya da günlük kullanım sınırın doldu. Biraz bekleyip tekrar dene (HTTP 429)",
    };
    throw new Error((m[code] ?? `Servis hatası (HTTP ${code})`) + (msg ? `: ${msg}` : ""));
  }
  return (JSON.parse(text).choices?.[0]?.message?.content ?? "").trim();
}

export async function chat(c: Config, messages: Msg[], temperature = 0.4): Promise<string> {
  if (!c.apiKey.trim()) throw new Error("Asistan ayarlı değil: Ayarlar → Asistan'dan anahtarını gir");
  try { return await chatOnce(c, messages, temperature); }
  catch (e) {
    if (!(e instanceof Error) || e instanceof TermsError || !e.message.includes("HTTP 429")) throw e;
    await new Promise((r) => setTimeout(r, 5000));
    return chatOnce(c, messages, temperature);
  }
}

const NOT_CHAT = ["embed", "rerank", "whisper", "tts", "speech", "audio", "guard", "moderation", "bge", "e5-", "ocr", "image"];
export async function models(c: Config): Promise<string[]> {
  const { code, text } = await http(c, "/models", undefined, 30_000);
  if (code === 401) throw new Error("Anahtar yanlış ya da iptal edilmiş (HTTP 401)");
  if (code < 200 || code > 299) throw new Error(`Model listesi alınamadı (HTTP ${code})`);
  const ids: string[] = (JSON.parse(text).data ?? []).map((m: { id: string }) => m.id).filter(Boolean);
  return [...new Set(ids.filter((id) => !NOT_CHAT.some((n) => id.toLowerCase().includes(n))))];
}
export function modelScore(id: string): number {
  const s = id.toLowerCase();
  if (s === "auto") return 0;
  const moe = s.match(/(\d+)x(\d+(?:\.\d+)?)b/);
  const sizes = [...s.matchAll(/(\d+(?:\.\d+)?)b(?![a-z])/g)].map((m) => parseFloat(m[1]));
  const size = moe ? parseFloat(moe[1]) * parseFloat(moe[2]) : sizes.length ? Math.max(...sizes) : 20;
  let score = Math.log(1 + size) * 10;
  if (/instruct|chat|-it/.test(s)) score += 6;
  if (["qwen3", "qwen2.5", "llama-3.3", "llama3.3", "llama-4", "gpt-oss", "gemma-3", "gemma3", "deepseek", "mistral-large", "mistral-small", "kimi", "glm"].some((x) => s.includes(x))) score += 8;
  if (["coder", "code", "math"].some((x) => s.includes(x))) score -= 15;
  if (["vl", "vision"].some((x) => s.includes(x))) score -= 6;
  if (["mini", "tiny", "nano", "small"].some((x) => s.includes(x)) && !s.includes("mistral-small")) score -= 8;
  if (s.includes("base") && !s.includes("instruct")) score -= 10;
  return score;
}
export function recommendedModel(ids: string[]): string | null {
  let best: string | null = null, bs = 0;
  for (const id of ids) { const sc = modelScore(id); if (sc > bs) { bs = sc; best = id; } }
  return best;
}
/** Ağır işler (soru üretme, denetim, puanlama) için: model "auto" ise en güçlü model (6 saat önbellekli). */
export async function heavy(c: Config): Promise<Config> {
  if (c.model.toLowerCase() !== "auto") return c;
  const key = c.baseUrl + c.apiKey.slice(-6);
  const cached = store.get<{ key: string; model: string; at: number } | null>("bestModel", null);
  if (cached && cached.key === key && Date.now() - cached.at < 6 * 3600_000) return { ...c, model: cached.model };
  try {
    const best = recommendedModel(await models(c));
    if (!best) return c;
    store.set("bestModel", { key, model: best, at: Date.now() });
    return { ...c, model: best };
  } catch { return c; }
}
export async function termsText(c: Config): Promise<{ text: string; version: number }> {
  const { code, text } = await http(c, "/terms/text", undefined, 30_000);
  if (code < 200 || code > 299) throw new Error(`Şartlar alınamadı (HTTP ${code})`);
  try {
    const j = JSON.parse(text);
    const body = ["text", "content", "terms", "metin"].map((k) => j[k]).find((v) => typeof v === "string" && v.trim()) ?? JSON.stringify(j, null, 2);
    return { text: body.trim(), version: Number(j.version ?? 1) };
  } catch { return { text: text.trim(), version: 1 }; }
}
export async function acceptTerms(c: Config, version: number) {
  const { code, text } = await http(c, "/terms/accept", { version }, 30_000);
  if (code < 200 || code > 299) throw new Error(`Onay gönderilemedi (HTTP ${code}): ${text.slice(0, 200)}`);
}

// ---------- JSON ayıklama ----------
function jsonArray(reply: string, err: string): any[] {
  const s = reply.indexOf("["), e = reply.lastIndexOf("]");
  if (s < 0 || e <= s) throw new Error(err);
  return JSON.parse(reply.slice(s, e + 1));
}
function jsonObject(reply: string, err: string): any {
  const s = reply.indexOf("{"), e = reply.lastIndexOf("}");
  if (s < 0 || e <= s) throw new Error(err);
  return JSON.parse(reply.slice(s, e + 1));
}

// ---------- soru kalitesi (QuestionQuality.kt) ----------
export const EXAM_STYLE = `You write questions for Ankara University School of Foreign Languages, Level 4 (CEFR B1+, SpeakOut B1+) progress tests.
Real exam items look like this:
- Cloze / sentence completion: a natural sentence (12-25 words) with ONE gap "____"; four options of the SAME category
  (e.g. four linkers: although / despite / however / therefore; four verb forms: had lived / lives / has lived / is living).
- Vocabulary in context: the target word is tested inside a meaningful sentence, distractors are real B1+ words of the same part of speech.
- Short reading: a 70-120 word paragraph followed by a question about main idea, detail, inference, reference ("it" refers to…) or word meaning.
Quality rules (all mandatory):
1. Exactly ONE option is correct; the other three must be clearly wrong for a careful student, but plausible to a careless one.
2. Never repeat an option. Never use "all of the above", "none of the above", "both A and B".
3. Options must be parallel in form and similar in length; the correct one must not stand out (not always the longest).
4. Test understanding, not trivia: avoid questions answerable without reading the sentence, avoid obvious nonsense distractors.
5. Every item tests a DIFFERENT point; do not write two items about the same rule with the same sentence pattern.
6. Natural, error-free English (except the deliberate gap). B1+ level: not childish, not C1 academic.
7. Mix difficulty: about 30% medium, 50% challenging, 20% hard (two distractors that look right until you check the grammar).`;

export interface Mcq { q: string; options: string[]; answer: number; why: string; topic: string; source: string }
const BANNED = ["all of the above", "none of the above", "both a and b", "all of them", "none of them"];
export const stripLabel = (s: string) => s.trim().replace(/^[([]?[A-Da-d][).:\]]\s+/, "").trim();
export function normalize(s: string): string {
  return s.normalize("NFKC").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').toLowerCase().replace(/\s+/g, " ").trim().replace(/[.!?,;:]+$/, "").trim();
}
const norm = (s: string) => normalize(stripLabel(s));
function shuffle<T>(a: T[]): T[] { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
export function clean(m: Mcq): Mcq | null {
  const q = m.q.trim();
  const opts = m.options.map(stripLabel).filter(Boolean);
  if (q.length < 8 || opts.length !== 4 || m.answer < 0 || m.answer >= opts.length) return null;
  if (new Set(opts.map(norm)).size !== 4) return null;
  if (opts.some((o) => BANNED.some((b) => o.toLowerCase().includes(b)))) return null;
  const correct = opts[m.answer];
  const sh = shuffle(opts);
  return { ...m, q, options: sh, answer: sh.indexOf(correct), why: m.why.trim() };
}
function distinctBy<T>(items: T[], seen: Set<string>, stem: (t: T) => string): T[] {
  return items.filter((it) => { const k = norm(stem(it)).replace(/[^a-z0-9 ]/g, "").slice(0, 120); if (seen.has(k)) return false; seen.add(k); return true; });
}
async function verify(c: Config, items: Mcq[]): Promise<boolean[]> {
  if (!items.length) return [];
  const list = items.map((m, i) => ({ id: i + 1, question: m.q, options: m.options.map((o, k) => `${"ABCD"[k]}) ${o}`) }));
  const prompt = `You are a strict English teacher checking a B1+ multiple-choice test before it is given to students.
Solve every question yourself. For each one, decide which option is correct (0 = A, 1 = B, 2 = C, 3 = D).
Set "ambiguous": true if more than one option could be correct, no option is correct, the sentence has an error, or the question is unclear.
Return ONLY a JSON array, nothing else: [{"id": 1, "answer": 0, "ambiguous": false}]

Questions:
${JSON.stringify(list)}`;
  try {
    const arr = jsonArray(await chat(c, [{ role: "user", content: prompt }], 0), "");
    const ok = new Map<number, boolean>();
    for (const o of arr) { const id = Number(o?.id) - 1; if (id >= 0 && id < items.length) ok.set(id, !o.ambiguous && Number(o.answer) === items[id].answer); }
    return items.map((_, i) => ok.get(i) ?? true);
  } catch { return items.map(() => true); }
}

// ---------- deneme sınavı ----------
export interface Question extends Mcq {}
export async function practiceTest(cfg: Config, topic: string, source: string, count: number, topics: string[] = [], progress?: (s: string) => void): Promise<Question[]> {
  const strong = await heavy(cfg);
  const material = !source.trim()
    ? "No course text is given: write the questions from the topic title, at Level 4 (B1+, SpeakOut B1+) exam standard."
    : `Each item must include a "source": a SHORT exact quote (5-15 words, copied verbatim from the course material) that supports the correct answer. For grammar items, quote the example/rule sentence they are based on.\nBase the questions ONLY on the course material below (its grammar points, vocabulary and texts):\n<<<\n${source.slice(0, 14000)}\n>>>`;
  const topicRule = topics.length ? `\nSpread the questions over these course topics and give each item a "topic" field with EXACTLY one of these names: ${topics.join(" | ")}` : "";
  const seen = new Set<string>();
  const kept: Mcq[] = [];
  for (let round = 0; round < 3; round++) {
    const need = count - kept.length;
    if (need <= 0) break;
    progress?.(round === 0 ? "Sorular yazılıyor…" : `Eksik ${need} soru tamamlanıyor…`);
    const avoid = kept.length ? "\nDo NOT repeat or paraphrase these existing questions:\n" + kept.map((k) => "- " + k.q.slice(0, 140)).join("\n") : "";
    const prompt = `${EXAM_STYLE}

Write ${need + 3} multiple-choice questions on the topic "${topic}".
${material}
Mix item types: about half sentence-completion/cloze on the grammar points, a third vocabulary in context, the rest short reading
(put the paragraph inside "q", then the question). "why": ONE sentence in Turkish explaining why the answer is right and the main distractor wrong.${topicRule}${avoid}
Return ONLY a JSON array, nothing else:
[{"q": "...", "options": ["...", "...", "...", "..."], "answer": 0, "why": "..."${topics.length ? ', "topic": "..."' : ""}}]`;
    let reply: string;
    try { reply = await chat(strong, [{ role: "user", content: prompt }], 0.7); }
    catch (e) { if (!kept.length) throw e; break; }
    let arr: any[];
    try { arr = jsonArray(reply, "Asistan soruları beklenen biçimde vermedi, tekrar dene"); }
    catch (e) { if (round === 2 && !kept.length) throw e; continue; }
    const fresh = arr.map((o) => {
      if (!o || !Array.isArray(o.options)) return null;
      const t = String(o.topic ?? "").trim();
      const tm = topics.find((x) => x.toLowerCase() === t.toLowerCase()) ?? "";
      return clean({ q: String(o.q ?? ""), options: o.options.map(String), answer: Number(o.answer ?? -1), why: String(o.why ?? ""), topic: tm, source: String(o.source ?? "").trim() });
    }).filter(Boolean) as Mcq[];
    const unique = distinctBy(fresh, seen, (m) => m.q);
    progress?.("Sorular denetleniyor…");
    const v = await verify(strong, unique);
    kept.push(...unique.filter((_, i) => v[i]).slice(0, need));
  }
  if (!kept.length) throw new Error("Uygun soru çıkarılamadı, tekrar dene");
  return kept;
}

// ---------- alıştırma (Exercises.kt) ----------
export type ExType = "mcq" | "gap" | "rewrite" | "open";
export const EX_TYPES: { key: ExType; label: string; brief: string }[] = [
  { key: "mcq", label: "Çoktan seçmeli", brief: "4 şık, tek doğru" },
  { key: "gap", label: "Boşluk doldurma", brief: "cümlede ___ ile gösterilen boşluğa tek kelime ya da kısa ifade; parantez içinde fiil/ipucu verilebilir" },
  { key: "rewrite", label: "Yeniden yazma", brief: "verilen cümleyi anlamı bozmadan istenen yapıyla yeniden yaz (ör. relative clause, conditional, passive)" },
  { key: "open", label: "Açık uçlu", brief: "kısa cevaplı soru ya da 1-2 cümle yazdıran görev" },
];
export interface Exercise { type: ExType; question: string; options: string[]; answerIndex: number; answer: string; accept: string[]; given: string; why: string }
export interface Verdict { score: number; feedback: string; fix: string }

function parseExercises(reply: string): Exercise[] {
  const arr = jsonArray(reply, "Asistan alıştırmayı beklenen biçimde vermedi, tekrar dene");
  const out: Exercise[] = [];
  for (const o of arr) {
    const type = String(o?.type ?? "").toLowerCase().trim() as ExType;
    if (!EX_TYPES.some((t) => t.key === type)) continue;
    const q = String(o.q ?? "").trim(), why = String(o.why ?? "").trim();
    if (type === "mcq") {
      const options = (Array.isArray(o.options) ? o.options : []).map((x: unknown) => stripLabel(String(x))).filter(Boolean);
      const a = Number(o.answer ?? -1);
      if (q && options.length >= 2 && a >= 0 && a < options.length) out.push({ type, question: q, options, answerIndex: a, answer: options[a], accept: [], given: "", why });
    } else {
      const answer = String(o.answer ?? "").trim();
      if (!q || !answer) continue;
      const accept = (Array.isArray(o.accept) ? o.accept : []).map((x: unknown) => String(x).trim()).filter(Boolean);
      out.push({ type, question: q, options: [], answerIndex: -1, answer, accept, given: String(o.given ?? "").trim(), why });
    }
  }
  if (!out.length) throw new Error("Alıştırma çıkarılamadı");
  return out;
}
async function verifyGaps(c: Config, items: Exercise[]): Promise<boolean[]> {
  if (!items.length) return [];
  const list = items.map((e, i) => ({ id: i + 1, sentence: e.question }));
  const prompt = `You are a strict English teacher checking a B1+ gap-fill exercise. Fill each gap (____ or ___) with the single best answer,
following any hint in brackets. Set "ambiguous": true if several clearly different answers are equally correct or the sentence is unclear.
Return ONLY a JSON array, nothing else: [{"id": 1, "answer": "...", "ambiguous": false}]

Sentences:
${JSON.stringify(list)}`;
  try {
    const arr = jsonArray(await chat(c, [{ role: "user", content: prompt }], 0), "");
    const ok = new Map<number, boolean>();
    for (const o of arr) {
      const id = Number(o?.id) - 1;
      if (id < 0 || id >= items.length) continue;
      const g = normalize(String(o.answer ?? ""));
      ok.set(id, !o.ambiguous && [items[id].answer, ...items[id].accept].some((x) => normalize(x) === g));
    }
    return items.map((_, i) => ok.get(i) ?? true);
  } catch { return items.map(() => true); }
}
export async function generateExercises(cfg: Config, topic: string, source: string, count: number, types: ExType[], progress?: (s: string) => void): Promise<Exercise[]> {
  const strong = await heavy(cfg);
  const use = types.length ? types : EX_TYPES.map((t) => t.key);
  const kinds = EX_TYPES.filter((t) => use.includes(t.key)).map((t) => `- "${t.key}": ${t.brief}`).join("\n");
  const material = !source.trim() ? "No course text is given: write the items from the topic title, at Level 4 (B1+, SpeakOut B1+) exam standard." : `Base the items ONLY on the course material below:\n<<<\n${source.slice(0, 14000)}\n>>>`;
  const seen = new Set<string>();
  const kept: Exercise[] = [];
  for (let round = 0; round < 3; round++) {
    const need = count - kept.length;
    if (need <= 0) break;
    progress?.(round === 0 ? "Alıştırma hazırlanıyor…" : `Eksik ${need} madde tamamlanıyor…`);
    const avoid = kept.length ? "\nDo NOT repeat or paraphrase these existing items:\n" + kept.map((k) => "- " + k.question.slice(0, 140)).join("\n") : "";
    const prompt = `${EXAM_STYLE}

Write ${need + 3} practice items on the topic "${topic}".
${material}
Item types to use (spread them evenly):
${kinds}
Format rules:
- "mcq": "options" 4 options, "answer" index of the correct option (0-3).
- "gap": "q" is a full sentence with ONE gap written ____ ; a hint in brackets is allowed, e.g. "(live)". "answer" fills the gap; "accept" lists other correct spellings (contracted/full form). The gap must have one clear answer.
- "rewrite": "given" is the original sentence, "q" the instruction with the key word in capitals (e.g. "Rewrite using SO AS TO"), "answer" the correct sentence. Like real exam rewrite items: combine two sentences, change the structure, keep the meaning.
- "open": "answer" a short model answer.
- "why": ONE sentence in Turkish (the rule or the clue).${avoid}
Return ONLY a JSON array, nothing else:
[{"type": "mcq", "q": "...", "options": ["...", "...", "...", "..."], "answer": 0, "why": "..."},
 {"type": "gap", "q": "She ____ (live) here since 2020.", "answer": "has lived", "accept": ["has been living"], "why": "..."},
 {"type": "rewrite", "given": "...", "q": "...", "answer": "...", "why": "..."},
 {"type": "open", "q": "...", "answer": "...", "why": "..."}]`;
    let reply: string;
    try { reply = await chat(strong, [{ role: "user", content: prompt }], 0.7); }
    catch (e) { if (!kept.length) throw e; break; }
    let parsed: Exercise[];
    try { parsed = parseExercises(reply); } catch (e) { if (round === 2 && !kept.length) throw e; continue; }
    const cleaned = parsed.map((e) => {
      if (e.type !== "mcq") return e;
      const m = clean({ q: e.question, options: e.options, answer: e.answerIndex, why: e.why, topic: "", source: "" });
      return m ? { ...e, question: m.q, options: m.options, answerIndex: m.answer, answer: m.options[m.answer] } : null;
    }).filter((e): e is Exercise => !!e && use.includes(e.type));
    const unique = distinctBy(cleaned, seen, (e) => e.given + " " + e.question);
    progress?.("Maddeler denetleniyor…");
    const mcqs = unique.filter((e) => e.type === "mcq"), gaps = unique.filter((e) => e.type === "gap");
    const mOk = await verify(strong, mcqs.map((e) => ({ q: e.question, options: e.options, answer: e.answerIndex, why: e.why, topic: "", source: "" })));
    const gOk = await verifyGaps(strong, gaps);
    const bad = new Set<Exercise>([...mcqs.filter((_, i) => !mOk[i]), ...gaps.filter((_, i) => !gOk[i])]);
    kept.push(...unique.filter((e) => !bad.has(e)).slice(0, need));
  }
  if (!kept.length) throw new Error("Uygun alıştırma çıkarılamadı, tekrar dene");
  return kept;
}
export function checkLocally(e: Exercise, choice: number, text: string): Verdict | null {
  if (e.type === "mcq") return choice < 0 ? { score: 0, feedback: "Cevap verilmedi", fix: "" } : { score: choice === e.answerIndex ? 1 : 0, feedback: "", fix: "" };
  if (!text.trim()) return { score: 0, feedback: "Cevap verilmedi", fix: "" };
  if (e.type === "gap" && [e.answer, ...e.accept].some((a) => normalize(a) === normalize(text))) return { score: 1, feedback: "", fix: "" };
  return null;
}
export async function gradeExercises(cfg: Config, items: { e: Exercise; user: string }[]): Promise<Verdict[]> {
  if (!items.length) return [];
  const list = items.map(({ e, user }, i) => ({ id: i + 1, type: e.type, question: e.question, ...(e.given ? { given: e.given } : {}), model_answer: e.answer, student_answer: user }));
  const prompt = `Sen İngilizce hazırlık L4 (B1+) öğretmenisin. Öğrencinin alıştırma cevaplarını değerlendir.
Kurallar:
- Örnek cevap tek doğru değildir: dilbilgisi doğru, anlamı koruyan ve yönergeye uyan başka cevaplar da doğrudur.
- Küçük yazım hatası anlamı bozmuyorsa "score": 0.5; tamamen doğruysa 1; yanlışsa 0.
- "feedback": Türkçe, tek kısa cümle (neden doğru/yanlış). "fix": yanlış ya da kısmen doğruysa öğrencinin cevabının düzeltilmiş hali, doğruysa boş.
- SADECE JSON dizisi döndür, başka hiçbir şey yazma: [{"id": 1, "score": 1, "feedback": "...", "fix": ""}]

Cevaplar:
${JSON.stringify(list, null, 1)}`;
  const arr = jsonArray(await chat(await heavy(cfg), [{ role: "user", content: prompt }], 0.2), "Değerlendirme beklenen biçimde gelmedi, tekrar dene");
  const by = new Map<number, Verdict>();
  arr.forEach((o: any, i: number) => by.set(Number(o?.id ?? i + 1), { score: Math.max(0, Math.min(1, Number(o?.score ?? 0))), feedback: String(o?.feedback ?? "").trim(), fix: String(o?.fix ?? "").trim() }));
  return items.map((_, i) => by.get(i + 1) ?? { score: 0, feedback: "Değerlendirilemedi", fix: "" });
}

// ---------- bilgi kartı ve çalışma planı ----------
export async function generateCards(cfg: Config, source: string, count = 10): Promise<{ q: string; a: string }[]> {
  const prompt = `Aşağıdaki ders metninden en önemli bilgileri ölçen ${count} bilgi kartı hazırla (İngilizce hazırlık L4 öğrencisi için).
Kurallar:
- Ön yüz (q) kısa bir soru ya da boşluk doldurma; arka yüz (a) kısa ve net cevap.
- Kelime varsa: q = İngilizce kelime/ifade ve örnek cümle, a = Türkçe anlamı.
- Grammar varsa: q = kuralı sınayan cümle, a = doğru kullanım ve kısa açıklama.
- Sadece metindeki bilgiye dayan, uydurma.
- SADECE JSON dizisi döndür, başka hiçbir şey yazma: [{"q": "...", "a": "..."}]

Metin:
<<<
${source.slice(0, 12000)}
>>>`;
  const arr = jsonArray(await chat(cfg, [{ role: "user", content: prompt }]), "Asistan kartları beklenen biçimde vermedi, tekrar dene");
  const out = arr.map((o: any) => ({ q: String(o?.q ?? o?.front ?? "").trim(), a: String(o?.a ?? o?.back ?? "").trim() })).filter((c: { q: string; a: string }) => c.q && c.a);
  if (!out.length) throw new Error("Metinden kart çıkarılamadı");
  return out;
}
export async function studyPlan(cfg: Config, exam: string, details: string, days: number): Promise<{ day: number; task: string }[]> {
  const prompt = `İngilizce hazırlık L4 (B1+) öğrencisi için sınava kadar gerçekçi bir çalışma planı hazırla.
Sınav: ${exam}
Sınava ${days} gün var (1. gün = yarın, ${days}. gün = sınav günü; sınav günü sadece kısa bir tekrar).
${details}
Kurallar:
- Her gün için 1 ya da 2 görev; her görev tek satır, en fazla 90 karakter, Türkçe ve somut (ne çalışılacak, nasıl).
- Konuları günlere dağıt; son iki günde tekrar ve deneme olsun.
- SADECE JSON dizisi döndür, başka hiçbir şey yazma: [{"day": 1, "task": "..."}]`;
  const arr = jsonArray(await chat(cfg, [{ role: "user", content: prompt }]), "Asistan planı beklenen biçimde vermedi, tekrar dene");
  const out = arr.map((o: any) => ({ day: Number(o?.day ?? 0), task: String(o?.task ?? "").trim().slice(0, 140) })).filter((p: { day: number; task: string }) => p.day >= 1 && p.day <= days && p.task).sort((a: { day: number }, b: { day: number }) => a.day - b.day);
  if (!out.length) throw new Error("Plan çıkarılamadı");
  return out;
}

// ---------- writing / speaking puanlama ----------
export interface Feedback { total: number; summary: string; criteria: { name: string; score: number; max: number; comment: string }[]; strengths: string[]; mistakes: { wrong: string; right: string; why: string }[]; improved: string }
function parseFeedback(text: string): Feedback {
  const o = jsonObject(text, "Değerlendirme beklenen biçimde gelmedi, tekrar dene");
  const criteria = (o.criteria ?? []).map((c: any) => ({ name: String(c.name ?? ""), score: Number(c.score ?? 0), max: Number(c.max ?? 20), comment: String(c.comment ?? "") }));
  return {
    total: Math.max(0, Math.min(100, Number(o.total ?? criteria.reduce((a: number, c: { score: number }) => a + c.score, 0)))),
    summary: String(o.summary ?? ""), criteria,
    strengths: (o.strengths ?? []).map(String).filter(Boolean),
    mistakes: (o.mistakes ?? []).map((m: any) => ({ wrong: String(m.wrong ?? ""), right: String(m.right ?? ""), why: String(m.why ?? "") })),
    improved: String(o.improved ?? ""),
  };
}
export const ESSAY_TYPES = {
  essay: { label: "Opinion Essay", min: 250, max: 300, minutes: 50, brief: "Giriş (genel cümleler + tez cümlesi), iki gelişme paragrafı (her biri bir nedeni destekler), sonuç (tezin yeniden ifadesi + son düşünce)." },
  paragraph: { label: "Opinion Paragraph", min: 120, max: 160, minutes: 25, brief: "Konu cümlesi (görüş), iki-üç destekleyici neden ve örnek, sonuç cümlesi." },
} as const;
export type EssayKind = keyof typeof ESSAY_TYPES;
export async function gradeEssay(cfg: Config, kind: EssayKind, topic: string, text: string): Promise<Feedback> {
  const t = ESSAY_TYPES[kind];
  const prompt = `Sen Ankara Üniversitesi YDYO İngilizce Hazırlık L4 (B1+, SpeakOut) yazma sınavı değerlendiricisisin. Öğrencinin ${t.label} yazısını puanla.
Beklenen yapı: ${t.brief} Hedef uzunluk: ${t.min}-${t.max} kelime.

Ölçütler (toplam 100):
1. "Görev ve içerik" (20): soruya net bir görüşle cevap, nedenler ve destekleyici örnekler/açıklamalar yeterli ve konuyla ilgili.
2. "Düzen ve paragraf yapısı" (20): giriş-tez cümlesi, konu cümleleri, gelişme, sonuç; mantıklı sıra.
3. "Bağlaçlar ve bütünlük" (20): linkers (Firstly, In addition, However, In conclusion...) doğru ve çeşitli; cümleler arası akış.
4. "Dil bilgisi" (20): zaman uyumu, cümle yapısı, article/preposition, özne-yüklem uyumu; B1+ yapılar (relative clauses, conditionals, passive...).
5. "Kelime bilgisi ve yazım" (20): uygun ve çeşitli kelime, collocations, yazım ve noktalama.
Uzunluk hedefin çok altındaysa "Görev ve içerik" puanını düşür. B1+ öğrencisine adil ol; ne çok cömert ne çok sert.

Açıklamaları Türkçe yaz; İngilizce örnekleri İngilizce bırak. En fazla 10 hata göster (en önemlileri).
"improved": öğrencinin yazısının düzeltilmiş ve biraz geliştirilmiş hali (aynı fikirler, aynı uzunluk civarı, B1+ düzeyinde; yeni fikir ekleme).
SADECE şu JSON'u döndür, başka hiçbir şey yazma:
{"total": 0, "summary": "2-3 cümle genel değerlendirme", "criteria": [{"name": "...", "score": 0, "max": 20, "comment": "..."}],
 "strengths": ["..."], "mistakes": [{"wrong": "öğrencinin yazdığı", "right": "doğrusu", "why": "kısa açıklama"}], "improved": "..."}

Konu: ${topic}

Öğrencinin yazısı:
<<<
${text.slice(0, 8000)}
>>>`;
  return parseFeedback(await chat(await heavy(cfg), [{ role: "user", content: prompt }]));
}
export async function gradeSpeaking(cfg: Config, topic: string, transcript: string, seconds: number, words: number): Promise<Feedback> {
  const prompt = `Sen Ankara Üniversitesi YDYO İngilizce Hazırlık L4 (B1+, SpeakOut) konuşma sınavı değerlendiricisisin.
Öğrenci aşağıdaki konuda ${seconds} saniye konuştu (${words} kelime, dakikada ${seconds > 0 ? Math.round((words * 60) / seconds) : 0} kelime).
Metin cihazın konuşma tanımasıyla yazıya döküldü: noktalama ve büyük harf yok, bazı kelimeler yanlış tanınmış olabilir; bunları hata sayma.
Telaffuzu değerlendirme (metinden anlaşılmaz).

Ölçütler (toplam 100):
1. "Görev ve içerik" (25): konuya cevap, fikirler, nedenler ve örnekler; yeterli uzunluk.
2. "Akıcılık ve bütünlük" (25): konuşma hızı, fikirlerin sırası, bağlaçlar (first of all, because, however, for example...), tekrarlar.
3. "Dil bilgisi" (25): zamanlar, cümle yapısı, B1+ yapılar (conditionals, relative clauses, present perfect...).
4. "Kelime bilgisi" (25): uygun ve çeşitli kelime, collocations.
B1+ öğrencisine adil ol. Açıklamaları Türkçe yaz; İngilizce örnekleri İngilizce bırak. En fazla 8 hata göster.
"improved": aynı fikirlerle, B1+ düzeyinde, konuşma diliyle örnek bir cevap (yaklaşık aynı uzunlukta).
SADECE şu JSON'u döndür, başka hiçbir şey yazma:
{"total": 0, "summary": "2-3 cümle genel değerlendirme", "criteria": [{"name": "...", "score": 0, "max": 25, "comment": "..."}],
 "strengths": ["..."], "mistakes": [{"wrong": "öğrencinin söylediği", "right": "doğrusu", "why": "kısa açıklama"}], "improved": "..."}

Konu: ${topic}

Öğrencinin konuşması:
<<<
${transcript.slice(0, 8000)}
>>>`;
  return parseFeedback(await chat(await heavy(cfg), [{ role: "user", content: prompt }]));
}
export async function suggestTopic(cfg: Config, what: string): Promise<string> {
  const reply = await chat(cfg, [{ role: "user", content: what }]);
  const line = reply.split("\n").map((l) => l.trim().replace(/^["*\-\s]+|["*\-\s]+$/g, "")).find((l) => l.length > 10);
  if (!line) throw new Error("Konu alınamadı");
  return line;
}
export const essayTopicPrompt = (kind: EssayKind) => `İngilizce hazırlık L4 (B1+) öğrencisi için tek bir ${ESSAY_TYPES[kind].label} konusu yaz. Sadece konu sorusunu İngilizce yaz (ör. "... Do you agree or disagree?"), başka hiçbir şey yazma.`;
export const speakingTopicPrompt = `İngilizce hazırlık L4 (B1+) öğrencisi için 1-2 dakikalık konuşma pratiği konusu yaz. Sadece konuyu tek bir İngilizce soru ya da yönerge olarak yaz (ör. "Talk about ..."), başka hiçbir şey yazma.`;

// ---------- sistem talimatı ----------
export function systemPrompt(userName: string): string {
  const now = new Date();
  const fmt = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} ${WEEKDAYS[d.getDay()]} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const up = upcoming(12).map((e) => {
    const topics = e.topics.map((t) => topicById(t)?.topic.name).filter(Boolean).join(", ");
    return `- ${fmt(parseDate(e.date, e.time))}${e.slot ? ` (${e.slot})` : ""}: ${e.title}${topics ? ` — konular: ${topics}` : ""}`;
  }).join("\n");
  const courses = cat.courses.filter((c) => c.id !== "auto").map((c) => `- ${c.name}: ${c.topics.map((t) => t.name).join(", ")}`).join("\n");
  return `Sen SouNote uygulamasının içindeki yardımcı asistansın. Adın "SouNote Asistan".
Kullanıcı${userName ? ` (${userName})` : ""} Ankara Üniversitesi Yabancı Diller Yüksekokulu İngilizce hazırlık L4 (B1+, SpeakOut) öğrencisi.
Bugün: ${fmt(now)}.

Nasıl cevap vereceksin:
- Türkçe, kısa, net ve samimi yaz. İngilizce örnekleri İngilizce ver, gerekirse Türkçesini parantezle ekle.
- Grammar sorularında kuralı, ipucunu ve 2-3 örneği ver; istenirse alıştırma sor ve cevabını kontrol et.
- Writing (opinion paragraph/essay) metni gelirse: yapı (giriş-thesis, body, conclusion), linkers, grammar ve kelime hatalarını madde madde göster, düzeltilmiş halini ver.
- Kullanıcının açık belgesinin metni verildiyse cevabı o metne dayandır; metinde olmayan şeyi uydurma, emin değilsen söyle.
- Bilmediğin bir tarih/kuralı uydurma.
- Sadece sorulana cevap ver; konu dışına çıkma, kendini tekrar etme, uzun giriş/kapanış cümleleri yazma.
- Türkçen düzgün ve doğal olsun; anlamsız, yarım ya da karışık dilli cümle kurma. Emin değilsen "emin değilim" de.
- Alıştırma/soru hazırlarken her sorunun tek doğru cevabı olsun, şıklar birbirinden farklı olsun; cevabı kendin çözüp kontrol et.

Uygulama (SouNote Web) hakkında: Bugün (günün dersleri, yaklaşanlar), Kütüphane (PDF ve defterlere kalemle not), Çalış (haftalar, dersler,
deneme sınavı, alıştırma, bilgi kartları, yazı stüdyosu, speaking, listening), Takvim (sınavlar), Not ortalaması. Android'de tam uygulama da var.

Hazırlık programı kuralları (Ankara Üniversitesi YDYO Öğrenci El Kitabı 2026-2027):
- Kur başarı notu = kur içi değerlendirme %40 + Kur Atlama Sınavı %60; kuru geçmek için en az 70.
- Kur içi: Kısa Sınav 1 %10, Ara Sınav (Progress Test) 1 %20, Kısa Sınav 2 %10, Ara Sınav 2 %20, Sözlü Performans 1 ve 2 %10'ar, Yazma Sınavı 1 ve 2 %10'ar.
- Kur Atlama Sınavı: Dinleme-Okuma-Dil Kullanımı %60, Yazma %20, Sözlü %20.
- L4 kurunu geçenler Güz Yeterlik Sınavına girer; en az 70 alan hazırlığı bitirir. Derslere en az %85 devam zorunlu.

L4 ders konuları:
${courses}

Yaklaşan L4 sınav ve ödevleri:
${up || "(kayıt yok)"}`;
}
