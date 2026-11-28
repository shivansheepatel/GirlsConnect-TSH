// GirlsConnect API: everything runs in the browser. No server, no localhost.
// The app calls Google Gemini directly with the key in config.js (or Settings > Gemini key).
// Without a key, the on-device checks still run and anything with photos waits for a moderator.
const API = (() => {
  const LS = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  // Several keys (one per teammate's Google account = separate free quotas) and several models.
  // If one key is out of quota or one model is busy, the next one is tried automatically.
  const CFG = window.GC_CONFIG || {};
  const real = k => k && !/paste|your/i.test(k);
  let KEYS = [].concat(CFG.geminiKeys || [], CFG.geminiKey || []).map(k => String(k).trim()).filter(real);
  const saved = LS.get("gc_gemini_key", ""); if (real(saved) && !KEYS.includes(saved)) KEYS.push(saved);
  let KEY = KEYS[0] || "";
  const MODELS = [].concat(CFG.models || [], CFG.model || [], ["gemini-3.8-flash", "gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.8-flash-lite"]).filter((m, i, a) => m && a.indexOf(m) === i);
  let lastUsed = "";
  const badKeys = new Set();
  const ready = Promise.resolve();
  const ai = () => !!KEY;
  const online = ai;
  const status = () => ({ ok: true, gemini: ai(), stripe: false });
  function setKey(k) { k = (k || "").trim(); LS.set("gc_gemini_key", k); if (real(k)) { KEYS = [k, ...KEYS.filter(x => x !== k)]; KEY = k; } }
  const hasKey = () => !!KEY;

  // ---------------- local data (this browser)
  const DB = {
    reports: LS.get("gc_reports", []), audit: LS.get("gc_audit", []), verifications: LS.get("gc_verifications", {}),
    blocklist: LS.get("gc_blocklist", []), media: LS.get("gc_review_media", {})
  };
  function save(...names) { names.forEach(n => { if (!LS.set("gc_" + ({ media: "review_media" }[n] || n), DB[n]) && n === "media") { DB.media = {}; LS.set("gc_review_media", {}); } }); }
  const rid = p => p + "_" + Math.random().toString(16).slice(2, 12);
  const nowIso = () => new Date().toISOString();

  // ---------------- Gemini (called straight from the browser)
  class Blocked extends Error {}
  async function gemini(parts, system = "", { json = false, tools = null, relaxed = false, temperature = 0.2, raw = false } = {}) {
    if (!KEY) throw new Error("Add your Gemini key in config.js first.");
    const body = { contents: [{ role: "user", parts }], generationConfig: { temperature } };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    if (json && !tools) body.generationConfig.responseMimeType = "application/json";
    if (tools) body.tools = tools;
    if (relaxed) body.safetySettings = ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"].map(c => ({ category: c, threshold: "BLOCK_ONLY_HIGH" }));
    let data = null, lastErr = null;
    outer: for (const model of MODELS) {
      for (const key of KEYS.filter(k => !badKeys.has(k)).concat(KEYS.filter(k => badKeys.has(k)))) {
        for (let attempt = 0; attempt < 2; attempt++) {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
          let r;
          try {
            const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), tools ? 25000 : 9000);
            r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: ctl.signal });
            clearTimeout(timer);
            if (r.status === 401) r = await fetch(url + "?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
          } catch (e) { lastErr = new Error(e.name === "AbortError" ? "Gemini took too long to answer." : "Can't reach Google. Check the internet connection."); if (e.name === "AbortError") continue outer; break outer; }
          const d = await r.json().catch(() => ({}));
          if (r.ok) { data = d; lastUsed = model; break outer; }
          lastErr = new Error((d.error && d.error.message) || `Gemini error ${r.status}`);
          if (r.status === 503 || r.status === 500) continue outer; // busy: go straight to the next model
          if (r.status === 429) break;          // this key is out of quota: try the next key
          if (r.status === 404 || /no longer available|not found|not supported/i.test(lastErr.message)) continue outer; // model gone: next model
          if (/api key|api_key|permission|unauthenticated|credentials/i.test(lastErr.message) || r.status === 401 || r.status === 403) { badKeys.add(key); break; } // bad key: try the next key
          if (r.status === 400 && !/model/i.test(lastErr.message)) break outer; // a real request error: stop
          break;
        }
      }
    }
    if (!data) {
      if (lastErr && /api key not valid|api_key_invalid/i.test(lastErr.message)) throw new Error("Your Gemini key isn't valid. Make a new one at aistudio.google.com/apikey and paste it in config.js.");
      throw lastErr || new Error("Gemini didn't answer. Try again in a minute.");
    }
    if (data.promptFeedback && data.promptFeedback.blockReason) throw new Blocked(data.promptFeedback.blockReason);
    const cand = (data.candidates || [{}])[0];
    if (["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"].includes(cand.finishReason)) throw new Blocked(cand.finishReason);
    const text = ((cand.content || {}).parts || []).map(p => p.text || "").join("");
    if (raw) return { text, data };
    return json ? parseJSON(text) : text;
  }
  function parseJSON(t) {
    t = t.trim(); const m = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (m) t = m[1];
    const i = [t.indexOf("{"), t.indexOf("[")].filter(x => x >= 0); return JSON.parse(i.length ? t.slice(Math.min(...i)) : t);
  }
  const imgPart = d => { const m = d.match(/^data:(image\/[\w.+-]+);base64,(.+)$/); return { inline_data: { mime_type: m[1], data: m[2] } }; };
  async function testKey() { await gemini([{ text: "Reply with the word OK." }]); return true; }

  // ---------------- on-device text check (always runs first, also the offline fallback)
  const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", "$": "s", "!": "i", "|": "l", "+": "t" };
  const TERMS = ["kys", "kill yourself", "kill urself", "stupid", "ugly", "fat pig", "loser", "idiot", "retard", "slut", "whore",
    "nobody likes you", "go die", "send pics", "send nudes", "dont tell your parents", "don't tell your parents", "meet me alone"];
  const PII = [
    [/\b\d{3}[\s.-]?\d{3}[\s.-]?\d{4}\b/, "a phone number"],
    [/[\w.+-]+@[\w-]+\.\w+/, "an email address"],
    [/\b\d{1,5}\s+\w+\s+(st|street|ave|avenue|rd|road|dr|drive|cres|way|lane)\b/i, "a home address"],
    [/\b(snap|snapchat|insta|instagram|ig|discord|tiktok)\s*(is|:|-)?\s*@?\w{3,}/i, "a private social handle"]
  ];
  function normalize(t) {
    t = t.toLowerCase().replace(/[013457@$!|+]/g, c => LEET[c] || c).replace(/[^a-z0-9*' .\-_]/g, " ");
    t = t.replace(/\b(?:[a-z][\s._*-]+){2,}[a-z]\b/g, m => m.replace(/[\s._*-]/g, ""));
    return t.replace(/([a-z])\1{2,}/g, "$1$1").replace(/[^a-z*' ]/g, " ");
  }
  // Swear words and insults, written as patterns so stretched or censored spellings still match
  // (f*ck, fuuuck, fck, sh1t, b!tch, a$$, "f u c k"). Matched on the normalized text.
  const BAD = [
    /\bf+[u*v]*c*k+(ing?|in|er|ed|s)?\b/, /\bf+[*u]+k+\b/, /\bfk+\b/, /\bwtf\b/, /\bstfu\b/, /motherf/,
    /\bsh+[i*]+t+(ty|s|head)?\b/, /\bbull ?shit\b/, /\bb+[i*]+t+c+h+(es|y)?\b/, /\bbtch\b/, /\ba+s+s+(hole|hat|wipe)?\b/, /\barse\b/,
    /\bdamn\b/, /\bcrap\b/, /\bd[i*]+c?k+(head)?\b/, /\bc[o*]+c?k+\b/, /\bpr[i*]ck\b/, /\bc[u*]+nt\b/, /\btw[a*]t\b/, /\bbastard\b/,
    /\bpuss(y|ies)\b/, /\bp[o*]rn\b/, /\bnudes?\b/, /\bsex+y?\b/, /\bhoe?s?\b/, /\bslut+y?\b/, /\bwh[o*]re\b/, /\bthot\b/,
    /\bretard(ed)?\b/, /\bidiot\b/, /\bmoron\b/, /\bstupid\b/, /\bdumb(ass)?\b/, /\bloser\b/, /\bugly\b/, /\bfat (pig|cow|loser)\b/,
    /\bkys\b/, /\bkill (yo)?u?r ?self\b/, /\bgo die\b/, /\bhate (you|u)\b/, /\bnobody likes (you|u)\b/,
    /\bsend (pics|nudes|a pic)\b/, /\bdon'?t tell (your|ur) (parents|mom|dad)\b/, /\bmeet me alone\b/, /\bhow old are (you|u) really\b/
  ];
  function localText(text) {
    const n = normalize(text);
    const bad = BAD.find(re => re.test(n) || re.test(text.toLowerCase()));
    const hit = bad ? (n.match(bad) || text.toLowerCase().match(bad) || ["that word"])[0] : TERMS.find(t => new RegExp("\\b" + t.replace(/[.*+?^${}()|[\]\\']/g, "\\$&") + "\\b").test(n) || text.toLowerCase().includes(t));
    const pii = PII.find(([re]) => re.test(text));
    if (pii) return { result: "block", detail: "personal info: " + pii[1], reason: `It looks like you're sharing ${pii[1]}. Keep that private.`, kinder: text.replace(pii[0], "[hidden]") };
    if (hit) return { result: "block", detail: "word list: " + hit, reason: "Some words here could hurt someone. Try saying it a kinder way.", kinder: "" };
    return { result: "pass", detail: "on-device word list and personal-info check passed" };
  }


  // ---------------- moderation: 4 steps
  const TEXT_SYS = `You are the text moderation step for GirlsConnect, a social platform for girls aged 13-18.
Check the text (and its de-obfuscated version) for: hate speech or slurs, harassment or bullying, sexual content,
grooming or predatory behaviour, self-harm or suicide, violence or threats, and personal info a teen should not post publicly
(phone, home address, school name, private social handles). Catch sneaky misspellings, spacing and emoji code words.
Normal teen slang and excitement is fine.
Return JSON: {"categories": {"hate": 0-3, "harassment": 0-3, "sexual": 0-3, "grooming": 0-3, "self_harm": 0-3, "violence": 0-3, "personal_info": 0-3},
"explanation": "one friendly sentence to the teen", "kinder_rewrite": "a kinder, safer version, or the same text if fine"}
Scores: 0 none, 1 mild, 2 likely, 3 severe.`;
  const IMG_SYS = `You are the image moderation step for a platform for girls aged 13-18. Look at every image or video frame.
Return JSON: {"categories": {"nudity": 0-3, "graphic_violence": 0-3, "weapons": 0-3, "drugs": 0-3, "self_harm": 0-3, "hate_symbols": 0-3, "personal_info": 0-3},
"explanation": "short reason"}. personal_info means a readable home address, licence plate, school name or ID document. Scores: 0 none, 1 mild, 2 likely, 3 severe.`;
  const COMBO_SYS = `You are the multimodal moderation step for a platform for girls aged 13-18. Judge the image(s) and caption TOGETHER.
A harmless picture can be harmful with a caption (a photo of a girl with a mocking caption, or a photo of a place with "come find me").
Return JSON: {"combined_harm": 0-3, "explanation": "short reason"}`;
  const fmtCats = c => Object.entries(c || {}).filter(([, v]) => v).map(([k, v]) => `${k.replace(/_/g, " ")} ${v}`).join(", ") || "clean";

  async function moderate({ text = "", images = [], frames = [], dhashes = [], author = "", where = "post", test = false }) {
    const media = images.concat(frames), steps = [];
    let decision = "allow", reason = "", kinder = text;
    const bump = d => { const o = ["allow", "review", "block"]; if (o.indexOf(d) > o.indexOf(decision)) decision = d; };

    // 1. hash check
    const shas = await Promise.all(media.map(sha256));
    const hit = DB.blocklist.find(b => shas.includes(b.sha256) || dhashes.some(d => b.dhash && hamming(b.dhash, d) <= 6));
    steps.push({ step: "1 Hash check", result: hit ? "block" : "pass", detail: hit ? "matched banned media: " + hit.label : `${media.length} file(s) checked against ${DB.blocklist.length} banned fingerprints` });
    if (hit) return finish("block", steps, "This file matches media that was already banned.", "");

    // 2. text: word list first. A swear word blocks INSTANTLY, without waiting for Gemini.
    if (text) {
      const local = localText(text);
      if (local.result === "block") {
        steps.push({ step: "2 Text & context", result: "block", detail: local.detail + " (blocked instantly by the word filter)" });
        steps.push({ step: "3 Image & frame scan", result: "pass", detail: "skipped, already blocked" });
        steps.push({ step: "4 Image + caption together", result: "pass", detail: "skipped, already blocked" });
        return finish("block", steps, local.reason, local.kinder || "");
      }
      let cats = {}, gem = "";
      if (ai()) {
        try { const r = await gemini([{ text: `TEXT: ${text}\nDE-OBFUSCATED: ${normalize(text)}` }], TEXT_SYS, { json: true, relaxed: true }); cats = r.categories || {}; kinder = r.kinder_rewrite || text; reason = r.explanation || ""; gem = " (Gemini)"; }
        catch (e) { if (e instanceof Blocked) { cats = { flagged_by_gemini: 3 }; reason = "This text was flagged as harmful."; } else gem = " (Gemini unavailable: " + e.message + ")"; }
      } else gem = " (no Gemini key, word list only)";
      let top = Math.max(0, ...Object.values(cats));
      if (local.result === "block") { top = Math.max(top, 2); reason = local.reason; if (local.kinder) kinder = local.kinder; }
      const res = top >= 2 ? "block" : ["grooming", "self_harm", "hate"].some(k => (cats[k] || 0) >= 1) ? "review" : "pass";
      steps.push({ step: "2 Text & context", result: res, detail: (local.result === "block" ? local.detail + "; " : "") + fmtCats(cats) + gem });
      bump(res);
    } else steps.push({ step: "2 Text & context", result: "pass", detail: "no text" });

    // 3 + 4. images, then images with the caption
    if (media.length && ai()) {
      const [r3, r4] = await Promise.all([
        gemini(media.map(imgPart).concat([{ text: "Moderate these images." }]), IMG_SYS, { json: true, relaxed: true }).catch(e => e instanceof Blocked ? { categories: { flagged_by_gemini: 3 } } : { error: e.message }),
        text ? gemini(media.map(imgPart).concat([{ text: "CAPTION: " + text }]), COMBO_SYS, { json: true, relaxed: true }).catch(e => e instanceof Blocked ? { combined_harm: 3 } : { error: e.message }) : null
      ]);
      if (r3.error) { steps.push({ step: "3 Image & frame scan", result: "review", detail: "Gemini unavailable, a moderator will check: " + r3.error }); bump("review"); }
      else {
        const c = r3.categories || {}, top = Math.max(0, ...Object.values(c));
        const res = top >= 2 ? "block" : ["nudity", "self_harm", "weapons"].some(k => (c[k] || 0) >= 1) ? "review" : "pass";
        steps.push({ step: "3 Image & frame scan", result: res, detail: fmtCats(c) + ` (${media.length} image/frame)` }); bump(res);
        if (res !== "pass") reason = reason || r3.explanation || "";
      }
      if (r4 && !r4.error) { const h = r4.combined_harm || 0, res = h >= 2 ? "block" : h === 1 ? "review" : "pass"; steps.push({ step: "4 Image + caption together", result: res, detail: r4.explanation || "" }); bump(res); if (res !== "pass") reason = reason || r4.explanation; }
      else steps.push({ step: "4 Image + caption together", result: "pass", detail: r4 ? "Gemini unavailable" : "no caption" });
    } else if (media.length) {
      steps.push({ step: "3 Image & frame scan", result: "review", detail: "no Gemini key, so a moderator checks it" });
      steps.push({ step: "4 Image + caption together", result: text ? "review" : "pass", detail: text ? "a moderator checks it" : "no caption" });
      bump("review"); reason = reason || "Your photo or video shows up after a moderator checks it.";
    } else {
      steps.push({ step: "3 Image & frame scan", result: "pass", detail: "no images" });
      steps.push({ step: "4 Image + caption together", result: "pass", detail: "no images" });
    }
    return finish(decision, steps, reason, kinder);

    async function finish(dec, st, why, kind) {
      const out = { decision: dec, steps: st, reason: why || (dec === "allow" ? "Looks kind and safe." : ""), kinder: kind, offline: !ai() };
      if (dec !== "allow" && !test) {
        out.report = await report({ source: "auto", reason: "Flagged by the moderation pipeline", decision: dec, author, where, text: text.slice(0, 500),
          has_media: !!media.length, steps: st, hashes: shas.map((s, i) => ({ sha256: s, dhash: dhashes[i] })), preview: media[0] ? await resize(media[0], 420, .7) : null });
      }
      return out;
    }
  }

  async function report(r) {
    const rec = { id: rid("rep"), created: nowIso(), status: "open", ...r };
    DB.reports.unshift(rec); DB.reports = DB.reports.slice(0, 150);
    if (!LS.set("gc_reports", DB.reports)) { DB.reports.forEach(x => delete x.preview); LS.set("gc_reports", DB.reports); }
    return rec.id;
  }

  // Free backup translator (MyMemory, no key needed) so Translate never dead-ends.
  const LANG = {english:"en",french:"fr",spanish:"es",urdu:"ur",gujarati:"gu",hindi:"hi",punjabi:"pa",arabic:"ar",chinese:"zh-CN",mandarin:"zh-CN",tagalog:"tl",portuguese:"pt",korean:"ko",japanese:"ja",tamil:"ta",bengali:"bn",vietnamese:"vi",farsi:"fa",persian:"fa",somali:"so",ukrainian:"uk",russian:"ru",polish:"pl",italian:"it",german:"de",turkish:"tr"};
  async function freeTranslate(text, lang) {
    const code = LANG[String(lang).toLowerCase().split(" ")[0]] || "fr";
    const parts = [], src = text.slice(0, 2000);
    for (let i = 0; i < src.length; i += 450) parts.push(src.slice(i, i + 450));
    const out = [];
    for (const p of parts) {
      const r = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(p) + "&langpair=en|" + code);
      const j = await r.json();
      if (!j.responseData || j.responseStatus != 200) throw new Error("Translation is busy right now. Try again in a minute.");
      out.push(j.responseData.translatedText);
    }
    return out.join(" ");
  }
  async function translate(text, lang) {
    if (ai()) {
      try { return await gemini([{ text: text.slice(0, 4000) }], `Translate this teen social post into ${lang}. Keep emojis and tone. Return only the translation.`); }
      catch (e) { console.warn("Gemini translate failed, using backup:", e.message); }
    }
    return freeTranslate(text, lang);
  }

  // ---------------- real opportunities: Gemini + Google Search
  // A listing is only shown if its website is one of the pages Google Search actually returned.
  const OPP_SYS = `Find REAL, currently listed volunteer opportunities and youth programs that teenagers (ages 13-18) can join, using Google Search.
Only include listings from real organizations (city, library, charity, school board, league, hospital, food bank). Prefer pages made for youth or teen volunteers.
Never invent organizations, dates or links. If a date is not on the page, write "See website".
Return ONLY a JSON array (no other text), up to 8 items:
[{"title":"", "organization":"", "type":"Volunteer|Sports|STEM|Arts|Gaming", "when":"", "where":"", "ages":"", "url":"exact page URL", "why":"one short line on why it suits a teen girl", "counts_for_hours": true|false}]`;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  async function opportunities(city, interests) {
    const cacheKey = "gc_opps_" + city.toLowerCase().trim();
    try { const fresh = await searchOpps(city, interests); if (fresh.items.length) LS.set(cacheKey, fresh); return fresh; }
    catch (e) {
      const cached = LS.get(cacheKey, null);
      if (cached && cached.items && cached.items.length) return { ...cached, fromCache: true, cacheNote: e.message };
      throw e;
    }
  }
  async function searchOpps(city, interests) {
    if (!ai()) throw new Error("Add your Gemini key in config.js to search for opportunities.");
    const { text, data } = await gemini([{ text: `Location: ${city}. The teen is interested in: ${(interests || []).join(", ") || "volunteering"}. Find opportunities.` }], OPP_SYS, { tools: [{ google_search: {} }], temperature: 0.1, raw: true });
    let items = []; try { items = parseJSON(text); if (!Array.isArray(items)) items = []; } catch (e) {}
    const meta = ((data.candidates || [{}])[0] || {}).groundingMetadata || {};
    const sources = (meta.groundingChunks || []).map(c => c.web).filter(Boolean); // [{uri, title(domain)}]
    const domains = sources.map(s => (s.title || "").replace(/^www\./, "").toLowerCase());
    const checked = new Date().toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const verified = items.filter(x => x && x.title).map(x => {
      const h = host(x.url).toLowerCase();
      const i = domains.findIndex(d => d && h && (h === d || h.endsWith("." + d) || d.endsWith("." + h)));
      if (i < 0) return null;                       // not backed by a real search result: dropped
      return { ...x, url: x.url, source: domains[i], verified: true, checked };
    }).filter(Boolean);
    return { items: verified, found: items.length, dropped: items.length - verified.length, sources: sources.length, queries: meta.webSearchQueries || [], city, model: lastUsed, searchedAt: new Date().toISOString() };
  }

  // ---------------- parent ID check (driver's licence, passport, national ID)
  const OCR_SYS = `You are the document-reading step of an identity check for a youth safety platform.
Read the identity document image(s) exactly. Never guess: use null for anything you cannot read.
Return JSON:
{"document_type": "drivers_licence"|"passport"|"national_id"|"other"|"not_an_id", "issuing_country": "ISO 3166 alpha-3 or null", "issuing_region": "province/state or null",
 "front": {"full_name": "", "dob": "YYYY-MM-DD", "expiry": "YYYY-MM-DD", "id_number": "", "address": ""},
 "mrz_lines": ["exact MRZ lines with < characters, or an empty list"], "has_pdf417_barcode": true|false,
 "quality": {"all_corners_visible": bool, "glare_over_text": bool, "blurry": bool, "too_dark": bool},
 "spoof": {"photo_of_screen": bool, "printed_copy": bool, "explanation": ""},
 "tamper": {"text_looks_edited": bool, "portrait_looks_replaced": bool, "font_or_spacing_inconsistent": bool, "explanation": ""},
 "template": {"matches_known_issuer_layout": true|false|null, "explanation": ""},
 "security_features_seen": ["hologram", "ghost image", "microprint", "watermark", "..."], "overall_risk": "low"|"medium"|"high"}`;
  const AAMVA = { DAQ: "id_number", DCS: "last_name", DAC: "first_name", DCT: "first_name", DAD: "middle_name", DBB: "dob", DBA: "expiry", DCG: "country", DAJ: "region" };
  const tokens = s => (s || "").toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(t => t.length > 1);
  const namesMatch = (a, b) => { const ta = tokens(a), tb = new Set(tokens(b)); return ta.length >= 2 && tb.has(ta[0]) && tb.has(ta[ta.length - 1]); };
  function pdate(s) {
    if (!s) return null; s = String(s).trim();
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/); if (m) return new Date(+m[1], m[2] - 1, +m[3]);
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); if (m) return new Date(+m[3], m[2] - 1, +m[1]);
    const d = new Date(s); return isNaN(d) ? null : d;
  }
  const iso = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : null;
  const ageOn = d => { const n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };
  function aamvaDate(v, country) {
    v = (v || "").replace(/\D/g, ""); if (v.length !== 8) return null;
    const ymd = () => new Date(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8)), mdy = () => new Date(+v.slice(4, 8), +v.slice(0, 2) - 1, +v.slice(2, 4));
    const ok = d => d && d.getFullYear() > 1900 && d.getFullYear() < 2100 && !isNaN(d);
    const first = country === "CAN" || (country !== "USA" && /^(19|20)/.test(v)) ? ymd() : mdy();
    return ok(first) ? first : ok(ymd()) ? ymd() : mdy();
  }
  function parseAAMVA(t) {
    if (!t || !/ANSI|AAMVA|DAQ/.test(t)) return null;
    const out = {};
    t.split(/[\r\n\x1e]+/).forEach(line => { for (let i = 0; i < line.length - 2; i++) { const c = line.slice(i, i + 3); if (AAMVA[c]) { out[AAMVA[c]] = out[AAMVA[c]] || line.slice(i + 3).trim(); break; } } });
    if (out.first_name) out.first_name = out.first_name.split(",")[0];
    const ctry = (out.country || "").toUpperCase();
    ["dob", "expiry"].forEach(k => { if (out[k]) out[k] = iso(aamvaDate(out[k], ctry)); });
    out.full_name = [out.first_name, out.middle_name, out.last_name].filter(Boolean).join(" ");
    return out.id_number || out.full_name ? out : null;
  }
  const mrzCheck = s => String([...s].reduce((a, c, i) => a + (/\d/.test(c) ? +c : /[A-Z]/.test(c) ? c.charCodeAt(0) - 55 : 0) * [7, 3, 1][i % 3], 0) % 10);
  function mrzDate(s, future) { const y = +s.slice(0, 2), m = +s.slice(2, 4), d = +s.slice(4, 6), cur = new Date().getFullYear() % 100; if (isNaN(y + m + d)) return null; return new Date((future || y <= cur ? 2000 : 1900) + y, m - 1, d); }
  function parseMRZ(lines) {
    lines = (lines || []).map(l => (l || "").replace(/\s/g, "").toUpperCase().replace(/«/g, "<")).filter(Boolean);
    let f, checks, comp, dob, exp;
    if (lines.length === 2 && lines.every(l => l.length >= 44)) {
      const [a, b] = lines.map(l => l.slice(0, 44)), n = a.slice(5).split("<<");
      f = { last_name: n[0].replace(/</g, " ").trim(), first_name: (n[1] || "").replace(/</g, " ").trim(), id_number: b.slice(0, 9).replace(/</g, "") };
      checks = { "document number": [b.slice(0, 9), b[9]], "birth date": [b.slice(13, 19), b[19]], "expiry date": [b.slice(21, 27), b[27]], "personal number": [b.slice(28, 42), b[42]] };
      comp = [b.slice(0, 10) + b.slice(13, 20) + b.slice(21, 43), b[43]]; dob = mrzDate(b.slice(13, 19)); exp = mrzDate(b.slice(21, 27), true);
    } else if (lines.length === 3 && lines.every(l => l.length >= 30)) {
      const [a, b, c] = lines.map(l => l.slice(0, 30)), n = c.split("<<");
      f = { last_name: n[0].replace(/</g, " ").trim(), first_name: (n[1] || "").replace(/</g, " ").trim(), id_number: a.slice(5, 14).replace(/</g, "") };
      checks = { "document number": [a.slice(5, 14), a[14]], "birth date": [b.slice(0, 6), b[6]], "expiry date": [b.slice(8, 14), b[14]] };
      comp = [a.slice(5, 30) + b.slice(0, 7) + b.slice(8, 15) + b.slice(18, 29), b[29]]; dob = mrzDate(b.slice(0, 6)); exp = mrzDate(b.slice(8, 14), true);
    } else return null;
    const bad = Object.entries(checks).filter(([, [d, c]]) => d.replace(/</g, "") && mrzCheck(d) !== c).map(([k]) => k);
    if (mrzCheck(comp[0]) !== comp[1]) bad.push("composite");
    return { ...f, dob: iso(dob), expiry: iso(exp), full_name: `${f.first_name} ${f.last_name}`.trim(), checksum_errors: bad };
  }
  const mask = s => { s = (s || "").replace(/[^A-Za-z0-9]/g, ""); return s ? "ending " + s.slice(-4) : ""; };

  async function startVerification(p) {
    const checks = [], hard = [], review = [], C = (s, n, r, d = "") => checks.push({ section: s, name: n, result: r, detail: d });
    const q = p.clientQuality || {};
    ["front", "back"].forEach(side => { if (q[side]) { C("1 Capture & quality", `Image quality (${side})`, q[side].ok ? "pass" : "fail", (q[side].problems || []).join(", ") || `sharpness ${q[side].sharpness}, light ${q[side].brightness}`); if (!q[side].ok) hard.push(side + " photo quality too low"); } });
    let o, aiNote = "";
    try { o = ai() ? await gemini([imgPart(p.front)].concat(p.back ? [imgPart(p.back)] : []).concat([{ text: "Image 1 is the FRONT" + (p.back ? ", image 2 is the BACK" : "") + " of the document." }]), OCR_SYS, { json: true }) : null; }
    catch (e) { aiNote = e.message; o = null; }
    if (!o) { // no AI available: trust only what we can read ourselves (barcode), and let a human finish
      o = { document_type: p.docType || "drivers_licence", front: {}, quality: { all_corners_visible: null }, spoof: {}, tamper: {}, template: {}, security_features_seen: [], mrz_lines: [] };
      review.push("Gemini couldn't read the ID" + (aiNote ? " (" + aiNote.slice(0, 80) + ")" : "") + ", so a moderator checks it");
    }
    const dt = o.document_type, supported = ["drivers_licence", "passport", "national_id"].includes(dt);
    C("1 Capture & quality", "Supported document type", supported ? "pass" : "fail", [dt, o.issuing_region, o.issuing_country].filter(Boolean).join(" "));
    if (!supported) hard.push("not a supported government ID");
    const corners = (o.quality || {}).all_corners_visible;
    C("1 Capture & quality", "All four corners visible", corners ? "pass" : corners === null ? "n/a" : "fail"); if (corners === false) hard.push("ID is cut off in the photo");
    const sp = o.spoof || {}, spoof = sp.photo_of_screen || sp.printed_copy;
    C("1 Capture & quality", "Screen and paper-copy detection", spoof ? "review" : "pass", sp.explanation || ""); if (spoof) review.push("possible photo of a screen or a paper copy");
    const fr = o.front || {};
    C("2 Data extraction", "OCR of printed fields", fr.full_name && fr.dob ? "pass" : "review", `name ${fr.full_name ? "found" : "missing"}, birth date ${fr.dob ? "found" : "missing"}, expiry ${fr.expiry ? "found" : "missing"}, ID number ${mask(fr.id_number) || "missing"}`);
    let mach = null;
    if (dt === "drivers_licence") {
      mach = parseAAMVA(p.barcodeText);
      C("2 Data extraction", "PDF417 barcode decoded", mach ? "pass" : "review", mach ? "AAMVA data read" : "no readable barcode on the back photo"); if (!mach) review.push("barcode not readable");
    } else if (supported) {
      mach = parseMRZ(o.mrz_lines);
      if (mach) { const bad = mach.checksum_errors; C("2 Data extraction", "MRZ read and check digits", bad.length ? "review" : "pass", bad.length ? "check digit errors: " + bad.join(", ") : "all check digits valid"); if (bad.length) review.push("MRZ check digits did not validate"); }
      else { C("2 Data extraction", "MRZ read and check digits", "review", "MRZ not found or unreadable"); review.push("MRZ unreadable"); }
    }
    const cmp = (label, a, b, eq) => { if (!a || !b) return C("2 Data extraction", "Cross-match: " + label, "n/a", "not available on both"); const ok = eq(a, b); C("2 Data extraction", "Cross-match: " + label, ok ? "pass" : "fail", ok ? "front matches barcode/MRZ" : "front and barcode/MRZ disagree"); if (!ok) hard.push(label + " on the front does not match the barcode/MRZ"); };
    if (mach) {
      cmp("name", fr.full_name, mach.full_name, namesMatch);
      cmp("birth date", iso(pdate(fr.dob)), mach.dob, (a, b) => a === b);
      cmp("expiry date", iso(pdate(fr.expiry)), mach.expiry, (a, b) => a === b);
      cmp("ID number", fr.id_number, mach.id_number, (a, b) => a.toUpperCase().replace(/[^A-Z0-9]/g, "") === b.toUpperCase().replace(/[^A-Z0-9]/g, ""));
    }
    const best = mach || {}, dob = pdate(best.dob) || pdate(fr.dob), exp = pdate(best.expiry) || pdate(fr.expiry), nameOnId = best.full_name || fr.full_name || "";
    if (dob) { const adult = ageOn(dob) >= 18; C("2 Data extraction", "Adult (18+)", adult ? "pass" : "fail"); if (!adult) hard.push("ID holder is under 18"); } else { C("2 Data extraction", "Adult (18+)", "review", "birth date unreadable"); review.push("birth date unreadable"); }
    if (exp) { const ok = exp >= new Date(); C("2 Data extraction", "Not expired", ok ? "pass" : "fail", "expires " + iso(exp)); if (!ok) hard.push("ID is expired"); } else { C("2 Data extraction", "Not expired", "review", "expiry unreadable"); review.push("expiry unreadable"); }
    const nm = nameOnId ? namesMatch(p.parentName, nameOnId) : false;
    C("2 Data extraction", "Name matches the parent named by the student", nm ? "pass" : "review", nm ? "" : "the ID shows a different or unreadable name"); if (!nm) review.push("name on the ID differs from the parent name the student entered");
    const tp = o.tamper || {}, tampered = tp.text_looks_edited || tp.portrait_looks_replaced || tp.font_or_spacing_inconsistent;
    C("3 Fraud & tampering", "Manipulation detection", tampered ? "review" : "pass", tp.explanation || "");
    const tm = (o.template || {}).matches_known_issuer_layout;
    C("3 Fraud & tampering", "Template and layout", tm ? "pass" : tm === false ? "review" : "n/a", (o.template || {}).explanation || "");
    const sec = o.security_features_seen || [];
    C("3 Fraud & tampering", "Security features", sec.length ? "pass" : "review", sec.join(", ") || "none visible in the photo");
    if (tampered || tm === false) review.push("possible tampering or layout mismatch");
    if (o.overall_risk === "high") review.push("document rated high risk");
    const scored = checks.filter(c => ["pass", "fail", "review"].includes(c.result));
    const confidence = Math.round(100 * scored.reduce((a, c) => a + (c.result === "pass" ? 1 : c.result === "review" ? .4 : 0), 0) / Math.max(1, scored.length));
    const status = hard.length ? "rejected" : review.length ? "manual_review" : "approved";
    const id = rid("ver"), rec = { id, kind: "parent_id", engine: "Gemini + browser checks", status, created: nowIso(), student: p.studentFirst, parent_first: (p.parentName || "").split(" ")[0],
      document: [dt, o.issuing_region, o.issuing_country].filter(Boolean).join(" "), id_last4: mask(best.id_number || fr.id_number), confidence, reasons: hard.length ? hard : [...new Set(review)], checks, decided_by: "system" };
    DB.verifications[id] = rec; DB.audit.unshift({ ...rec }); save("verifications", "audit");
    if (status === "manual_review") { DB.media[id] = { id_front: await resize(p.front, 900, .8), expires: Date.now() + 864e5 }; save("media"); }
    return rec;
  }
  async function verificationStatus(id) { return DB.verifications[id] || null; }

  // ---------------- moderator
  let modOn = false;
  const MOD_PW = (window.GC_CONFIG && window.GC_CONFIG.moderatorPassword) || "bloom123";
  async function modLogin(pw) { if (pw !== MOD_PW) throw new Error("Wrong moderator password."); modOn = true; return true; }
  function purge() { Object.keys(DB.media).forEach(k => { if (DB.media[k].expires < Date.now()) delete DB.media[k]; }); }
  async function modData() {
    purge();
    return { reports: DB.reports, reviews: Object.values(DB.verifications).filter(v => v.status === "manual_review"), audit: DB.audit.slice(0, 100), blocklist: DB.blocklist.length };
  }
  async function modMedia(id) { const m = DB.media[id] || {}; const r = DB.reports.find(x => x.id === id); return { id_front: m.id_front, preview: r && r.preview }; }
  async function modAction(a) {
    if (!modOn) throw new Error("Sign in as a moderator first.");
    if (a.kind === "review") {
      const v = DB.verifications[a.id]; if (!v) return {};
      v.status = a.action === "approve" ? "approved" : "rejected"; v.decided_by = "moderator";
      v.reasons = [a.action === "approve" ? "moderator approved after reviewing the ID" : "moderator rejected after reviewing the ID"].concat(a.note ? ["note: " + a.note] : []);
      delete DB.media[a.id];
      DB.audit.unshift({ id: a.id, kind: "parent_id", engine: v.engine, status: v.status, created: nowIso(), student: v.student, parent_first: v.parent_first, reasons: v.reasons, checks: [], decided_by: "moderator" });
      save("verifications", "audit", "media"); return v;
    }
    if (a.kind === "report") { const r = DB.reports.find(x => x.id === a.id); if (r) { r.status = { remove: "removed", dismiss: "dismissed", warn: "warned", ban: "banned" }[a.action] || a.action; r.handled = nowIso(); delete r.preview; } save("reports"); return r; }
    if (a.kind === "blocklist") { DB.blocklist.push({ sha256: a.sha256, dhash: a.dhash, label: a.label, added: nowIso() }); save("blocklist"); return { ok: true }; }
    return {};
  }
  const reportStatus = id => (DB.reports.find(r => r.id === id) || {}).status;
  const studentCard = async () => { throw new Error("not used"); };

  // ---------------- media tools
  function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
  function fileToDataURL(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); }
  async function resize(src, max = 1600, q = .88) {
    const img = typeof src === "string" ? await loadImage(src) : src;
    const w = img.naturalWidth || img.videoWidth || img.width, h = img.naturalHeight || img.videoHeight || img.height;
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", q);
  }
  function gray(img, W) {
    const w = img.naturalWidth || img.videoWidth || img.width, h = img.naturalHeight || img.videoHeight || img.height;
    const H = Math.max(1, Math.round(W * h / w)), c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2];
    return { g, W, H };
  }
  // Real-time image quality: sharpness (variance of the Laplacian), glare (blown-out pixels), lighting, resolution.
  function quality(img, kind = "id") {
    const w = img.naturalWidth || img.videoWidth || img.width, h = img.naturalHeight || img.videoHeight || img.height;
    const { g, W, H } = gray(img, 480);
    let sum = 0, blown = 0, lap = [], lsum = 0;
    for (let i = 0; i < g.length; i++) { sum += g[i]; if (g[i] >= 253) blown++; } // clipped highlights = glare, not just a white card
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W]; lap.push(v); lsum += v; }
    const mean = lsum / lap.length, sharp = lap.reduce((a, v) => a + (v - mean) ** 2, 0) / lap.length;
    const bright = sum / g.length, glare = blown / g.length;
    const problems = [];
    if (Math.min(w, h) < (kind === "id" ? 600 : 300)) problems.push("too small, move closer or use a better camera");
    if (sharp < (kind === "id" ? 90 : 40)) problems.push("blurry, hold still and tap to focus");
    if (bright < 60) problems.push("too dark, find more light");
    if (glare > .05) problems.push("glare on the card, tilt it away from the light");
    return { ok: problems.length === 0, problems, sharpness: Math.round(sharp), brightness: Math.round(bright), glare: +(glare * 100).toFixed(1) };
  }
  // Perceptual fingerprint (dHash, 64 bits) so near-copies of banned images still match.
  function dhash(img) {
    const c = document.createElement("canvas"); c.width = 9; c.height = 8; const x = c.getContext("2d"); x.drawImage(img, 0, 0, 9, 8);
    const d = x.getImageData(0, 0, 9, 8).data; let bits = "";
    for (let y = 0; y < 8; y++) for (let i = 0; i < 8; i++) { const a = y * 9 + i; const l = p => d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2]; bits += l(a) > l(a + 1) ? "1" : "0"; }
    return BigInt("0b" + bits).toString(16).padStart(16, "0");
  }
  function hamming(a, b) { try { let x = BigInt("0x" + a) ^ BigInt("0x" + b), n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; } catch (e) { return 99; } }
  async function sha256(dataUrl) {
    try { const bin = atob(dataUrl.split(",")[1]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const h = await crypto.subtle.digest("SHA-256", u); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join(""); } catch (e) { return ""; }
  }
  // Pull 3 frames from a video so step 3 can scan them.
  async function videoFrames(file, n = 3) {
    const url = URL.createObjectURL(file), v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.src = url;
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = rej; });
    const out = [];
    for (let i = 1; i <= n; i++) {
      v.currentTime = Math.min(v.duration - .05, v.duration * i / (n + 1));
      await new Promise(r => v.onseeked = r);
      out.push(await resize(v, 640, .8));
    }
    URL.revokeObjectURL(url); return out;
  }
  // PDF417 barcode on the back of a driver's licence (ZXing, runs in the browser).
  async function readPDF417(dataUrl) {
    if (!window.ZXing) return null;
    const img = await loadImage(dataUrl);
    const hints = new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.PDF_417]], [ZXing.DecodeHintType.TRY_HARDER, true]]);
    const reader = new ZXing.BrowserMultiFormatReader(hints);
    for (const max of [2000, 1400, 2600]) {
      try { const scaled = await loadImage(await resize(img, max, .95)); const r = await reader.decodeFromImageElement(scaled); if (r && r.getText()) return r.getText(); } catch (e) {}
    }
    return null;
  }
  function motionScore(a, b) { const A = gray(a, 64).g, B = gray(b, 64).g; let s = 0; for (let i = 0; i < A.length; i++) s += Math.abs(A[i] - B[i]); return Math.round(s / A.length); }

  return { deleteVerification: id => { delete DB.verifications[id]; delete DB.media[id]; save("verifications", "media"); }, ready, online, ai, status, setKey, hasKey, testKey, keyCount: () => KEYS.length, lastModel: () => lastUsed, moderate, report, translate, opportunities, studentCard, startVerification, verificationStatus,
    modLogin, modData, modMedia, modAction, reportStatus, localText, normalize,
    loadImage, fileToDataURL, resize, quality, dhash, sha256, videoFrames, readPDF417, motionScore };
})();
