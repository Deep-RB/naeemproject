// Tests for the simulated data layer (web/src/demo). Run with: npm test
// The layer is bundled for Node and exercised through the same handle() calls the interface makes.
import * as esbuild from "esbuild";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const { outputFiles } = await esbuild.build({ entryPoints: [join(root, "web/src/demo/server.ts")], bundle: true, write: false, format: "esm", platform: "node", logLevel: "error" });
const demo = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].text).toString("base64"));

const call = (url, method = "GET", body) => demo.handle(url, method, body);
const as = role => call("/api/demo/switch", "POST", { role });
const fails = async (p, text) => { await assert.rejects(p, e => (text ? e.message.includes(text) : true) || assert.fail(`expected "${text}", got "${e.message}"`)); };
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const fresh = () => { store.clear(); demo.resetDemo(); };

test("money rules: percent, schedule, share calculations", () => {
  assert.equal(demo.percent(1000, 40), 400);
  assert.deepEqual(demo.schedule("fixed", "onsite", 2600000).map(x => x[1]), [1040000, 1560000]);
  assert.deepEqual(demo.schedule("fixed", "offsite", 2600000).map(x => x[1]), [2600000]);
  const p = { revenue: 48000000, raw: 18000000, labour: 6000000, power: 3000000, other: 2000000, model: "profit", pct: 25 };
  assert.deepEqual(demo.shares(p), { costs: 29000000, profit: 19000000, owner_share: 4750000 });
  assert.equal(demo.shares({ ...p, revenue: 36000000, raw: 0, labour: 0, power: 0, other: 0, model: "revenue", pct: 22 }).owner_share, 7920000);
  assert.equal(demo.shares({ ...p, revenue: 1000, model: "profit" }).owner_share, 0, "a loss never produces a negative owner share");
});

test("catalogue: at least 12 public listings with photos, search and filters", async () => {
  fresh();
  const list = await call("/api/machines");
  assert.ok(list.length >= 12, `only ${list.length} listings`);
  for (const name of ["CNC Milling Machine (3-Axis VMC)", "CNC Turning Lathe Center", "Hydraulic CNC Press Brake (160-Ton)", "Precision Surface Grinding Machine", "Industrial Injection Moulding Machine (250-Ton)", "CNC Fiber Laser Cutting Machine"])
    assert.ok(list.some(m => m.name === name), name);
  assert.ok(list.filter(m => m.image).length >= 12, "listings carry an equipment photo path");
  assert.ok((await call("/api/machines?q=cnc")).every(m => /cnc/i.test(JSON.stringify(m))));
  assert.ok((await call("/api/machines?access=partner")).every(m => m.partner_on));
  assert.ok((await call("/api/machines?availability=Limited%20Availability")).every(m => m.availability === "Limited Availability"));
  const low = await call("/api/machines?sort=low"); assert.ok(low.every((m, i) => !i || low[i - 1].per_day <= m.per_day || !m.per_day));
  assert.equal(list.find(m => m.util != null), undefined, "utilization is private to the owner");
});

test("role switching keeps one shared data set", async () => {
  fresh();
  assert.equal((await as("provider")).email, "bengal@makron.demo");
  const mine = await call("/api/overview");
  assert.equal(mine.listed, 4);
  await as("renter"); const reqs = await call("/api/requests");
  assert.ok(reqs.some(r => r.code === "REQ-2026-101" && r.status === "Approved"));
  assert.ok(reqs.some(r => r.code === "REQ-2026-102" && r.status === "Pending"));
  await as("admin"); assert.equal((await call("/api/me")).role, "admin");
});

test("seed records match the specification", async () => {
  fresh(); await as("renter");
  const reqs = await call("/api/requests"); await as("provider"); reqs.push(...await call("/api/requests"));
  await as("admin"); const props = await call("/api/proposals");
  const r = code => reqs.find(x => x.code === code), p = code => props.find(x => x.code === code);
  assert.deepEqual([r("REQ-2026-101").machine, r("REQ-2026-101").total, r("REQ-2026-101").status, r("REQ-2026-101").start, r("REQ-2026-101").end], ["CNC Fiber Laser Cutting Machine", 2600000, "Approved", "2026-12-10", "2026-12-13"]);
  assert.deepEqual([r("REQ-2026-102").total, r("REQ-2026-102").status], [2100000, "Pending"]);
  assert.deepEqual([r("REQ-2026-103").total, r("REQ-2026-103").status, r("REQ-2026-103").renter], [1650000, "Under Review", "Buriganga Switchgear & Fabrication"]);
  assert.deepEqual([p("PRP-2026-201").owner_share, p("PRP-2026-201").status, p("PRP-2026-201").model], [4750000, "Negotiation", "profit"]);
  assert.deepEqual([p("PRP-2026-202").owner_share, p("PRP-2026-202").status, p("PRP-2026-202").model], [7920000, "Approved", "revenue"]);
  assert.deepEqual([p("PRP-2026-203").status, p("PRP-2026-203").pct, p("PRP-2026-203").model], ["Pending Review", 25, "profit"]);
  await as("provider");
  const util = await call("/api/utilization");
  assert.deepEqual(util.map(u => [u.name.split(" (")[0], u.util, u.idle]).slice(0, 4), [["CNC Milling Machine", 80, 20], ["CNC Turning Lathe Center", 45, 55], ["Hydraulic CNC Press Brake", 30, 70], ["Precision Surface Grinding Machine", 65, 35]]);
});

test("journey: renter sends a fixed rental request, provider approves, both sides see it", async () => {
  fresh(); await as("renter");
  const m = (await call("/api/machines?q=surface grinding"))[0];
  await fails(call("/api/requests", "POST", { machine_id: m.id, start: "2027-01-10", end: "2027-01-12", mode: "onsite", usage: "Die finishing", location: "Narayanganj", business: "Padma", contact: "Rafiq", phone: "12" }), "phone");
  const { id, code } = await call("/api/requests", "POST", { machine_id: m.id, start: "2027-01-10", end: "2027-01-12", mode: "onsite", usage: "Die finishing", location: "Narayanganj", business: "Padma Metal & Engineering SME", contact: "Rafiq Hasan", phone: "01711000000" });
  assert.match(code, /^REQ-\d{4}-\d{3}$/);
  await as("provider");
  const seen = (await call("/api/requests")).find(r => r.id === id); assert.equal(seen.status, "Pending");
  await call(`/api/requests/${id}/action`, "POST", { action: "accept" });
  await as("renter"); assert.equal((await call(`/api/requests/${id}`)).status, "Approved");
});

test("journey: production partnership proposal with live share, negotiation, revision and approval", async () => {
  fresh(); await as("renter");
  const m = (await call("/api/machines?access=partner")).find(x => x.provider === "Bengal Precision Works" && x.share_model !== "revenue");
  const base = { machine_id: m.id, business: "Padma Metal & Engineering SME", contact: "Rafiq Hasan", phone: "01711000000", location: "Narayanganj", project: "Gear housings", product: "Machined housings", description: "Batch run", quantity: 500, unit: "pieces", duration: "10 days", start: "2027-02-01", end: "2027-02-10", revenue: 10000000, raw: 4000000, labour: 1000000, power: 500000, other: 500000, model: "profit", pct: 25 };
  await fails(call("/api/proposals", "POST", { ...base, raw: 20000000 }), "no profit");
  const { id, code } = await call("/api/proposals", "POST", base);
  assert.match(code, /^PRP-\d{4}-\d{3}$/);
  assert.equal((await call(`/api/proposals/${id}`)).owner_share, 1000000);
  await as("provider");
  await fails(call(`/api/proposals/${id}/action`, "POST", { action: "negotiate" }), "Explain");
  await call(`/api/proposals/${id}/action`, "POST", { action: "negotiate", note: "Please raise the share to 30%" });
  await as("renter");
  await call(`/api/proposals/${id}/action`, "POST", { action: "revise", pct: 30 });
  let p = await call(`/api/proposals/${id}`); assert.deepEqual([p.status, p.owner_share], ["Pending Review", 1200000]);
  await as("provider"); await call(`/api/proposals/${id}/action`, "POST", { action: "accept" });
  p = await call(`/api/proposals/${id}`); assert.equal(p.status, "Approved"); assert.ok(p.request_id);
  assert.deepEqual(p.events.map(e => e.status), ["Pending Review", "Negotiation", "Pending Review", "Approved"]);
});

test("journey: provider lists a machine, adjusts terms and availability", async () => {
  fresh(); await as("provider");
  await fails(call("/api/machines", "POST", { name: "Test" }), "required");
  const before = (await call("/api/utilization"))[0];
  await call(`/api/machines/${before.id}/terms`, "POST", { daily: 400000, availability: "Limited Availability", partner_on: true, share_pct: 28 });
  const after = (await call("/api/utilization"))[0];
  assert.deepEqual([after.daily, after.availability, after.partner_on, after.share_pct], [400000, "Limited Availability", 1, 28]);
  await call(`/api/machines/${before.id}/availability`, "POST", { availability: "Currently Unavailable" });
  await as("renter");
  await fails(call("/api/requests", "POST", { machine_id: before.id, start: "2027-03-01", end: "2027-03-02", mode: "onsite", usage: "x", location: "Dhaka", business: "Padma", contact: "R", phone: "01711000000" }), "unavailable");
});

test("journey: admin verification decisions with confirmation rules", async () => {
  fresh(); await as("admin");
  const queue = (await call("/api/admin?tab=companies")).companies || (await call("/api/admin")).companies;
  assert.ok(queue, "admin companies list");
  const pending = queue.find(c => c.status === "Pending");
  await fails(call("/api/admin", "POST", { action: "verify", id: pending.id, decision: "approve", checks: [] }), "checklist");
  await fails(call("/api/admin", "POST", { action: "verify", id: pending.id, decision: "info" }), "information");
  await call("/api/admin", "POST", { action: "verify", id: pending.id, decision: "info", note: "Upload a clearer trade licence" });
  const after = (await call("/api/admin")).companies.find(c => c.id === pending.id);
  assert.equal(after.status, "Additional Information Requested");
});

test("settings: preferences persist and silence notifications", async () => {
  fresh(); await as("provider");
  const s = await call("/api/settings");
  await call("/api/settings", "PUT", { name: s.name, phone: s.phone, prefs: { ...s.prefs, notify_requests: false } });
  assert.equal((await call("/api/settings")).prefs.notify_requests, false);
  const unread = (await call("/api/me")).unread;
  await as("renter");
  const m = (await call("/api/machines?q=surface grinding"))[0];
  await call("/api/requests", "POST", { machine_id: m.id, start: "2027-01-20", end: "2027-01-21", mode: "onsite", usage: "x", location: "Dhaka", business: "Padma", contact: "R", phone: "01711000000" });
  await as("provider"); assert.equal((await call("/api/me")).unread, unread);
});

let failed = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log("ok   " + name); }
  catch (e) { failed++; console.log("FAIL " + name + "\n     " + e.message.slice(0, 400)); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
