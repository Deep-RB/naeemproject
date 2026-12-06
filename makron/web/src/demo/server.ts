/* The prototype's simulated data layer. It answers the same calls a server would, but everything runs and is stored
   in this browser (localStorage). No backend, database, payment service or verification service is connected. */
import seed from "./seed.json";
import { extend, GROUPS, AVAILABILITY, IMAGES, imagePath, groupOf } from "./extra";
import { respond, redact } from "./bot";
type R = any;
const KEY = "makron-demo-v3", PASSWORD = "Demo@1234";
const DOC_TYPES = ["Company registration certificate", "Trade licence", "CAAB certificate", "Address proof", "Authorised person ID", "Other"];
const WHY_VERIFY = "Verification confirms who each company is before machines and agreements change hands.";
const OPEN = ["Pending", "Under Review", "Negotiation"], BLOCKING = ["Confirmed", "Active"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const today = () => { const d = new Date(); return iso(new Date(d.getTime() - d.getTimezoneOffset() * 60000)); };
const D = (s: string) => Date.parse(s + "T00:00:00Z");
const add = (s: string, n: number) => iso(new Date(D(s) + n * 864e5));
const now = () => today() + "T" + new Date().toTimeString().slice(0, 8);
class Bad extends Error { }
const bad = (m: string): never => { throw new Bad(m); };

/* rules */
export const days = (a: string, b: string) => { const n = Math.round((D(b) - D(a)) / 864e5) + 1; return n < 1 ? bad("End date must be on or after start date") : n; };
const overlaps = (a: string, b: string, c: string, d: string) => a <= d && c <= b;
export const percent = (amount: number, pct: number) => Math.floor((amount * Math.round(pct * 100) + 5000) / 10000);
export function schedule(type: string, mode: string, total: number, advance = 0): [string, number, string][] {
  if (type === "profit") return advance > 0 ? [["advance", advance, "before_start"]] : [];
  if (total <= 0) bad("Rental charge must be positive");
  if (mode === "offsite") return [["full", total, "before_start"]];
  const first = percent(total, 40); return [["advance", first, "before_start"], ["remaining", total - first, "after_completion"]];
}
export function depreciation(cost: number, salvage: number, life: number, bought: string, at = today()) {
  if (!(cost > 0) || !(life > 0) || !(salvage >= 0) || salvage > cost) bad("Check purchase price, salvage value and useful life");
  const base = cost - salvage, lm = Math.floor(life * 12), a = new Date(D(bought)), b = new Date(D(at));
  let age = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(); if (b.getUTCDate() < a.getUTCDate()) age--; age = Math.max(age, 0);
  const used = Math.min(age, lm), acc = Math.floor(base * used / lm);
  const history = Array.from({ length: Math.ceil(life) + 1 }, (_, y) => { const m = Math.min(y * 12, lm); return { year: a.getUTCFullYear() + y, book: cost - Math.floor(base * m / lm), past: m <= age }; });
  return { cost, salvage, life_years: life, annual: Math.floor((base * 12 + Math.floor(lm / 2)) / lm), monthly: Math.floor((base + Math.floor(lm / 2)) / lm), accumulated: acc, book_value: cost - acc, age_months: age, remaining_months: lm - used, history };
}

/* storage */
let db: R;
function fresh() {
  const s: R = JSON.parse(JSON.stringify(seed)); const shift = Math.round((D(today()) - D(s.snapshot)) / 864e5);
  const walk = (o: any): any => typeof o === "string" ? (/^\d{4}-\d\d-\d\d($|[ T])/.test(o) ? add(o.slice(0, 10), shift) + o.slice(10) : o) : o && typeof o === "object" ? (Object.keys(o).forEach(k => o[k] = walk(o[k])), o) : o;
  const t = walk(s.t); t.agreements.forEach((a: R) => a.terms = JSON.stringify(walk(JSON.parse(a.terms))));
  db = { ...t, session: null, prefs: {} };
  extend(db, { agreement: (r: R) => makeAgreement(r), signAgreement: (r: R, at: string) => { const a = latest(r.id); a.provider_at = a.renter_at = at.replace(" ", "T"); } });
  return db;
}
function load() { if (db) return; try { db = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { } if (!db) db = fresh(); }
function persist() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { } }
export function resetDemo() { db = fresh(); persist(); }

const hash = (s: string) => { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return "h" + h; };
const find = (t: string, f: (r: R) => any) => db[t].find(f);
const all = (t: string, f: (r: R) => any = () => true) => db[t].filter(f).map((r: R) => ({ ...r }));
const byId = (t: string, id: any) => find(t, r => r.id === Number(id));
function insert(t: string, row: R) { const id = Math.max(0, ...db[t].map((r: R) => r.id || 0)) + 1; db[t].push({ id, ...row }); return id; }
const sum = (l: R[], f: (r: R) => number) => l.reduce((a, r) => a + f(r), 0);
const need = (b: R, ...k: string[]) => k.forEach(x => { if (b[x] === undefined || b[x] === null || b[x] === "") bad("Please fill in all required fields: " + x.replace(/_/g, " ")); });
const int = (v: any, name: string, low = 0) => { const n = Number(v); return v === "" || v == null || !Number.isInteger(n) || n < low || n > 1e14 ? bad("Enter a valid number: " + name) : n; };
const date_ = (v: any) => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(D(v)) ? v as string : bad("Enter a valid date");
const company = (uid: number) => find("companies", c => c.user_id === uid);
const me = () => { const u = db.session && byId("users", db.session); return u && !u.suspended ? u : null; };
const auth = (...roles: string[]) => { const u = me() || bad("Please log in"); if (roles.length && !roles.includes(u.role)) bad("You do not have access to this action"); return u; };
const publicUser = (u: R) => ({ id: u.id, email: u.email, phone: u.phone, name: u.name, role: u.role, contact_verified: u.contact_verified, company: company(u.id) ? { ...company(u.id) } : null });
/* Notification preferences (Settings) decide which simulated notifications a user receives. */
const PREFS: R = { notify_requests: true, notify_proposals: true, notify_verification: true, notify_messages: true, weekly_summary: false, show_phone: true, show_profile: true };
const prefsOf = (uid: number) => ({ ...PREFS, ...((db.prefs || {})[uid] || {}) });
const prefKey = (text: string, link: string) => /message/i.test(text) ? "notify_messages" : link.startsWith("/requests") ? "notify_requests" : link.startsWith("/proposals") ? "notify_proposals" : /profile/.test(link) ? "notify_verification" : "";
const notify = (uid: number, text: string, link: string) => { const k = prefKey(text, link); if (k && !prefsOf(uid)[k]) return 0; return insert("notifications", { user_id: uid, text, link, read: 0, at: now() }); };
const admins = (text: string, link: string) => all("users", u => u.role === "admin").forEach((a: R) => notify(a.id, text, link));
const ownFile = (id: any) => find("files", f => f.id === Number(id) && f.owner === me().id) || bad("File not found");
export const fileOf = (id: any) => { load(); return byId("files", id); };

/* machines */
const busy = (mid: number, s: string, e: string, skip = 0) => [...all("requests", r => r.machine_id === mid && r.id !== skip && BLOCKING.includes(r.status)), ...all("blocks", b => b.machine_id === mid)].some(r => overlaps(s, e, r.start, r.end));
function full(m: R) {
  const c = byId("companies", m.company_id), rv = all("reviews", v => v.machine_id === m.id && v.target === c.user_id && !v.hidden);
  return { ...m, group: m.group || groupOf(m.category), provider: c.name, provider_id: c.user_id, district: c.district, division: c.division, place: m.location || c.city || c.district, verification: c.status, rating: rv.length ? Math.round(10 * sum(rv, v => v.rating) / rv.length) / 10 : null, review_count: rv.length };
}
function perDay(m: R) { if (!m.fixed_on) return null; return m.daily ? m.daily : m.hourly ? m.hourly * 8 : m.monthly ? Math.floor(m.monthly / 30) : null; }
function shape(m: R, owner = false) {
  const o: R = { ...full(m), photos: JSON.parse(m.photos || "[]"), available_today: m.availability !== "Currently Unavailable" && !busy(m.id, today(), today()) }; o.per_day = perDay(o);
  if (!owner) ["price", "salvage", "life_years", "purchase_date", "util"].forEach(k => delete o[k]);
  return o;
}
const live = (m: R) => { const f = full(m); return !!(m.status === "approved" && m.active && !m.removed && f.verification === "Verified" && !byId("users", f.provider_id).suspended); };
const listed = () => db.machines.filter(live).map((m: R) => shape(m));
function visibleMachine(id: number) {
  const raw = byId("machines", id) || bad("Machine not found"), u = me(), owner = !!u && (u.id === full(raw).provider_id || u.role === "admin");
  if (!owner && !live(raw) && !(u && find("requests", r => r.machine_id === id && r.renter_id === u.id))) bad("Machine not found");
  return { raw, u, owner };
}
const verified = (uid: number) => company(uid).status === "Verified";
const history = (cid: number, status: string, note = "", checks = "") => insert("verification_events", { company_id: cid, status, note, actor: me()?.name || "Company", checks, at: now() });
const requiredDocs = (c: R) => [DOC_TYPES[0], ...(c.caab_applicable === "yes" ? ["CAAB certificate"] : [])];
const docsOf = (uid: number) => all("files", f => f.owner === uid && f.kind === "doc").map((f: R) => ({ id: f.id, original: f.original, kind: f.kind, doc_type: f.doc_type || "", review: f.review || "Pending", note: f.note || "" }));
const missingDocs = (c: R, states = ["Pending", "Accepted"]) => requiredDocs(c).filter(d => !docsOf(c.user_id).some((f: R) => f.doc_type === d && states.includes(f.review)));
const checklist = (c: R) => ["identity", "registration", "address", "contact", ...(c.caab_applicable === "yes" ? ["caab"] : [])];
const historyOf = (cid: number) => all("verification_events", e => e.company_id === cid).sort((a: R, b: R) => b.id - a.id);
function scoresOf(b: R) { const s = Object.fromEntries(["rating", "quality", "reliability", "communication", "timeliness"].map(k => [k, int(b[k], k, 1)])); if (Math.max(...Object.values(s)) > 5) bad("Ratings are from 1 to 5"); return s; }
function ownReview(id: number) { const u = auth("provider", "renter"), v = find("reviews", x => x.id === id && x.author === u.id) || bad("Review not found"); if (v.hidden) bad("An administrator hid this review, so it cannot be changed"); return v; }
const mine = (mid: any) => { const m = byId("machines", mid); return m && !m.removed && full(m).provider_id === me().id ? m : bad("Machine not found"); };
const STD_TERMS: R = { t_operator: "Provider supplies one trained operator", t_transport: "Renter arranges and pays transport for off-site use", t_maintenance: "Provider handles routine maintenance", t_damage: "Renter pays for damage caused by misuse", t_return: "Return in the same condition, allowing normal wear", agreement_duration: "As per each rental request" };
const yes = (v: any) => v === true || v === 1 || v === "1" || v === "yes" || v === "on";
const cleanImage = (v: any) => { const x = String(v || "").trim(); return /^images\/equipment\/[\w.-]+\.(jpe?g|png|webp)$/i.test(x) || /^https:\/\/[^\s"'<>]+$/i.test(x) ? x : ""; };
function machineData(b: R) {
  need(b, "name", "industry", "category", "group", "brand", "model", "description", "capacity", "capacity_unit", "condition", "min_days", "max_days", "mode", "availability");
  const m: R = {};
  "name industry category group brand model description function capacity_unit capacity_text specs location condition requirements power operator safety inspection mode availability share_model profit_method payment_date reporting agreement_duration t_operator t_transport t_maintenance t_damage t_return".split(" ").forEach(k => m[k] = String(b[k] || "").trim());
  Object.keys(STD_TERMS).forEach(k => { if (!m[k]) m[k] = STD_TERMS[k]; });
  if (!GROUPS.includes(m.group)) bad("Choose an equipment category");
  if (!AVAILABILITY.includes(m.availability)) bad("Choose the availability");
  Object.assign(m, { year: b.year ? int(b.year, "year", 1950) : null, capacity: Number(b.capacity), min_days: int(b.min_days, "minimum days", 1), max_days: int(b.max_days, "maximum days", 1), last_service: b.last_service ? date_(b.last_service) : null });
  if (!(m.capacity > 0)) bad("Enter a valid number: capacity");
  if (m.min_days > m.max_days) bad("Minimum duration cannot exceed maximum duration");
  // Asset details are optional; when given they drive the depreciation tools
  if (b.price || b.purchase_date) {
    need(b, "price", "purchase_date", "life_years");
    Object.assign(m, { purchase_date: date_(b.purchase_date), price: int(b.price, "price", 1), salvage: int(b.salvage || 0, "salvage"), life_years: Number(b.life_years) });
    if (m.purchase_date > today()) bad("Purchase date cannot be in the future");
    depreciation(m.price, m.salvage, m.life_years, m.purchase_date);
  } else Object.assign(m, { purchase_date: null, price: 0, salvage: 0, life_years: Number(b.life_years) || 10 });
  m.fixed_on = yes(b.fixed_on) ? 1 : 0; m.partner_on = yes(b.partner_on) ? 1 : 0;
  if (!m.fixed_on && !m.partner_on) bad("Enable fixed rental, production partnership or both");
  ["hourly", "daily", "monthly"].forEach(k => m[k] = m.fixed_on && b[k] ? int(b[k], k, 1) : null);
  if (m.fixed_on && !(m.daily || m.hourly || m.monthly)) bad("Enter at least one rental rate");
  if (m.partner_on) { if (!["revenue", "profit", "either"].includes(m.share_model)) bad("Choose the sharing model you accept"); m.share_pct = Number(b.share_pct); if (!(m.share_pct > 0 && m.share_pct < 100)) bad("Owner share must be between 0 and 100%"); }
  else { m.share_model = ""; m.share_pct = null; }
  m.rent_type = m.fixed_on ? "fixed" : "profit"; m.profit_advance = 0;
  m.image = cleanImage(b.image);
  m.photos = JSON.stringify((b.photos || []).slice(0, 6).map((i: any) => ownFile(i).id));
  return m;
}

/* requests */
const METHOD: R = { revenue: "Revenue share: the agreed percentage of the gross sales value of the finished products", profit: "Profit share: the agreed percentage of (revenue minus agreed direct costs: raw materials, labour, electricity and operating, other agreed costs). Overheads are not deducted unless agreed" };
const reqCode = (r: R) => "REQ-" + String(r.created || "2026").slice(0, 4) + "-" + String(r.id).padStart(3, "0");
const proposalCode = (id: number) => { const p = byId("proposals", id); return "PRP-" + String(p?.at || "2026").slice(0, 4) + "-" + String(id).padStart(3, "0"); };
const latest = (rid: number) => all("agreements", a => a.request_id === rid).sort((a: R, b: R) => b.version - a.version)[0];
function event(r: R, status: string, note = "") { r.status = status; insert("events", { request_id: r.id, status, note, actor: me().name, at: now() }); }
const tell = (r: R, text: string, to?: number) => notify(to ?? (me().id === r.renter_id ? r.provider_id : r.renter_id), text, "/requests/" + r.id);
const getRequest = (id: any) => { const r = byId("requests", id), u = me(); return r && (u.role === "admin" || u.id === r.renter_id || u.id === r.provider_id) ? r : bad("Request not found"); };
const listRequest = (r: R) => { const m = byId("machines", r.machine_id); return { ...r, code: reqCode(r), machine: m.name, image: m.image || "", photo: JSON.parse(m.photos || "[]")[0] || null, industry: m.industry, provider: company(r.provider_id).name, renter: company(r.renter_id).name, type: r.proposal_id ? "Partnership" : "Fixed Rental", proposal_code: r.proposal_id ? proposalCode(r.proposal_id) : null }; };
function makeAgreement(r: R, extra: R = {}) {
  const m = byId("machines", r.machine_id), old = latest(r.id), prev = old ? JSON.parse(old.terms) : {};
  const co = (id: number) => { const c = company(id); return Object.fromEntries(["name", "address", "district", "contact", "phone", "reg_no", "license_no", "status"].map(k => [k, c[k]])); };
  const plan = schedule(r.rent_type, r.mode, r.total, r.advance), first = sum(plan.filter(p => p[2] === "before_start"), p => p[1] as any), profit = r.rent_type === "profit";
  const t = { provider: co(r.provider_id), renter: co(r.renter_id), machine: `${m.name} (${m.brand} ${m.model}, ${m.year})`, machine_id: "MKR-M-" + String(m.id).padStart(5, "0"), start: r.start, end: r.end, days: days(r.start, r.end), mode: r.mode, location: r.location, rent_type: r.rent_type, unit: r.unit, units: r.units, total: r.total, advance: first, remaining: profit ? null : r.total - first,
    payment_method: r.proposal_id ? "Production partnership. The owner's share is settled after the final production report" : profit ? "Profit share. Any agreed advance is paid before start and credited against the provider's share" : r.mode === "offsite" ? "100% of the agreed rental charge before collecting the machine" : "40% advance before usage, remaining 60% after the work is finished",
    share_pct: profit ? r.share_pct ?? m.share_pct : null, share_model: profit ? r.share_model || "profit" : null, proposal: r.proposal_id ? proposalCode(r.proposal_id) : null,
    profit_method: profit ? (r.proposal_id ? METHOD[r.share_model] : m.profit_method || METHOD.profit) : null, payment_date: profit ? m.payment_date || "Within 15 days of the final production report" : null, reporting: profit ? m.reporting || "The renter reports quantity produced, sales and agreed direct costs at completion" : null,
    transport: m.t_transport, operator: m.t_operator, maintenance: m.t_maintenance, damage: m.t_damage, return: m.t_return, cancellation: prev.cancellation || db.settings.cancellation_policy, additional: prev.additional || r.notes || "", ...extra };
  insert("agreements", { request_id: r.id, version: old ? old.version + 1 : 1, terms: JSON.stringify(t), provider_at: null, renter_at: null });
}
function dispute(r: R, category: string, details: string, evidence: any) { insert("disputes", { request_id: r.id, author: me().id, category, details, evidence_id: evidence, status: "Open", resolution: null, refund: "Not decided", at: now() }); tell(r, "A dispute or cancellation request was opened"); admins("A dispute needs review", "/admin/disputes"); }
function action(rid: any, b: R) {
  const u = auth("provider", "renter"), r = getRequest(rid), act = b.action, isP = u.id === r.provider_id;
  const only = (p?: boolean | null, st?: string[]) => { if (p != null && p !== isP) bad("You do not have access to this action"); if (st && !st.includes(r.status)) bad("This action is not allowed at the current status"); };
  const free = () => { if (busy(r.machine_id, r.start, r.end, r.id)) bad("The machine is not available on these dates"); };
  const accept = (note: string) => { free(); makeAgreement(r); event(r, "Approved", note); tell(r, "Request approved. Please review and accept the agreement"); };
  const message = () => insert("messages", { request_id: r.id, sender: u.id, body: String(b.body), at: now() });
  const shareDue = () => r.rent_type !== "profit" || find("payments", p => p.request_id === r.id && p.kind === "profit_share");
  if (act === "message") { need(b, "body"); message(); tell(r, "New message"); }
  else if (act === "review") { only(true, ["Pending"]); event(r, "Under Review"); }
  else if (act === "clarify") { only(true, OPEN); need(b, "body"); message(); event(r, "Negotiation", "Clarification requested"); tell(r, "The provider asked for clarification"); }
  else if (act === "accept") { only(true, OPEN); if (r.proposal) bad("Waiting for the renter to answer your proposal"); accept("Approved by provider"); }
  else if (act === "reject") { only(true, OPEN); event(r, "Rejected"); tell(r, "Your rental request was rejected"); }
  else if (act === "propose") { only(true, OPEN); const s = date_(b.start || r.start), e = date_(b.end || r.end); days(s, e); if (s < today() || busy(r.machine_id, s, e, r.id)) bad("The machine is not available on these dates"); r.proposal = JSON.stringify({ start: s, end: e, note: b.note || "", total: r.rent_type === "fixed" ? int(b.total, "total", 1) : 0 }); event(r, "Negotiation", "New terms proposed"); tell(r, "The provider proposed new terms"); }
  else if (act === "accept_proposal" || act === "reject_proposal") {
    only(false, ["Negotiation"]); if (!r.proposal) bad("There is no proposal to answer"); const p = JSON.parse(r.proposal); r.proposal = null;
    if (act === "accept_proposal") { if (p.start !== r.start || p.end !== r.end || p.total !== r.total) { r.unit = r.rent_type === "fixed" ? "agreed" : "profit"; r.units = days(p.start, p.end); } Object.assign(r, { start: p.start, end: p.end, total: p.total }); accept("Renter accepted the proposal"); }
    else { event(r, "Under Review", "Renter rejected the proposal"); tell(r, "The renter rejected your proposal"); }
  } else if (act === "revise") { only(true, ["Approved"]); const t = JSON.parse(latest(r.id).terms); makeAgreement(r, Object.fromEntries(["additional", "transport", "operator", "maintenance", "damage", "return"].map(k => [k, b[k] ?? t[k]]))); event(r, "Approved", "Agreement revised"); tell(r, "A new agreement version needs your acceptance"); }
  else if (act === "accept_agreement") {
    only(null, ["Approved"]); const a = byId("agreements", latest(r.id).id); if (b.version !== a.version) bad("The agreement changed. Reload and review the latest version");
    if (!verified(u.id)) bad("Your company must be verified before you can accept a rental agreement. " + WHY_VERIFY);
    if (!verified(isP ? r.renter_id : r.provider_id)) bad("The other company is not verified yet, so the agreement cannot be completed");
    const col = isP ? "provider_at" : "renter_at"; if (a[col]) bad("You already accepted this version"); a[col] = now(); tell(r, "The other party accepted the agreement");
    if (a.provider_at && a.renter_at) { free(); const plan = schedule(r.rent_type, r.mode, r.total, r.advance); plan.forEach(([kind, amount, due]) => insert("payments", { request_id: r.id, kind, amount, due, status: due === "before_start" ? "Due" : "Scheduled", ref: null, method: null, paid_at: null })); if (plan.length) { event(r, "Payment Pending", "Both parties accepted"); tell(r, "Payment is now due", r.renter_id); } else event(r, "Confirmed", "Both parties accepted. No advance agreed"); }
  } else if (act === "start") { only(true, ["Confirmed"]); if (find("payments", p => p.request_id === r.id && p.due === "before_start" && p.status !== "Paid")) bad("Required payment is not complete"); event(r, "Active", "Machine handed over"); tell(r, "Rental is now active"); }
  else if (act === "complete") { only(true, ["Active"]); event(r, "Completed", "Work finished"); db.payments.forEach((p: R) => { if (p.request_id === r.id && p.status === "Scheduled") p.status = "Due"; }); tell(r, "Rental completed"); }
  else if (act === "profit_report") { only(false, ["Completed"]); if (shareDue()) bad("This action is not allowed at the current status"); r.profit = int(b.profit, "profit"); tell(r, "A profit report needs your confirmation"); }
  else if (act === "profit_confirm") { only(true, ["Completed"]); if (shareDue() || r.profit == null) bad("This action is not allowed at the current status"); const share = percent(r.profit, JSON.parse(latest(r.id).terms).share_pct); const due = Math.max(share - sum(all("payments", p => p.request_id === r.id && p.status === "Paid"), p => p.amount), 0); r.total = share; if (due) { insert("payments", { request_id: r.id, kind: "profit_share", amount: due, due: "after_completion", status: "Due", ref: null, method: null, paid_at: null }); tell(r, "Profit share payment is due"); } }
  else if (act === "cancel") { need(b, "reason"); if ([...OPEN, "Approved", "Payment Pending"].includes(r.status)) { db.payments.forEach((p: R) => { if (p.request_id === r.id && p.status !== "Paid") p.status = "Void"; }); event(r, "Cancelled", b.reason); tell(r, "A rental was cancelled"); } else if (r.status === "Confirmed") dispute(r, "Cancellation Request", b.reason, null); else bad("This action is not allowed at the current status"); }
  else if (act === "dispute") { need(b, "category", "details"); dispute(r, b.category, b.details, b.evidence_id ? ownFile(b.evidence_id).id : null); }
  else if (act === "rate") { only(null, ["Completed"]); if (find("reviews", v => v.request_id === r.id && v.author === u.id)) bad("You already reviewed this rental"); insert("reviews", { ...scoresOf(b), updated: null, hidden: 0, hidden_reason: "", request_id: r.id, author: u.id, target: isP ? r.renter_id : r.provider_id, machine_id: r.machine_id, body: b.body || "", at: now() }); tell(r, "You received a review"); }
  else bad("Unknown action");
  return {};
}

/* analytics */
function dayset(rows: R[], a: string, b: string) { const s = new Set<string>(); rows.forEach(r => { for (let x = r.start > a ? r.start : a; x <= r.end && x <= b; x = add(x, 1)) s.add(r.machine_id + "|" + x); }); return s; }
function impact() {
  const done = all("requests", r => r.status === "Completed"), n = all("machines", m => m.status === "approved" && !m.removed).length;
  const booked = dayset(all("requests", r => ["Confirmed", "Active", "Completed"].includes(r.status)), add(today(), -89), today());
  return { factories: all("companies", c => byId("users", c.user_id).role === "provider").length, verified: all("companies", c => c.status === "Verified").length, machines: n, completed: done.length, businesses: new Set(done.map((r: R) => r.renter_id)).size, hours: sum(done, r => days(r.start, r.end)) * 8, value: sum(done, r => r.total), utilized: n ? Math.round(1000 * booked.size / (n * 90)) / 10 : 0 };
}
function analytics(p: URLSearchParams) {
  const uid = auth("provider").id, b = date_(p.get("to") || today()), a = date_(p.get("from") || add(b, -89)); if (a > b || days(a, b) > 1101) bad("Choose a valid date range");
  const ms = all("machines", m => full(m).provider_id === uid), ids = new Set(ms.map((m: R) => m.id));
  const booked = dayset(all("requests", r => r.provider_id === uid && ["Confirmed", "Active", "Completed"].includes(r.status)), a, b);
  const blocked = new Set([...dayset(all("blocks", x => ids.has(x.machine_id)), a, b)].filter(k => !booked.has(k)));
  const span = days(a, b), avail = span * ms.length - blocked.size;
  const paid = all("payments", x => x.status === "Paid" && byId("requests", x.request_id).provider_id === uid && x.paid_at.slice(0, 10) >= a && x.paid_at.slice(0, 10) <= b);
  const months: R = {}; paid.forEach((x: R) => months[x.paid_at.slice(0, 7)] = (months[x.paid_at.slice(0, 7)] || 0) + x.amount);
  const count = (s: Set<string>, id: number) => [...s].filter(k => k.startsWith(id + "|")).length;
  return { from: a, to: b, machines: ms.length, rented: new Set(all("requests", r => r.provider_id === uid && r.status === "Active").map((r: R) => r.machine_id)).size, available: ms.filter((m: R) => m.active && !busy(m.id, today(), today())).length, booked_hours: booked.size * 8, idle_hours: (avail - booked.size) * 8, utilization: avail ? Math.round(1000 * booked.size / avail) / 10 : 0, earnings: sum(paid, x => x.amount), monthly: Object.keys(months).sort().map(k => ({ label: k, value: months[k] })), maintenance: sum(all("maintenance", x => ids.has(x.machine_id) && x.date >= a && x.date <= b), x => x.cost), per_machine: ms.map((m: R) => ({ label: m.name, value: Math.round(1000 * count(booked, m.id) / Math.max(span - count(blocked, m.id), 1)) / 10 })) };
}
function asset(m: R) {
  const log = all("maintenance", x => x.machine_id === m.id).sort((a: R, b: R) => b.date.localeCompare(a.date)), year = add(today(), -365);
  return { id: m.id, name: m.name, condition: m.condition, purchase_date: m.purchase_date, ...depreciation(m.price, m.salvage, m.life_years, m.purchase_date), maintenance_total: sum(log, x => x.cost), maintenance_year: sum(log.filter((x: R) => x.date >= year), x => x.cost), log };
}

const COMPANY = "name industry subcategory address division district city contact phone email reg_no license_no description caab_applicable caab_no website founded business_category specializations".split(" ");
const REQUIRED = [["name", "Registered Company Name"], ["reg_no", "Company Registration Number"], ["industry", "Industry"], ["address", "Company Address"], ["district", "District"], ["contact", "Contact Person"], ["phone", "Phone Number"], ["email", "Company Email"]];
function companyData(b: R, companyId = 0) {
  const d: R = Object.fromEntries(COMPANY.map(k => [k, String(b[k] || "").trim()]));
  const missing = REQUIRED.filter(([k]) => !d[k]).map(x => x[1]);
  if (!["yes", "no"].includes(d.caab_applicable)) missing.push("CAAB applicability");
  if (d.caab_applicable === "yes" && !d.caab_no) missing.push("CAAB Number");
  if (missing.length) bad("Please fill in all required fields: " + missing.join(", "));
  if (!seed.industries.includes(d.industry)) bad("Choose a valid industry");
  if (!/^[^\s@]+@[^\s@]*\.[^\s@]*$/.test(d.email)) bad("Enter a valid company email");
  const n = d.phone.replace(/\D/g, "").length; if (n < 7 || n > 15) bad("Enter a valid phone number (7 to 15 digits)");
  if (d.reg_no.length < 3) bad("Enter a valid company registration number");
  if (d.caab_applicable === "no") d.caab_no = ""; else if (d.caab_no.length < 3) bad("Enter a valid CAAB number");
  if (find("companies", c => c.id !== companyId && String(c.reg_no || "").trim().toLowerCase() === d.reg_no.toLowerCase())) bad("This registration number is already used by another company");
  return d;
}

/* ---------- production partnership proposals ---------- */
const P_OPEN = ["Pending Review", "Under Review", "Negotiation"];
const LIVE_RENT = ["Approved", "Payment Pending", "Confirmed", "Active"];
export function shares(p: R) {
  const costs = p.raw + p.labour + p.power + p.other, profit = p.revenue - costs, base = p.model === "revenue" ? p.revenue : Math.max(profit, 0);
  return { costs, profit, owner_share: percent(base, p.pct) };
}
const proposalStatus = (p: R) => { const r = p.request_id && byId("requests", p.request_id); return r && r.status === "Completed" ? "Completed" : r && r.status === "Cancelled" ? "Cancelled" : p.status; };
const hidePhone = (uid: number, phone: string) => me() && me().id !== uid && me().role !== "admin" && !prefsOf(uid).show_phone ? "Hidden by privacy setting" : phone;
function shapeProposal(p: R) {
  const m = byId("machines", p.machine_id), r = p.request_id ? byId("requests", p.request_id) : null, biz = JSON.parse(p.business || "{}");
  return { ...p, ...shares(p), code: proposalCode(p.id), status: proposalStatus(p), business: { ...biz, phone: hidePhone(p.renter_id, biz.phone) }, machine: m.name, image: m.image || "", photo: JSON.parse(m.photos || "[]")[0] || null, industry: m.industry,
    provider: company(p.provider_id).name, renter: company(p.renter_id).name, request_status: r?.status || null, request_code: r ? reqCode(r) : null };
}
const getProposal = (id: any) => { const p = byId("proposals", id), u = me(); return p && u && (u.role === "admin" || u.id === p.renter_id || u.id === p.provider_id) ? p : bad("Proposal not found"); };
function proposalEvent(p: R, status: string, note = "") { p.status = status; p.updated = now(); if (note) p.note = note; insert("proposal_events", { proposal_id: p.id, status, note, actor: me().name, at: now() }); }
const tellP = (p: R, text: string, to?: number) => notify(to ?? (me().id === p.renter_id ? p.provider_id : p.renter_id), text, "/proposals/" + p.id);
function proposalData(b: R, m: R) {
  need(b, "business", "contact", "phone", "location", "project", "product", "description", "quantity", "unit", "duration", "start", "end", "revenue", "model", "pct");
  const d: R = Object.fromEntries("project product description unit duration".split(" ").map(k => [k, String(b[k]).trim().slice(0, 1000)]));
  Object.assign(d, { quantity: int(b.quantity, "production quantity", 1), start: date_(b.start), end: date_(b.end), revenue: int(b.revenue, "estimated revenue", 1), raw: int(b.raw || 0, "raw material cost"), labour: int(b.labour || 0, "labour cost"), power: int(b.power || 0, "electricity and operating cost"), other: int(b.other || 0, "other direct costs"), model: String(b.model), pct: Number(b.pct) });
  if (d.start < today()) bad("Start date cannot be in the past");
  days(d.start, d.end);
  if (!["revenue", "profit"].includes(d.model)) bad("Choose revenue share or profit share");
  if (m.share_model && m.share_model !== "either" && m.share_model !== d.model) bad(m.share_model === "revenue" ? "This owner accepts revenue share only" : "This owner accepts profit share only");
  if (!(d.pct > 0 && d.pct < 100)) bad("Owner share must be between 0 and 100%");
  if (d.model === "profit" && shares(d).profit <= 0) bad("Estimated direct costs are not below the revenue, so there is no profit to share. Check the figures or choose revenue share");
  const digits = String(b.phone).replace(/\D/g, "").length; if (digits < 7 || digits > 15) bad("Enter a valid phone number (7 to 15 digits)");
  d.business = JSON.stringify({ name: String(b.business).trim(), contact: String(b.contact).trim(), phone: String(b.phone).trim(), location: String(b.location).trim() });
  return d;
}
function proposalAction(id: any, b: R) {
  const u = auth("provider", "renter"), p = getProposal(id), isP = u.id === p.provider_id, act = b.action, note = String(b.note || "").trim();
  const only = (provider: boolean, st: string[]) => { if (provider !== isP) bad("You do not have access to this action"); if (!st.includes(proposalStatus(p))) bad("This action is not allowed at the current status"); };
  if (act === "review") { only(true, ["Pending Review"]); proposalEvent(p, "Under Review"); tellP(p, "Your partnership proposal is under review"); }
  else if (act === "negotiate") { only(true, P_OPEN); if (!note) bad("Explain what you would like to change"); proposalEvent(p, "Negotiation", note); tellP(p, "The equipment owner asked to negotiate your proposal"); }
  else if (act === "reject") { only(true, P_OPEN); proposalEvent(p, "Rejected", note); tellP(p, "Your partnership proposal was rejected"); }
  else if (act === "accept") {
    only(true, P_OPEN); if (busy(p.machine_id, p.start, p.end)) bad("The machine is not available on these dates");
    proposalEvent(p, "Approved", note || "Accepted by the equipment owner");
    const c = JSON.parse(p.business);
    const rid = insert("requests", { machine_id: p.machine_id, renter_id: p.renter_id, provider_id: p.provider_id, start: p.start, end: p.end, mode: "onsite", rent_type: "profit", unit: "profit", units: days(p.start, p.end), total: 0, advance: 0, usage: p.product, location: "At the equipment owner's factory", notes: "", business: c.name, contact: c.contact, phone: c.phone, status: "Pending", proposal: null, profit: null, proposal_id: p.id, share_pct: p.pct, share_model: p.model, created: now().replace("T", " ") });
    const r = byId("requests", rid); p.request_id = rid; makeAgreement(r); event(r, "Approved", "Partnership proposal " + proposalCode(p.id) + " accepted");
    tellP(p, "Your partnership proposal was accepted. Review and accept the agreement");
  }
  else if (act === "revise") {
    only(false, ["Negotiation"]); const m = byId("machines", p.machine_id), biz = JSON.parse(p.business), keep = Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined && v !== "")), d = proposalData({ ...p, ...biz, business: biz.name, ...keep }, m);
    Object.assign(p, d); proposalEvent(p, "Pending Review", note || "Proposal revised"); tellP(p, "A partnership proposal was revised");
  }
  else if (act === "withdraw") { only(false, P_OPEN); proposalEvent(p, "Withdrawn", note); tellP(p, "A partnership proposal was withdrawn"); }
  else bad("Unknown action");
  return {};
}

/* ---------- workspace summaries ---------- */
const QUEUE = (s: string) => ["Pending", "Under Review", "Additional Information Requested"].indexOf(s) + 1 || 9;
const OPEN_REQ = ["Pending", "Under Review", "Negotiation"];
function utilization(uid: number) {
  const span = 90, a = add(today(), -(span - 1)), b = today(), booked = dayset(all("requests", r => r.provider_id === uid && ["Confirmed", "Active", "Completed"].includes(r.status)), a, b);
  return machineRows(uid).map((m: R) => {
    const fromBookings = Math.round(100 * [...booked].filter(k => k.startsWith(m.id + "|")).length / span);
    const util = m.util ?? fromBookings;
    return { id: m.id, name: m.name, image: m.image || "", photo: JSON.parse(m.photos || "[]")[0] || null, industry: m.industry, util, idle: 100 - util, source: m.util != null ? "illustrative" : "bookings", availability: m.availability, daily: m.daily, per_day: perDay(m), fixed_on: m.fixed_on, partner_on: m.partner_on, share_pct: m.share_pct, share_model: m.share_model, min_days: m.min_days, max_days: m.max_days, terms_updated: m.terms_updated || null };
  });
}
function overview(u: R) {
  const reqs = all("requests", r => r.renter_id === u.id || r.provider_id === u.id), fixed = reqs.filter((r: R) => !r.proposal_id), props = all("proposals", p => p.renter_id === u.id || p.provider_id === u.id).map(shapeProposal);
  const count = (l: R[], st: string[]) => l.filter((x: R) => st.includes(x.status)).length, by = (l: R[]) => Object.entries(l.reduce((a: R, x: R) => (a[x.status] = (a[x.status] || 0) + 1, a), {})).map(([label, value]) => ({ label, value }));
  const common = { request_status: by(fixed), proposal_status: by(props), active_partnerships: count(props, ["Approved"]), proposals: props.length };
  if (u.role === "provider") {
    const ms = machineRows(u.id);
    return { ...common, listed: ms.length, published: ms.filter((m: R) => live(m)).length, available: ms.filter((m: R) => m.availability !== "Currently Unavailable" && live(m)).length, limited: ms.filter((m: R) => m.availability === "Limited Availability").length,
      pending_requests: count(fixed, OPEN_REQ), pending_proposals: count(props, P_OPEN), revenue: sum(fixed.filter((r: R) => [...LIVE_RENT, "Completed"].includes(r.status)), r => r.total), completed: count(fixed, ["Completed"]) };
  }
  return { ...common, total: fixed.length + props.length, pending: count(fixed, OPEN_REQ) + count(props, P_OPEN), approved: count(fixed, LIVE_RENT) + count(props, ["Approved"]), completed: count(fixed, ["Completed"]) + count(props, ["Completed"]), saved: all("saved", s => s.user_id === u.id).length,
    committed: sum(fixed.filter((r: R) => [...LIVE_RENT, "Completed"].includes(r.status)), r => r.total) };
}
const REQ_TEXT: R = { Pending: "New rental request submitted", "Under Review": "Rental request under review", Negotiation: "Rental request moved to negotiation", Approved: "Rental request approved", "Payment Pending": "Agreement accepted; payment due", Confirmed: "Rental confirmed", Active: "Rental started", Completed: "Rental completed", Rejected: "Rental request rejected", Cancelled: "Rental cancelled" };
const PRP_TEXT: R = { "Pending Review": "Partnership proposal received", "Under Review": "Partnership proposal under review", Negotiation: "Partnership proposal moved to negotiation", Approved: "Partnership proposal approved", Rejected: "Partnership proposal rejected", Withdrawn: "Partnership proposal withdrawn" };
function activity(u: R, limit: number) {
  const mine = (x: R) => u.role === "admin" || x.renter_id === u.id || x.provider_id === u.id, out: R[] = [];
  all("events").forEach((e: R) => { const r = byId("requests", e.request_id); if (!r || !mine(r)) return; const m = byId("machines", r.machine_id);
    out.push({ at: e.at, kind: "request", title: r.proposal_id && e.status === "Approved" ? "Partnership agreement prepared" : REQ_TEXT[e.status] || e.status, detail: `${reqCode(r)} · ${m.name} · ${company(r.renter_id).name}`, link: "/requests/" + r.id, status: e.status }); });
  all("proposal_events").forEach((e: R) => { const p = byId("proposals", e.proposal_id); if (!p || !mine(p)) return;
    out.push({ at: e.at, kind: "proposal", title: e.status === "Pending Review" && u.id === p.renter_id ? (e.note === "Proposal revised" ? "Partnership proposal revised" : "Partnership proposal submitted") : PRP_TEXT[e.status] || e.status, detail: `${proposalCode(p.id)} · ${p.project} · ${company(p.renter_id).name}`, link: "/proposals/" + p.id, status: e.status }); });
  if (u.role === "provider") machineRows(u.id).forEach((m: R) => { if (m.created) out.push({ at: m.created, kind: "machine", title: "New machine listed", detail: m.name, link: "/machines/" + m.id, status: m.availability }); if (m.terms_updated) out.push({ at: m.terms_updated, kind: "machine", title: "Rental terms adjusted", detail: m.name, link: "/machines/" + m.id, status: m.availability }); });
  const c = company(u.id); if (c) historyOf(c.id).forEach((h: R) => out.push({ at: h.at, kind: "verification", title: "Verification status changed", detail: h.status === "Unverified" ? "Not submitted" : h.status, link: "/profile", status: h.status }));
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, limit);
}
const DEMO: R = { provider: "bengal@makron.demo", renter: "padmametal@makron.demo", admin: "admin@makron.demo" };
function verifyDecision(b: R) {
  const c = byId("companies", b.id) || bad("Not found"), decision = b.decision, note = String(b.note || "").trim(), from = c.status;
  if (decision === "review") { if (from !== "Pending") bad("Only a pending application can be taken under review"); history(c.id, "Under Review", note); c.status = "Under Review"; }
  else if (decision === "approve") {
    if (!["Pending", "Under Review"].includes(from)) bad(from === "Additional Information Requested" ? "Waiting for the company to send the requested information" : "This application is not waiting for a decision");
    const done = Array.isArray(b.checks) ? b.checks : []; if (checklist(c).some(k => !done.includes(k))) bad("Confirm every item on the checklist before approving");
    const missing = missingDocs(c); if (missing.length) bad("Required documents are missing or were rejected: " + missing.join(", "));
    if (from === "Pending") history(c.id, "Under Review", "");
    db.files.forEach((f: R) => { if (f.owner === c.user_id && f.kind === "doc" && requiredDocs(c).includes(f.doc_type) && f.review === "Pending") f.review = "Accepted"; });
    history(c.id, "Verified", note || "Approved by the administrator (demo verification)", checklist(c).join(",")); c.status = "Verified";
  }
  else if (decision === "reject") { if (!["Pending", "Under Review", "Additional Information Requested", "Verified"].includes(from)) bad("This company has no request to reject"); if (!note) bad("Give a reason so the company can correct it"); history(c.id, "Rejected", note); c.status = "Rejected"; }
  else if (decision === "info") { if (!["Pending", "Under Review"].includes(from)) bad("This application is not waiting for a decision"); if (!note) bad("Say which information is needed"); history(c.id, "Additional Information Requested", note); c.status = "Additional Information Requested"; }
  else bad("Invalid value");
  Object.assign(c, { review_note: decision === "approve" || decision === "review" ? "" : note, reviewed_at: now() });
  notify(c.user_id, "Your company verification status changed", "/profile");
}

const machineRows = (u: number) => all("machines", m => !m.removed && full(m).provider_id === u);
function chatStats() {
  const l = all("chat_logs"), group = (k: string) => Object.entries(l.filter((x: R) => x[k]).reduce((a: R, x: R) => (a[x[k]] = (a[x[k]] || 0) + 1, a), {})).map(([label, value]) => ({ label, value: value as number })).sort((a, b) => b.value - a.value);
  return { engine: "rules", total: l.length, outcomes: group("outcome"), sectors: group("industry"), recent: [...l].reverse().slice(0, 50) };
}
function route(method: string, path: string, p: URLSearchParams, b: R): any {
  const key = method + " " + path.replace(/\/\d+/g, "/:id"), id = Number((path.match(/\/(\d+)/) || [])[1]);
  switch (key) {
    case "GET /api/meta": return { industries: seed.industries, categories: all("categories"), groups: GROUPS, availability: AVAILABILITY, images: IMAGES.map(([f, label]) => ({ path: imagePath(f), label })), demo: true, chat_engine: "rules", policy: db.settings.cancellation_policy, contact: db.settings.contact_email };
    case "GET /api/me": { const u = me(); return u ? { ...publicUser(u), unread: all("notifications", n => n.user_id === u.id && !n.read).length } : null; }
    case "POST /api/register": { need(b, "email", "password", "name", "role"); if (!["provider", "renter"].includes(b.role)) bad("Choose your role"); const email = b.email.trim().toLowerCase(); if (!email.includes("@")) bad("Enter a valid email"); if (find("users", u => u.email === email)) bad("This email is already registered"); if (b.password.length < 8) bad("Password must be at least 8 characters"); const c = companyData(b.company || {}); const uid = insert("users", { email, name: b.name, phone: b.phone || "", role: b.role, password: hash(b.password), contact_verified: 0, suspended: 0 }); insert("companies", { ...c, user_id: uid, requirements: JSON.stringify(b.requirements || {}), status: "Unverified", review_note: "", logo_id: null, sample: 0 }); db.session = uid; return publicUser(byId("users", uid)); }
    case "POST /api/login": { const u = find("users", x => x.email === String(b.email || "").trim().toLowerCase()); if (!u || (u.password ? u.password !== hash(b.password || "") : b.password !== PASSWORD)) bad("Incorrect email or password"); if (u.suspended) bad("This account is suspended"); db.session = u.id; return publicUser(u); }
    case "POST /api/logout": db.session = null; return {};
    case "POST /api/verify/send": { const u = auth(); u.code = String(Math.floor(1e5 + Math.random() * 9e5)); return { demo_code: u.code }; }
    case "POST /api/verify/confirm": { const u = auth(); if (!u.code || b.code !== u.code) bad("Incorrect code"); u.contact_verified = 1; u.code = null; return {}; }
    case "POST /api/forgot": { const u = find("users", x => x.email === String(b.email || "").trim().toLowerCase() && x.role !== "admin"); if (u) u.reset_token = Math.random().toString(36).slice(2); return { demo_token: u?.reset_token }; }
    case "POST /api/reset": { const u = find("users", x => b.token && x.reset_token === b.token) || bad("Reset link is invalid or expired"); if ((b.password || "").length < 8) bad("Password must be at least 8 characters"); u.password = hash(b.password); u.reset_token = null; return {}; }
    case "PUT /api/company": { const u = auth("provider", "renter"), c = company(u.id), d: R = companyData(b, c.id); if (b.logo_id) d.logo_id = ownFile(b.logo_id).id; if (b.requirements) d.requirements = JSON.stringify(b.requirements); const old: R = { ...c, caab_applicable: c.caab_applicable || "no" }; if (["name", "reg_no", "license_no", "address", "district", "caab_applicable", "caab_no"].some(k => d[k] !== (old[k] || "")) && ["Verified", "Pending", "Under Review"].includes(c.status)) { d.status = c.status === "Verified" ? "Unverified" : "Pending"; history(c.id, d.status, "Identity details were changed by the company"); } Object.assign(c, d); return { ...c }; }
    case "GET /api/company/verification": { const u = auth("provider", "renter"), c = company(u.id); return { status: c.status, note: c.review_note || "", required: requiredDocs(c), missing: missingDocs(c), types: DOC_TYPES, documents: docsOf(u.id), history: historyOf(c.id) }; }
    case "POST /api/company/submit": { const u = auth("provider", "renter"), c = company(u.id); if (["Pending", "Under Review"].includes(c.status)) bad("Your verification request is already with the administrator"); if (c.status === "Verified") bad("Your company is already verified"); companyData(c, c.id); const missing = missingDocs(c); if (missing.length) bad("Upload these documents before submitting: " + missing.join(", ")); Object.assign(c, { status: "Pending", review_note: "", submitted_at: now() }); history(c.id, "Pending", "Submitted for verification"); admins("A company is waiting for verification", "/admin/" + (u.role === "provider" ? "providers" : "renters")); return {}; }
    case "POST /api/upload": { const u = auth(); return { id: insert("files", { owner: u.id, kind: b.kind, original: b.name, data: b.data, doc_type: b.kind === "doc" ? (DOC_TYPES.includes(b.doc_type) ? b.doc_type : "Other") : "", review: "Pending", note: "", at: now() }) }; }
    case "GET /api/documents": return docsOf(auth().id);
    case "GET /api/districts": return seed.coords;
    case "GET /api/machines": {
      const g = (k: string) => p.get(k) || "", q = g("q").toLowerCase().trim();
      let out = listed().filter((m: R) => (!q || q.split(/\s+/).every(w => [m.name, m.brand, m.model, m.category, m.group, m.industry, m.provider, m.district, m.division, m.place, m.description, m.function].join(" ").toLowerCase().includes(w)))
        && ["industry", "category", "condition", "group", "availability"].every(k => !g(k) || m[k] === g(k)) && (!g("location") || [m.district, m.division, m.place].join(" ").toLowerCase().includes(g("location").toLowerCase()))
        && (!g("access") || (g("access") === "fixed" ? m.fixed_on : m.partner_on)) && (!g("mode") || m.mode === g("mode") || m.mode === "both")
        && (!g("min") || (m.per_day != null && m.per_day >= Number(g("min")) * 100)) && (!g("max") || (m.per_day != null && m.per_day <= Number(g("max")) * 100)) && (!g("capacity") || m.capacity >= Number(g("capacity")))
        && (!(g("start") && g("end")) || !busy(m.id, g("start"), g("end"))));
      const s = g("sort") || "recommended", C: R = seed.coords, rank = (m: R) => (m.availability === "Available" ? 20 : m.availability === "Limited Availability" ? 10 : 0) + (m.available_today ? 4 : 0) + (m.rating || 0) + (m.image || m.photos.length ? 2 : 0) + (m.partner_on && m.fixed_on ? 1 : 0);
      if (s === "low" || s === "high") out.sort((a: R, b: R) => a.per_day == null ? 1 : b.per_day == null ? -1 : (s === "low" ? 1 : -1) * (a.per_day - b.per_day));
      else if (s === "rating") out.sort((a: R, b: R) => (b.rating || 0) - (a.rating || 0));
      else if (s === "near") { const here = C[(me() && company(me().id)?.district) || "Dhaka"] || C.Dhaka, dist = (m: R) => ((C[m.district]?.[0] || 0) - here[0]) ** 2 + ((C[m.district]?.[1] || 0) - here[1]) ** 2; out.sort((a: R, b: R) => dist(a) - dist(b)); }
      else if (s === "recent") out.sort((a: R, b: R) => String(b.created).localeCompare(String(a.created)) || b.id - a.id);
      else out.sort((a: R, b: R) => rank(b) - rank(a) || b.id - a.id);
      return out;
    }
    case "GET /api/machines/:id": {
      const { raw, u, owner } = visibleMachine(id);
      const m = shape(raw, owner), types: R = { Active: "active", Confirmed: "reserved" };
      const calendar = [...all("requests", r => r.machine_id === id && !["Rejected", "Cancelled", "Completed"].includes(r.status)).map((r: R) => ({ start: r.start, end: r.end, type: types[r.status] || "pending" })), ...all("blocks", x => x.machine_id === id).map((x: R) => ({ ...x, type: x.reason === "Maintenance" ? "maintenance" : "blocked" }))];
      return { ...m, owner, calendar, company: { ...byId("companies", m.company_id) }, maintenance: all("maintenance", x => x.machine_id === id), can_review: u ? all("requests", r => r.machine_id === id && r.renter_id === u.id && r.status === "Completed" && !find("reviews", v => v.request_id === r.id && v.author === u.id)).pop()?.id || null : null, saved: !!u && !!find("saved", s => s.user_id === u.id && s.machine_id === id) };
    }
    case "POST /api/machines": { const u = auth("provider"), m = machineData(b); const status = db.settings.require_approval === "1" ? "pending" : "approved", draft = !verified(u.id); return { id: insert("machines", { ...m, company_id: company(u.id).id, status, active: draft ? 0 : 1, removed: 0, util: null, created: now().replace("T", " ") }), status, draft }; }
    case "GET /api/machines/:id/reviews": { const { raw, u } = visibleMachine(id), target = full(raw).provider_id, sort = p.get("sort"); const recent = (a: R, b: R) => b.at.localeCompare(a.at) || b.id - a.id; const items = all("reviews", v => v.machine_id === id && v.target === target && !v.hidden).sort((a: R, b: R) => (sort === "high" ? b.rating - a.rating : sort === "low" ? a.rating - b.rating : 0) || recent(a, b)).map(({ author, ...v }: R) => ({ ...v, author_name: company(author).name, mine: !!u && author === u.id })); return { average: full(raw).rating, count: items.length, breakdown: [5, 4, 3, 2, 1].map(n => ({ stars: n, count: items.filter((r: R) => r.rating === n).length })), items }; }
    case "PUT /api/reviews/:id": { const v = ownReview(id); Object.assign(v, scoresOf(b), { body: String(b.body || "").slice(0, 1000), updated: now() }); return {}; }
    case "DELETE /api/reviews/:id": { ownReview(id); db.reviews = db.reviews.filter((v: R) => v.id !== id); return {}; }
    case "POST /api/chat": { const message = String(b.message || "").trim().slice(0, 500); if (!message) bad("Type a message"); const out = respond(message, b.lang, b.context, listed(), seed.industries, Object.keys(seed.coords)); insert("chat_logs", { query: redact(message), lang: out.lang, engine: out.engine, outcome: out.outcome, industry: out.context.industry || "", category: out.context.category || "", results: out.machines.length, at: now() }); if (db.chat_logs.length > 200) db.chat_logs.shift(); return out; }
    case "PUT /api/machines/:id": { auth("provider"); const m = mine(id), d = machineData(b); if (m.status === "rejected") d.status = "pending"; Object.assign(m, d); return { id }; }
    case "POST /api/machines/:id/toggle": { const u = auth("provider"), m = mine(id); if (!m.active && !verified(u.id)) bad("Your company must be verified before a listing can be published. " + WHY_VERIFY); m.active = m.active ? 0 : 1; return {}; }
    case "GET /api/my/machines": return machineRows(auth("provider").id).map((m: R) => shape(m, true)).reverse();
    case "POST /api/machines/:id/block": { auth("provider"); mine(id); const s = date_(b.start), e = date_(b.end); days(s, e); if (busy(id, s, e)) bad("These dates already have a booking or block"); insert("blocks", { machine_id: id, start: s, end: e, reason: b.reason === "Maintenance" ? "Maintenance" : "Personal use" }); return {}; }
    case "DELETE /api/blocks/:id": { auth("provider"); const x = byId("blocks", id) || bad("Not found"); mine(x.machine_id); db.blocks = db.blocks.filter((y: R) => y.id !== id); return {}; }
    case "POST /api/machines/:id/maintenance": { auth("provider"); const m = mine(id); need(b, "date", "description"); insert("maintenance", { machine_id: id, date: date_(b.date), description: b.description, cost: int(b.cost || 0, "cost") }); if (!m.last_service || b.date > m.last_service) m.last_service = b.date; return {}; }
    case "GET /api/assets": return machineRows(auth("provider").id).filter((m: R) => m.price > 0 && m.purchase_date).map(asset);
    case "PUT /api/assets/:id": { auth("provider"); const m = mine(id); const d = { price: int(b.cost, "price", 1), salvage: int(b.salvage, "salvage"), life_years: Number(b.life_years), purchase_date: date_(b.purchase_date), condition: b.condition || m.condition }; depreciation(d.price, d.salvage, d.life_years, d.purchase_date); Object.assign(m, d); return {}; }
    case "POST /api/price-suggestion": { auth("provider"); const v = ["annual_dep", "annual_maint", "rental_days", "power_day", "operator_day"].map(k => int(b[k] || 0, k)); if (v[2] <= 0) bad("Expected rental days must be positive"); const dep = Math.floor((v[0] + v[1]) / v[2]), base = dep + v[3] + v[4], daily = base + percent(base, Number(b.margin || 0)); return { daily, hourly: Math.floor(daily / 8), monthly: daily * 26 }; }
    case "POST /api/saved/:id": { const u = auth("renter"), had = find("saved", s => s.user_id === u.id && s.machine_id === id); if (had) db.saved.splice(db.saved.indexOf(had), 1); else db.saved.push({ user_id: u.id, machine_id: id }); return {}; }
    case "GET /api/saved": { const u = auth("renter"); return listed().filter((m: R) => find("saved", s => s.user_id === u.id && s.machine_id === m.id)); }
    case "POST /api/match": {
      const budget = b.budget ? int(b.budget, "budget") : 0, span = b.start && b.end ? days(b.start, b.end) : 1;
      return listed().map((m: R) => { let score = 0; const why: string[] = [], miss: string[] = []; m.estimate = m.per_day == null ? null : m.per_day * span; const f = (ok: any, n: number, y: string, no: string) => { if (ok) { score += n; why.push(y); } else miss.push(no); };
        if (b.category) f(m.category === b.category, 30, "Machine type matches", "Different machine type"); else if (b.industry) f(m.industry === b.industry, 30, "Industry matches", "Different industry");
        if (b.capacity) f(m.capacity >= Number(b.capacity), 20, "Meets your capacity requirement", "Capacity below requirement");
        if (b.location) f((m.district + " " + m.division).toLowerCase().includes(b.location.toLowerCase()), 15, "In your preferred location", "Outside preferred location");
        if (budget) f(m.estimate != null && m.estimate <= budget, 15, "Within your budget", "Above budget or profit share");
        if (b.start && b.end) f(!busy(m.id, b.start, b.end), 15, "Available on your dates", "Booked or blocked on your dates");
        if (m.rating) { score += Math.round(m.rating); why.push("Rated by past renters"); } return { ...m, score, why, miss }; }).filter((m: R) => m.score > 0).sort((a: R, b: R) => b.score - a.score).slice(0, 8);
    }
    case "POST /api/requests": {
      const u = auth("renter"); need(b, "machine_id", "start", "end", "mode", "usage", "location", "business", "contact", "phone"); const raw = byId("machines", b.machine_id); if (!raw || !live(raw)) bad("Machine not found");
      const m = full(raw), s = date_(b.start), e = date_(b.end), n = days(s, e);
      if (!m.fixed_on) bad("This machine is offered only as a production partnership. Submit a proposal instead");
      if (m.availability === "Currently Unavailable") bad("The owner has marked this machine as currently unavailable");
      if (s < today()) bad("Start date cannot be in the past"); if (n < m.min_days || n > m.max_days) bad(`Rental duration must be between: ${m.min_days}–${m.max_days}`); if (m.mode !== "both" && m.mode !== b.mode) bad("This usage option is not offered for this machine"); if (busy(m.id, s, e)) bad("The machine is not available on these dates");
      const digits = String(b.phone).replace(/\D/g, "").length; if (digits < 7 || digits > 15) bad("Enter a valid phone number (7 to 15 digits)");
      const r: R = { machine_id: m.id, renter_id: u.id, provider_id: m.provider_id, start: s, end: e, mode: b.mode, rent_type: "fixed", usage: b.usage, location: b.location, notes: b.notes || "", business: String(b.business).trim(), contact: String(b.contact).trim(), phone: String(b.phone).trim(), status: "Pending", proposal: null, profit: null, advance: 0, created: now().replace("T", " ") };
      const unit = b.unit || ["daily", "hourly", "monthly"].find(k => m[k]); if (!m[unit]) bad("This rate is not offered"); const h = int(b.hours || 8, "hours", 1); if (h > 24) bad("Enter a valid number: hours"); const units = unit === "hourly" ? n * h : unit === "monthly" ? Math.ceil(n / 30) : n; Object.assign(r, { unit, units, total: units * m[unit] });
      const rid = insert("requests", r), row = byId("requests", rid); event(row, "Pending", "Request sent"); tell(row, "New rental request received"); return { id: rid, code: reqCode(row) };
    }
    case "GET /api/requests": { const u = auth("provider", "renter"); return all("requests", r => r.renter_id === u.id || r.provider_id === u.id).map(listRequest).reverse(); }
    case "GET /api/requests/:id": { auth(); const r = getRequest(id), a = latest(id); if (a) a.terms = JSON.parse(a.terms); const of = (t: string) => all(t, x => x.request_id === id); return { ...listRequest(r), proposal: r.proposal ? JSON.parse(r.proposal) : null, agreement: a || null, events: of("events"), messages: of("messages").map((x: R) => ({ ...x, name: byId("users", x.sender).name })), payments: of("payments"), reviews: of("reviews").filter((v: R) => !v.hidden || v.author === me().id || me().role === "admin"), disputes: of("disputes"), provider_status: company(r.provider_id).status, renter_status: company(r.renter_id).status }; }
    case "POST /api/requests/:id/action": return action(id, b);
    case "POST /api/payments/:id/pay": { auth("renter"); const x = byId("payments", id) || bad("Not found"), r = getRequest(x.request_id), a = latest(r.id); if (!(a && a.provider_at && a.renter_at)) bad("Both parties must accept the agreement before payment"); if (x.due === "after_completion" && r.status !== "Completed") bad("The remaining balance is due after the work is finished"); if (x.status !== "Due") bad("This payment is not due"); if (x.due === "before_start") { if (r.status !== "Payment Pending") bad("This payment is not due"); if (busy(r.machine_id, r.start, r.end, r.id)) bad("The machine is not available on these dates"); } Object.assign(x, { status: "Paid", ref: "DEMO-" + Math.random().toString(16).slice(2, 12).toUpperCase(), method: b.method || "Demo", paid_at: now() }); tell(r, "A demo payment was recorded"); if (x.due === "before_start") event(r, "Confirmed", "Demo payment recorded"); return {}; }
    case "GET /api/payments": { const u = auth("provider", "renter"); return all("payments", x => { const r = byId("requests", x.request_id); return r.renter_id === u.id || r.provider_id === u.id; }).map((x: R) => ({ ...x, machine: byId("machines", byId("requests", x.request_id).machine_id).name })).reverse(); }
    case "GET /api/agreements": { const u = auth("provider", "renter"); return all("requests", r => (r.renter_id === u.id || r.provider_id === u.id) && latest(r.id)).map((r: R) => ({ ...latest(r.id), machine: byId("machines", r.machine_id).name, status: r.status })).reverse(); }
    case "GET /api/notifications": { const u = auth(); return all("notifications", n => n.user_id === u.id).reverse().slice(0, 100); }
    case "POST /api/notifications/read": { const u = auth(); db.notifications.forEach((n: R) => { if (n.user_id === u.id && (!b.id || n.id === b.id)) n.read = 1; }); return {}; }
    case "GET /api/reviews": { const u = auth(); return all("reviews", v => v.author === u.id || v.target === u.id).map((v: R) => ({ ...v, author_name: company(v.author).name, machine: byId("machines", v.machine_id).name })).reverse(); }
    case "GET /api/analytics": return analytics(p);
    case "GET /api/impact": return impact();
    case "GET /api/public": return { featured: listed().sort((a: R, b: R) => (b.rating || 0) - (a.rating || 0)).slice(0, 6), partners: all("companies", c => c.status === "Verified" && find("machines", m => m.company_id === c.id)).slice(0, 8), testimonials: all("reviews", v => !v.hidden && v.rating >= 4 && v.body).reverse().filter((v: R) => byId("users", v.author).role === "renter").slice(0, 3).map((v: R) => ({ ...v, name: company(v.author).name })), impact: impact() };
    case "GET /api/proposals": { const u = auth(); return all("proposals", x => u.role === "admin" || x.renter_id === u.id || x.provider_id === u.id).map(shapeProposal).reverse(); }
    case "GET /api/proposals/:id": { auth(); const x = getProposal(id); return { ...shapeProposal(x), events: all("proposal_events", e => e.proposal_id === id), machine_info: shape(byId("machines", x.machine_id)), renter_status: company(x.renter_id).status, provider_status: company(x.provider_id).status }; }
    case "POST /api/proposals": {
      const u = auth("renter"), raw = byId("machines", b.machine_id); if (!raw || !live(raw)) bad("Machine not found");
      if (!raw.partner_on) bad("This machine is not offered for production partnerships");
      if (raw.availability === "Currently Unavailable") bad("The owner has marked this machine as currently unavailable");
      const d = proposalData(b, raw), pid = insert("proposals", { ...d, machine_id: raw.id, renter_id: u.id, provider_id: full(raw).provider_id, status: "Pending Review", note: "", request_id: null, at: now(), updated: now() });
      const x = byId("proposals", pid); insert("proposal_events", { proposal_id: pid, status: "Pending Review", note: "Proposal submitted", actor: u.name, at: now() }); tellP(x, "New partnership proposal received", x.provider_id);
      return { id: pid, code: proposalCode(pid) };
    }
    case "POST /api/proposals/:id/action": return proposalAction(id, b);
    case "GET /api/overview": return overview(auth("provider", "renter"));
    case "GET /api/activity": return activity(auth(), Number(p.get("limit")) || 12);
    case "GET /api/utilization": return utilization(auth("provider").id);
    case "POST /api/machines/:id/availability": { auth("provider"); const m = mine(id); if (!AVAILABILITY.includes(b.availability)) bad("Choose the availability"); m.availability = b.availability; m.terms_updated = now().replace("T", " "); return {}; }
    case "POST /api/machines/:id/terms": {
      auth("provider"); const m = mine(id);
      if (b.availability !== undefined) { if (!AVAILABILITY.includes(b.availability)) bad("Choose the availability"); m.availability = b.availability; }
      if (b.daily !== undefined && b.daily !== "") { if (!m.fixed_on) bad("Fixed rental is not enabled for this machine"); m.daily = int(b.daily, "daily rate", 1); }
      if (b.min_days !== undefined && b.min_days !== "") { const n = int(b.min_days, "minimum days", 1); if (n > m.max_days) bad("Minimum duration cannot exceed maximum duration"); m.min_days = n; }
      if (b.partner_on !== undefined) { m.partner_on = yes(b.partner_on) ? 1 : 0; if (!m.partner_on && !m.fixed_on) bad("Enable fixed rental, production partnership or both"); if (m.partner_on && !m.share_model) m.share_model = "either"; }
      if (b.share_pct !== undefined && b.share_pct !== "" && m.partner_on) { const v = Number(b.share_pct); if (!(v > 0 && v < 100)) bad("Owner share must be between 0 and 100%"); m.share_pct = v; }
      m.terms_updated = now().replace("T", " "); return {};
    }
    case "DELETE /api/machines/:id": {
      auth("provider"); const m = mine(id);
      if (find("requests", r => r.machine_id === id && LIVE_RENT.includes(r.status))) bad("This machine has an approved or active rental. Mark it Currently Unavailable instead of removing it");
      db.requests.forEach((r: R) => { if (r.machine_id === id && OPEN_REQ.includes(r.status)) { event(r, "Rejected", "The owner removed this listing"); tell(r, "Your rental request was rejected"); } });
      db.proposals.forEach((x: R) => { if (x.machine_id === id && P_OPEN.includes(x.status)) { proposalEvent(x, "Rejected", "The owner removed this listing"); tellP(x, "Your partnership proposal was rejected"); } });
      Object.assign(m, { removed: 1, active: 0 }); return {};
    }
    case "GET /api/settings": { const u = auth(); return { name: u.name, phone: u.phone || "", email: u.email, role: u.role, prefs: prefsOf(u.id) }; }
    case "PUT /api/settings": {
      const u = auth(); need(b, "name"); const n = String(b.phone || "").replace(/\D/g, "").length; if (b.phone && (n < 7 || n > 15)) bad("Enter a valid phone number (7 to 15 digits)");
      Object.assign(u, { name: String(b.name).trim().slice(0, 120), phone: String(b.phone || "").trim() });
      db.prefs = db.prefs || {}; db.prefs[u.id] = Object.fromEntries(Object.keys(PREFS).map(k => [k, b.prefs && k in b.prefs ? !!b.prefs[k] : prefsOf(u.id)[k]])); return {};
    }
    case "GET /api/demo/accounts": return all("users").map((u: R) => ({ email: u.email, role: u.role, name: u.name, company: company(u.id)?.name || "MAKRON", status: company(u.id)?.status || "", main: Object.values(DEMO).includes(u.email) })).filter((x: R) => !byId("users", find("users", y => y.email === x.email).id).suspended);
    case "POST /api/demo/switch": { const email = DEMO[b.role] || String(b.email || ""), u = find("users", x => x.email === email) || bad("Demo account not found"); if (u.suspended) bad("This account is suspended"); db.session = u.id; return publicUser(u); }
    case "GET /api/admin": { auth("admin"); return { stats: impact(), users: all("users").map((u: R) => ({ ...u, company: company(u.id)?.name })), companies: all("companies").map((c: R) => ({ ...c, role: byId("users", c.user_id).role, documents: docsOf(c.user_id), checklist: checklist(c), required: requiredDocs(c), history: historyOf(c.id) })).sort((a: R, b: R) => QUEUE(a.status) - QUEUE(b.status) || a.id - b.id), machines: all("machines").map(full).reverse(), categories: all("categories"), requests: all("requests").map(listRequest).reverse(), agreements: all("agreements").reverse(), payments: all("payments").reverse(), reviews: all("reviews").map((v: R) => ({ ...v, author_name: company(v.author).name, author_role: byId("users", v.author).role, machine: byId("machines", v.machine_id).name })).reverse(), ratings: all("machines").map(full).filter((m: R) => m.review_count).sort((a: R, b: R) => a.rating - b.rating || b.review_count - a.review_count), chat: chatStats(), disputes: all("disputes").map((d: R) => ({ ...d, author_name: company(d.author).name })).reverse(), settings: { ...db.settings } }; }
    case "POST /api/admin": {
      auth("admin"); const a = b.action;
      if (a === "suspend") { const u = byId("users", b.id); if (u.role !== "admin") u.suspended = u.suspended ? 0 : 1; }
      else if (a === "verify") verifyDecision(b);
      else if (a === "company") {
        const c = byId("companies", b.id) || bad("Not found"), s = b.status, note = String(b.note || "").trim(); let checks = "";
        if (s === "Under Review") { if (c.status !== "Pending") bad("Only a pending request can be taken under review"); }
        else if (s === "Verified") { if (c.status !== "Under Review") bad("Start the review before approving"); const done = Array.isArray(b.checks) ? b.checks : []; if (checklist(c).some(k => !done.includes(k))) bad("Confirm every item on the checklist before approving"); const m = missingDocs(c, ["Accepted"]); if (m.length) bad("Accept each required document before approving: " + m.join(", ")); checks = checklist(c).join(","); }
        else if (s === "Rejected") { if (!["Pending", "Under Review", "Verified"].includes(c.status)) bad("This company has no request to reject"); if (!note) bad("Give a reason so the company can correct it"); }
        else bad("Invalid value");
        Object.assign(c, { status: s, review_note: note, reviewed_at: now() }); history(c.id, s, note, checks); notify(c.user_id, "Your company verification status changed", "/profile"); }
      else if (a === "document") { const f = find("files", x => x.id === b.id && x.kind === "doc"), note = String(b.note || "").trim(); if (!f || !["Accepted", "Rejected"].includes(b.status)) bad("Invalid value"); if (b.status === "Rejected" && !note) bad("Give a reason so the company can correct it"); if (company(f.owner).status !== "Under Review") bad("Start the review before deciding on documents"); Object.assign(f, { review: b.status, note }); notify(f.owner, "A verification document was reviewed", "/profile"); }
      else if (a === "hide_review" || a === "restore_review") { const v = byId("reviews", b.id) || bad("Not found"), why = String(b.reason || "").trim(); if (a === "hide_review" && !why) bad("Give a reason for hiding the review"); Object.assign(v, { hidden: a === "hide_review" ? 1 : 0, hidden_reason: a === "hide_review" ? why : "" }); notify(v.author, "An administrator changed the visibility of your review", "/dash/reviews"); }
      else if (a === "machine") { const m = byId("machines", b.id); m.status = b.status; notify(full(m).provider_id, "Your machine listing status changed", "/machines/" + m.id); }
      else if (a === "add_category") { need(b, "industry", "name"); if (!find("categories", c => c.industry === b.industry && c.name === b.name)) insert("categories", { industry: b.industry, name: b.name }); }
      else if (a === "delete_category") { const c = byId("categories", b.id); if (find("machines", m => m.industry === c.industry && m.category === c.name)) bad("This category is used by a listing"); db.categories = db.categories.filter((x: R) => x !== c); }
      else if (a === "delete_review") db.reviews = db.reviews.filter((v: R) => v.id !== b.id);
      else if (a === "dispute") { const d = byId("disputes", b.id); need(b, "status", "resolution"); Object.assign(d, { status: b.status, resolution: b.resolution, refund: b.refund || "Not decided" }); const r = byId("requests", d.request_id); if (b.cancel_booking && BLOCKING.includes(r.status)) { db.payments.forEach((x: R) => { if (x.request_id === r.id && x.status !== "Paid") x.status = "Void"; }); event(r, "Cancelled", "Cancelled by administrator"); } [r.renter_id, r.provider_id].forEach(i => notify(i, "A dispute was updated", "/requests/" + r.id)); }
      else if (a === "settings") ["require_approval", "cancellation_policy", "contact_email"].forEach(k => { if (k in b) db.settings[k] = String(b[k]); });
      else bad("Unknown action");
      return {};
    }
  }
  return bad("Not found");
}

export async function handle(url: string, method = "GET", data?: R) {
  load(); const [path, qs] = url.split("?"); const before = JSON.stringify(db);
  try { const out = route(method, path, new URLSearchParams(qs), data ? JSON.parse(JSON.stringify(data)) : {}); if (method !== "GET") persist(); return JSON.parse(JSON.stringify(out ?? null)); }
  catch (e) { db = JSON.parse(before); throw e; }
}

/* documents */
function pdf(title: string, subtitle: string, rows: [string, any?][]) {
  const clean = (s: string) => s.replace(/৳/g, "BDT ").replace(/[–—]/g, "-").replace(/[^\x20-\x7e]/g, "?").replace(/[\\()]/g, "\\$&");
  const lines: [string, number][] = [["MAKRON", 20], ["Shared Power. Greater Possibilities.", 10], [title, 15], [subtitle, 9], ["", 8]];
  rows.forEach(([k, v]) => { if (v === undefined) { lines.push(["", 6], [k, 13]); return; } const text = k + ": " + (v || "-"); (String(text).match(/.{1,92}(\s|$)|.{1,92}/g) || []).forEach(l => lines.push([l, 10])); });
  const pages: string[] = []; let y = 800, s = "";
  lines.forEach(([l, size]) => { if (y < 50) { pages.push(s); s = ""; y = 800; } s += `BT /F1 ${size} Tf 50 ${y} Td (${clean(l)}) Tj ET\n`; y -= size + 6; }); pages.push(s);
  const obj = ["<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}]>>`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  pages.forEach((c, i) => obj.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${c.length}>>stream\n${c}endstream`));
  let out = "%PDF-1.4\n"; const at = obj.map((o, i) => { const n = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return n; }); const x = out.length;
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size ${obj.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new Blob([out], { type: "application/pdf" });
}
const bdt = (p: number) => "BDT " + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 });
export function documentFor(url: string): { name: string; blob: Blob } {
  load(); auth(); const id = Number((url.match(/\/(\d+)\//) || [])[1]);
  if (url.includes("agreements")) {
    getRequest(id); const a = latest(id) || bad("No agreement yet"), t = JSON.parse(a.terms), co = (c: R): [string, any][] => [["Company", c.name], ["Address", c.address + ", " + c.district], ["Contact", c.contact + ", " + c.phone], ["Registration / Trade licence", (c.reg_no || "-") + " / " + (c.license_no || "-")]];
    return { name: `MAKRON-agreement-${id}-v${a.version}.pdf`, blob: pdf("Machine Rental Agreement", `Request #${id}, version ${a.version}. Demonstration document; not legal advice.`, [["Provider"], ...co(t.provider), ["Renter"], ...co(t.renter), ["Rental"], ["Machine", t.machine], ["Machine ID", t.machine_id], ["Period", `${t.start} to ${t.end} (${t.days} days)`], ["Usage", t.mode === "onsite" ? "At provider's factory" : "At renter's factory"], ["Location", t.location], ["Payment"], ["Method", t.payment_method], ...(t.rent_type === "fixed" ? [["Rental charge", bdt(t.total)], ["Advance before start", bdt(t.advance)], ["Remaining after work", bdt(t.remaining)]] : [["Provider share", t.share_pct + "%"], ["Calculation method", t.profit_method], ["Payment date", t.payment_date], ["Advance", bdt(t.advance)], ["Reporting", t.reporting]]) as [string, any][], ["Responsibilities and conditions"], ["Transportation", t.transport], ["Operator", t.operator], ["Maintenance", t.maintenance], ["Damage", t.damage], ["Return", t.return], ["Cancellation", t.cancellation], ["Additional", t.additional], ["Acceptance"], ["Provider accepted", a.provider_at || "Not yet"], ["Renter accepted", a.renter_at || "Not yet"]]) };
  }
  const x = byId("payments", id); if (!x || x.status !== "Paid") bad("Not found"); const r = getRequest(x.request_id);
  return { name: `MAKRON-receipt-${x.ref}.pdf`, blob: pdf("DEMO PAYMENT RECEIPT", "DEMO PAYMENT - No real money was charged.", [["Transaction reference", x.ref], ["Amount", bdt(x.amount)], ["Type", x.kind.replace("_", " ")], ["Method", x.method + " (simulated)"], ["Date", x.paid_at], ["Request", "#" + r.id], ["Payer", company(r.renter_id).name], ["Payee", company(r.provider_id).name]]) };
}
