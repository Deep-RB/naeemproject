/* Browser port of server/bot.py (rule engine only). Both read server/bot.json. */
import K0 from "../../../server/bot.json";
type R = any;
const K: R = K0;
const BENGALI = /[ঀ-৿]/;
const clean = (s: any) => String(s || "").toLowerCase().replace(/[০-৯]/g, d => String("০১২৩৪৫৬৭৮৯".indexOf(d))).split(/\s+/).filter(Boolean).join(" ");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, term: string) => BENGALI.test(term) ? text.includes(term) : new RegExp("(?<![a-z])" + esc(term) + "(?:s|es)?(?![a-z])").test(text);
export const redact = (s: string) => s.replace(/\S+@\S+/g, "[email]").replace(/\+?[\d০-৯][\d০-৯\s-]{6,}[\d০-৯]/g, "[number]").slice(0, 200);
const fill = (s: string, v: R) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
function classify(text: string) {
  const owners: R = {}; K.categories.forEach((c: R) => c.terms.forEach((x: string) => (owners[x] = owners[x] || new Set()).add(c.industry)));
  const scores: R = {}, cats: R = {};
  Object.entries(K.sectors).forEach(([s, terms]: R) => { const n = 3 * terms.filter((x: string) => has(text, x)).length; if (n) scores[s] = n; });
  K.categories.forEach((c: R) => { const n = c.terms.filter((x: string) => has(text, x)).reduce((a: number, x: string) => a + (owners[x].size === 1 ? 4 : 2), 0); if (n && n > (cats[c.industry]?.[0] || 0)) cats[c.industry] = [n, c.name]; });
  const best: R = {}; Object.entries(cats).forEach(([s, [n, name]]: R) => { scores[s] = (scores[s] || 0) + n; best[s] = name; });
  return { scores, best };
}
function filters(text: string, districts: string[]) {
  const out: R = {};
  districts.forEach(n => { if (has(text, n.toLowerCase()) || (K.places[n] && text.includes(K.places[n]))) out.location = n; });
  Object.entries(K.aliases).forEach(([a, n]) => { if (has(text, a)) out.location = n; });
  const m = /(?:under|below|within|less than|up to|max(?:imum)?|budget(?: is| of)?)\s*(?:৳|tk\.?|bdt|taka)?\s*(\d[\d,]*)\s*(k\b)?/.exec(text) || /(?:৳|tk\.?|bdt)\s*(\d[\d,]*)\s*(k\b)?/.exec(text) || /(\d[\d,]*)\s*(k)?\s*(?:taka|tk\b|bdt|টাকা)/.exec(text);
  if (m) { const v = Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1); if (v >= 100 && v <= 1e9) out.budget = v; }
  if (K.offsite.some((x: string) => has(text, x))) out.mode = "offsite"; else if (K.onsite.some((x: string) => has(text, x))) out.mode = "onsite";
  return out;
}
function safeContext(c: R, industries: string[], districts: string[]) {
  c = c && typeof c === "object" ? c : {}; const o: R = {};
  if (industries.includes(c.industry)) o.industry = c.industry;
  if (o.industry && K.categories.some((x: R) => x.industry === o.industry && x.name === c.category)) o.category = c.category;
  if (districts.includes(c.location)) o.location = c.location;
  if (Number.isInteger(c.budget) && c.budget >= 100 && c.budget <= 1e9) o.budget = c.budget;
  if (c.mode === "onsite" || c.mode === "offsite") o.mode = c.mode;
  return o;
}
const KEYS = "id name industry category provider district rent_type hourly daily monthly share_pct rating review_count available_today photos verification".split(" ");
const brief = (m: R) => Object.fromEntries(KEYS.map(k => [k, m[k] ?? null]));
const enc = (o: R) => Object.entries(o).map(([k, v]) => k + "=" + encodeURIComponent(v as string)).join("&");

export function respond(message: string, language: string, context: R, machines: R[], industries: string[], districts: string[]) {
  const text = clean(message), lang = BENGALI.test(message) || language === "bn" ? "bn" : "en", T = K.text[lang];
  const sectorName = (s: string) => lang === "bn" ? K.sectorBn[s] || s : s, catName = (c: string) => lang === "bn" ? K.categoryBn[c] || c : c;
  const ctx = safeContext(context, industries, districts), fresh = filters(text, districts);
  let { scores, best } = classify(text);
  const out = (reply: string, outcome: string, found: R[] = [], links: [string, string][] = [], options: [string, string][] = [], c: R = ctx) =>
    ({ reply, outcome, engine: "rules", lang, context: c, machines: found.map(brief), links: links.map(([label, href]) => ({ label, href })), options: options.map(([label, send]) => ({ label, send })) });
  const chips = (names: string[]) => names.map(s => [sectorName(s), sectorName(s)] as [string, string]);
  const intent = Object.entries(K.intents).find(([, terms]: R) => terms.some((x: string) => has(text, x)))?.[0];
  if (intent === "list") return out(T.list, "info", [], [[T.register, "/register?role=provider"]]);
  const exact = industries.find(s => text === clean(s) || text === clean(K.sectorBn[s] || s));
  if (exact) { scores = { [exact]: 99 }; best = {}; }
  let industry = "", category = "";
  if (Object.keys(scores).length) {
    const top = Math.max(...Object.values(scores) as number[]); let tied = industries.filter(s => scores[s] === top);
    if (tied.length > 1 && tied.includes(ctx.industry)) tied = [ctx.industry];
    if (tied.length > 1) { const { industry: _i, category: _c, ...rest } = ctx; return out(T.clarify_between, "clarify", [], [], chips(tied), { ...rest, ...fresh }); }
    industry = tied[0]; category = best[industry] || "";   // naming a sector again widens the search
  } else {
    const words = (text.match(/[a-z0-9-]{4,}/g) || []).filter(w => !["machine", "machines", "need", "rent", "want", "with", "for", "factory", "equipment"].includes(w));
    const named = machines.filter(m => words.some(w => has(`${m.name} ${m.brand || ""} ${m.model || ""}`.toLowerCase(), w)));
    if (named.length) return out(fill(T.found, { sector: sectorName(named[0].industry) }), "matched", named.slice(0, 4), [[T.view, "/explore?industry=" + encodeURIComponent(named[0].industry)]], [], { industry: named[0].industry });
    if (intent === "payment" || intent === "verify") return out(T[intent], "info", [], [[T.how, "/how"]]);
    if (Object.keys(fresh).length && ctx.industry) { industry = ctx.industry; category = ctx.category || ""; }
    else if (intent === "greet" || intent === "thanks") return out(T[intent], "info", [], [], intent === "greet" ? chips(industries.slice(0, -1)) : []);
    else { const generic = ["machine", "machinery", "equipment", "factory", "production", "মেশিন", "যন্ত্র", "কারখানা"].some(w => has(text, w)) || Object.keys(fresh).length > 0; return out(T[generic ? "clarify" : "unknown"], "clarify", [], [], chips(industries.slice(0, -1)), { ...ctx, ...fresh }); }
  }
  const keep: R = {}; ["location", "budget", "mode"].forEach(k => { if (k in ctx) keep[k] = ctx[k]; });
  Object.assign(keep, fresh, { industry }); if (category) keep.category = category;
  const pool = machines.filter(m => m.industry === industry), wanted = category ? pool.filter(m => m.category === category) : pool;
  const { location: place, budget, mode } = keep;
  const fits = (m: R) => (!place || place === m.district || place === m.division) && (!budget || (m.per_day != null && m.per_day <= budget * 100)) && (!mode || m.mode === mode || m.mode === "both");
  const order = (l: R[]) => [...l].sort((a, b) => Number(!a.available_today) - Number(!b.available_today) || (b.rating || 0) - (a.rating || 0) || a.id - b.id).slice(0, 4);
  const link: R = { industry }; if (category && wanted.length) link.category = category;
  const view = (extra: R, label: string): [string, string][] => [[T[label], "/explore?" + enc(extra)]];
  const values = { sector: sectorName(industry), category: catName(category) }, restart: [string, string][] = [[T.start, ""]];
  if (!pool.length) return out(fill(T.none_sector, values), "none", [], [[T.industries, "/industries"]], restart, keep);
  if (category && !wanted.length) return out(fill(T.none_category, values) + " " + fill(T.others, values), "none", order(pool), view({ industry }, "view"), restart, keep);
  const found = wanted.filter(fits);
  if (!found.length) {
    const said: string[] = [];
    if (place) said.push(fill(T.in, { place: lang === "bn" ? K.places[place] || place : place }));
    if (budget) said.push(fill(T.budget, { budget: budget.toLocaleString("en-US") }));
    if (mode) said.push(T[mode]);
    const loose: R = { industry }; if (keep.category) loose.category = keep.category;
    return out(fill(T.none_filter, { filters: said.join(T.and) }) + " " + fill(T.unfiltered, values), "none", order(wanted), view(link, "view"), restart, loose);
  }
  if (place) link.location = place; if (budget) link.max = String(budget); if (mode) link.mode = mode;
  const key = category ? "category" : T["found_" + industry] ? "found_" + industry : "found";
  return out(fill(T[key], values), "matched", order(found), view(link, Object.keys(link).length > 1 ? "view_filtered" : "view"), restart, keep);
}
