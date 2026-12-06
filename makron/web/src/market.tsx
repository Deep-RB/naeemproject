import React, { useState } from "react";
import { t, num, money, date, today, api, asset, useApp, useLoad, Load, Link, go, Empty, Badge, Form, Fields, useRun, toPaisa, Table, fileUrl, Rating, Stars, Verified, Any } from "./lib";
import { MachineReviews, VerifyNotice } from "./trust";
import CREDITS from "../public/images/equipment/credits.csv";

const ART: Any = { "Garments & Textile": "M12 40c10-20 30 20 40 0M12 28c10-20 30 20 40 0M12 52c10-20 30 20 40 0", "Steel & Re-rolling (Rod)": "M10 22h44M10 42h44M22 22a10 10 0 100 20M42 22a10 10 0 100 20",
  Cement: "M16 52h32l-4-26H20zM24 26l4-12h8l4 12", Pharmaceuticals: "M20 44l24-24a8.5 8.5 0 0112 12L32 56a8.5 8.5 0 01-12-12zM30 34l12 12", "Food & Agro-processing": "M32 56V20M32 32c-14 0-16-12-16-16 12 0 16 8 16 16zm0 12c14 0 16-12 16-16-12 0-16 8-16 16z",
  "Pulp & Paper": "M18 10h20l10 10v34H18zM38 10v10h10M25 32h16M25 42h16", Construction: "M10 54h44M18 54V14h6v40M24 18h28M24 14l28 4M46 18v12M42 30h8v8h-8z", Plastics: "M26 10h12v8l6 8v28H20V26l6-8zM20 36h24", Other: "M32 20a12 12 0 100 24 12 12 0 000-24zM32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M21 43l-6 6" };
export const Art = ({ industry }: Any) => <svg viewBox="0 0 64 64" aria-hidden="true"><path d={ART[industry] || ART.Other} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const Photo = ({ m, id }: Any) => {
  const pic = id || m.photos?.[0], url = pic ? fileUrl(pic) : m.image ? asset(m.image) : "";
  const [broken, setBroken] = useState("");
  // Fall back to the illustration when there is no photo or it cannot be loaded
  return url && broken !== url ? <img className="photo" src={url} alt={m.name} loading="lazy" decoding="async" onError={() => setBroken(url)} /> : <div className="photo art"><Art industry={m.industry} /><small>{t("Illustration, no photo yet")}</small></div>;
};

/* Credit for the bundled machine photographs, read from images/equipment/credits.csv. */
const csvRows = (s: string) => { const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; } else cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); } return rows; };
const credits: Record<string, string[]> = Object.fromEntries(csvRows(CREDITS).slice(1).filter(r => r[0]).map(r => [r[0], r]));
export function PhotoCredit({ image }: Any) {
  const c = credits[String(image || "").split("/").pop() as string]; if (!c) return null;
  const [, page, author, licence] = c;
  if (!/^https:\/\//.test(page)) return <small className="photo-credit">{t("Photo supplied by the project owner; source not verified.")}</small>;
  return <small className="photo-credit">{t("Photo")}: {author} · {licence} · <a href={page} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>. {t("Shows the same type of machine, not necessarily this exact model.")}</small>;
}

export function rate(m: Any) {
  if (!m.fixed_on && m.partner_on) return <>{t("Partnership only")} · {num(m.share_pct)}%</>;
  if (m.rent_type === "profit") return <>{t("Profit share")} · {num(m.share_pct)}%</>;
  const u = ["daily", "hourly", "monthly"].find(k => m[k])!;
  return <>{money(m[u])} <small>/ {t(u === "daily" ? "day" : u === "hourly" ? "hour" : "month")}</small></>;
}
export const modeText = (m: string) => t(m === "onsite" ? "On-site (provider's factory)" : m === "offsite" ? "Off-site (renter's factory)" : "On-site or off-site");
const AVAIL: Any = { Available: "ok", "Limited Availability": "mid", "Currently Unavailable": "no" };
export function Card({ m, extra }: Any) {
  const { me } = useApp(); const [saved, setSaved] = useState<boolean | null>(null); const [busy, run] = useRun();
  const on = saved ?? !!m.saved;
  return <article className="card machine"><Link to={"/machines/" + m.id} className="machine-link" aria-label={m.name}><Photo m={m} /></Link>
    <div className="pad"><div className="row between"><small>{t(m.group || m.industry)}</small>{m.verification === "Verified" && <Verified status="Verified" />}</div>
      <h3><Link to={"/machines/" + m.id}>{m.name}</Link></h3>
      <p className="muted">{m.provider} · {m.place || t(m.district)}</p>
      <p className="muted">{[m.brand, m.capacity_text || `${num(m.capacity)} ${m.capacity_unit}`].filter(Boolean).join(" · ")}</p>
      <p><Rating average={m.rating} count={m.review_count} /></p>
      <p className="row tags"><span className={"avail " + (AVAIL[m.availability] || "ok")}>{t(m.availability || "Available")}</span>{m.fixed_on ? <span className="tag">{t("Fixed rental")}</span> : null}{m.partner_on ? <span className="tag partner">{t("Partnership")}</span> : null}</p>
      <div className="price">{m.per_day ? <>{money(m.per_day)} <small>/ {t("day")}</small></> : rate(m)}</div>{extra}
      <div className="row card-actions"><Link className="btn ghost sm" to={"/machines/" + m.id}>{t("View Details")}</Link>
        {me?.role === "renter" && <button type="button" className="btn ghost sm" aria-pressed={on} disabled={busy} onClick={async () => { if (await run(() => api("/api/saved/" + m.id, "POST", {}), on ? "Removed from Saved" : "Saved")) setSaved(!on); }}>{t(on ? "★ Saved" : "☆ Save")}</button>}</div></div></article>;
}
export const Grid = ({ list, empty = "No machines match your search" }: Any) => list.length ? <div className="grid">{list.map((m: Any) => <Card key={m.id} m={m} />)}</div> : <Empty text={empty} />;

const opts = (meta: Any, industry?: string) => meta.categories.filter((c: Any) => !industry || c.industry === industry).map((c: Any) => c.name);
export const CONDITIONS = ["Excellent", "Good", "Fair", "Needs service"];

export function Explore({ query, embedded = false }: Any) {
  const { meta, me } = useApp();
  const [f, set] = useState<Any>(() => ({ sort: "recommended", ...Object.fromEntries(query) }));
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as Any).toString();
  const res = useLoad("/api/machines?" + qs), saved = useLoad(me?.role === "renter" ? "/api/saved" : "/api/meta");
  const savedIds = new Set(me?.role === "renter" && Array.isArray(saved.data) ? saved.data.map((m: Any) => m.id) : []);
  const body = <><div className="split explore"><aside className="card pad"><Fields v={f} set={set} fields={[["q", "Search name, maker, model, place"], ["group", "Category", "select", meta.groups], ["location", "City or district"], ["availability", "Availability", "select", meta.availability], ["access", "Access model", "select", [["fixed", "Fixed rental"], ["partner", "Production partnership"]]],
      ["min", "Minimum price per day (BDT)", "number"], ["max", "Maximum price per day (BDT)", "number"], ["industry", "Industry", "select", meta.industries], ["category", "Machine Type", "select", [...new Set(opts(meta, f.industry))]], ["capacity", "Minimum capacity", "number"],
      ["condition", "Condition", "select", CONDITIONS], ["mode", "On-site / Off-site", "select", [["onsite", "On-site"], ["offsite", "Off-site"]]], ["start", "Available from", "date"], ["end", "Available to", "date"],
      ["sort", "Sort by", "select", [["recommended", "Recommended"], ["low", "Price: Low to High"], ["high", "Price: High to Low"], ["recent", "Recently Added"], ["near", "Nearest Location"], ["rating", "Highest Rated"]]]]} />
      <button className="btn ghost" onClick={() => set({ sort: "recommended" })}>{t("Clear filters")}</button></aside>
      <div><Load q={res}>{d => <><p className="muted note" aria-live="polite">{num(d.length)} {t(d.length === 1 ? "machine" : "machines")}{f.sort === "near" ? " · " + t("Nearest uses approximate district centres, based on your company district.") : ""}</p><Grid list={d.map((m: Any) => ({ ...m, saved: savedIds.has(m.id) }))} /></>}</Load></div></div></>;
  if (embedded) return body;
  return <section className="wrap"><div className="row between"><h1>{t("Explore Machines")}</h1><div className="row"><Link className="btn ghost sm" to="/match">{t("Smart Machine Matching")}</Link><Link className="btn ghost sm" to="/map">{t("Nearby Factory Finder")}</Link></div></div>{body}</section>;
}

function Calendar({ items }: Any) {
  const [off, set] = useState(0); const now = new Date(); const first = new Date(now.getFullYear(), now.getMonth() + off, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const order = ["active", "reserved", "maintenance", "blocked", "pending"];
  return <div><div className="row between"><button className="btn ghost sm" aria-label={t("Previous month")} onClick={() => set(off - 1)}>‹</button><b>{new Intl.DateTimeFormat(t("en-GB"), { month: "long", year: "numeric" }).format(first)}</b><button className="btn ghost sm" aria-label={t("Next month")} onClick={() => set(off + 1)}>›</button></div>
    <div className="cal">{Array.from({ length: first.getDay() }, (_, i) => <span key={"b" + i} />)}
      {Array.from({ length: days }, (_, i) => { const d = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
        const hit = order.find(k => items.some((x: Any) => x.type === k && x.start <= d && d <= x.end)) || "free";
        return <span key={d} className={"d " + hit} title={t(hit)}>{num(i + 1)}</span>; })}</div>
    <div className="legend">{["free", ...order].map(k => <span key={k}><i className={"d " + k} />{t(k)}</span>)}</div></div>;
}

/* The two ways to use a machine, side by side; an action that is not offered is disabled with the reason. */
function AccessPanels({ m }: Any) {
  const { me } = useApp(); const off = m.availability === "Currently Unavailable";
  const who = !me ? "login" : me.role !== "renter" ? "role" : "";
  const fixedWhy = !m.fixed_on ? "The owner offers this machine only as a production partnership." : off ? "The owner has marked this machine as currently unavailable." : who === "role" ? "Only renter accounts can send rental requests." : "";
  const partWhy = !m.partner_on ? "The owner has not opened this machine for production partnerships." : off ? "The owner has marked this machine as currently unavailable." : who === "role" ? "Only renter accounts can submit proposals." : "";
  const unit = ["daily", "hourly", "monthly"].find(k => m[k]);
  const go_ = (to: string) => who === "login" ? <Link className="btn block" to="/login">{t("Log in as a renter to continue")}</Link> : null;
  return <>
    <div className={"card pad access" + (m.fixed_on ? "" : " disabled")}><h2>{t("Fixed Rental")}</h2><p className="muted">{t("Pay a set price for the days you use the machine.")}</p>
      {m.fixed_on ? <><div className="price big">{money(m[unit!])} <small>/ {t(unit === "daily" ? "day" : unit === "hourly" ? "hour" : "month")}</small></div>
        <dl><div><dt>{t("Pricing unit")}</dt><dd>{t(unit === "daily" ? "Per day" : unit === "hourly" ? "Per hour" : "Per month")}</dd></div><div><dt>{t("Minimum duration")}</dt><dd>{num(m.min_days)} {t(m.min_days === 1 ? "day" : "days")}</dd></div><div><dt>{t("Availability")}</dt><dd><span className={"avail " + (AVAIL[m.availability] || "ok")}>{t(m.availability)}</span></dd></div><div><dt>{t("Usage")}</dt><dd>{modeText(m.mode)}</dd></div></dl></> : null}
      {fixedWhy ? <><button className="btn block" disabled>{t("Request Fixed Rental")}</button><p className="muted note">{t(fixedWhy)}</p></> : go_("rent") || <Link className="btn block" to={`/machines/${m.id}/rent`}>{t("Request Fixed Rental")}</Link>}</div>
    <div className={"card pad access" + (m.partner_on ? "" : " disabled")}><h2>{t("Production Partnership")}</h2><p className="muted">{t("No fixed fee: propose a production project and share its revenue or profit with the owner.")}</p>
      <dl><div><dt>{t("Partnership availability")}</dt><dd>{t(m.partner_on ? "Open to proposals" : "Not offered")}</dd></div>{m.partner_on ? <><div><dt>{t("Sharing model")}</dt><dd>{t(m.share_model === "revenue" ? "Revenue share" : m.share_model === "profit" ? "Profit share" : "Revenue or profit share")}</dd></div><div><dt>{t("Owner's preferred share")}</dt><dd>{num(m.share_pct)}%</dd></div></> : null}</dl>
      {partWhy ? <><button className="btn block" disabled>{t("Submit Proposal")}</button><p className="muted note">{t(partWhy)}</p></> : go_("propose") || <Link className="btn block" to={`/machines/${m.id}/propose`}>{t("Submit Proposal")}</Link>}</div>
    <details className="more"><summary>{t("Fixed rental or production partnership?")}</summary><div><p>{t("Fixed rental: you pay the owner a set price per day, whatever you produce. Good when you know the job and the budget.")}</p><p>{t("Production partnership: you pay no fixed rent. You submit a production plan and the owner receives an agreed share of the project's revenue or profit. Good when cash is tight or demand is uncertain.")}</p><p className="muted note">{t("Both are simulated in this prototype: no reservation, contract or payment is made.")}</p></div></details>
  </>;
}

export function Machine({ id }: Any) {
  const res = useLoad("/api/machines/" + id); const [busy, run] = useRun(); const { me } = useApp(); const [pic, setPic] = useState<number>();
  return <section className="wrap"><Load q={res}>{m => <>
    <div className="row between"><div><small>{t(m.group)} · {t(m.industry)} · {t(m.category)}</small><h1>{m.name}</h1><p className="muted">{m.provider} · {m.place}, {t(m.division)}</p><p className="row"><Verified status={m.verification} /><button type="button" className="link tight" onClick={() => document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" })}><Rating average={m.rating} count={m.review_count} /></button></p></div>
      {me?.role === "renter" && <button className="btn ghost" disabled={busy} onClick={async () => { await run(() => api("/api/saved/" + m.id, "POST", {}), ""); res.reload(); }}>{t(m.saved ? "★ Saved" : "☆ Save")}</button>}
      {m.owner && me.role === "provider" && <Link to={"/owner/add-equipment?edit=" + m.id} className="btn">{t("Edit listing")}</Link>}</div>
    {m.owner && me.role === "provider" && (m.verification !== "Verified" ? <VerifyNotice /> : !m.active && <p className="banner">{t("This listing is hidden. Publish it under My Machines.")}</p>)}
    <div className="split rev machine-page"><div className="stack">
      <div className="card photo-card"><Photo m={m} id={pic} />{!(pic || m.photos?.[0]) && m.image && <PhotoCredit image={m.image} />}{m.photos.length > 1 && <div className="thumbs">{m.photos.map((p: number) => <button key={p} onClick={() => setPic(p)}><img src={fileUrl(p)} alt="" /></button>)}</div>}</div>
      <div className="card pad"><h2>{t("Machine Specifications")}</h2><p>{m.description}</p>{m.specs && !String(m.description).includes(m.specs) && <p className="muted">{m.specs}</p>}<dl>{[["Manufacturer", m.brand], ["Model", m.model], ["Manufacturing Year", m.year], ["Machine Function", m.function], ["Production Capacity", m.capacity_text || num(m.capacity) + " " + m.capacity_unit], ["Location", m.place], ["Condition", t(m.condition)], ["Last Service", date(m.last_service)],
        ["Power Consumption", m.power], ["Operator Availability", m.operator], ["Safety Certification", m.safety], ["Inspection Information", m.inspection], ["Operating Requirements", m.requirements], ["Rental Duration", `${num(m.min_days)}–${num(m.max_days)} ${t("days")}`]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></div>
      <div className="card pad"><h2>{t("Maintenance History")}</h2><Table head={["Date", "Description"]} rows={m.maintenance.map((x: Any) => [date(x.date), x.description])} /></div>
      <div className="card pad"><h2>{t("Rental Conditions")}</h2><dl>{[["Agreement Duration", m.agreement_duration], ["Operator Responsibility", m.t_operator], ["Transportation Responsibility", m.t_transport], ["Maintenance Responsibility", m.t_maintenance], ["Damage Responsibility", m.t_damage], ["Machine Return Responsibility", m.t_return],
        ...(m.rent_type === "profit" ? [["Profit Calculation Method", m.profit_method], ["Payment Date", m.payment_date], ["Advance Payment", money(m.profit_advance)], ["Reporting Requirements", m.reporting]] : [])].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></div>
      <MachineReviews id={m.id} canReview={m.can_review} changed={res.reload} />
    </div><div className="stack">
      <AccessPanels m={m} />
      <div className="card pad"><h2>{t("Availability Calendar")}</h2><Calendar items={m.calendar} /></div>
      <div className="card pad"><h2>{t("Provider Profile")}</h2><h3>{m.company.name}</h3><Verified status={m.company.status} /> {!!m.company.sample && <Badge v="Sample company" />}<p>{m.company.description}</p></div>
    </div></div></>}</Load></section>;
}

export function Match() {
  const { meta, me, toast } = useApp(); const [v, set] = useState<Any>({ location: me?.company?.district }); const [out, setOut] = useState<Any>(null);
  return <section className="wrap"><h1>{t("Smart Machine Matching")}</h1><p className="muted">{t("A transparent rule-based score, not AI: type 30, capacity 20, location 15, budget 15, dates 15, rating up to 5.")}</p>
    <form className="card pad" onSubmit={async e => { e.preventDefault(); try { setOut(await api("/api/match", "POST", { ...v, budget: toPaisa(v.budget || "") })); } catch (x: Any) { toast(x.message, true); } }}>
      <Fields v={v} set={set} fields={[["industry", "Required Industry", "select*", meta.industries], ["category", "Machine Type", "select", opts(meta, v.industry)], ["capacity", "Production Capacity", "number"], ["location", "Location"], ["budget", "Total budget (BDT)", "money"], ["start", "Start Date", "date"], ["end", "End Date", "date"]]} />
      <button className="btn">{t("Find matches")}</button></form>
    {out && (out.length ? <div className="grid">{out.map((m: Any) => <Card key={m.id} m={m} extra={<div className="match"><b>{num(m.score)}/100</b><p>✓ {m.why.map(t).join(" · ")}</p>{!!m.miss.length && <p className="muted">✕ {m.miss.map(t).join(" · ")}</p>}</div>} />)}</div> : <Empty text="No machines match your search" />)}</section>;
}

export function MapPage() {
  const res = useLoad("/api/machines"), geo = useLoad("/api/districts"); const [s, set] = useState(""); const [sel, setSel] = useState("");
  return <section className="wrap"><h1>{t("Nearby Factory Finder")}</h1><p className="banner">{t("DEMO MAP: sample factories at approximate district positions. No live GPS data.")}</p>
    <input aria-label={t("City or district")} placeholder={t("Search city, district or division")} value={s} onChange={e => { set(e.target.value); setSel(""); }} />
    <Load q={res}>{ms => <Load q={geo}>{g => {
      const hit = ms.filter((m: Any) => (m.district + " " + m.division).toLowerCase().includes(s.toLowerCase()));
      const places = [...new Set<string>(hit.map((m: Any) => m.district))].filter(p => g[p]);
      return <div className="split rev"><div><Grid list={sel ? hit.filter((m: Any) => m.district === sel) : hit} /></div>
        <div className="card pad"><svg viewBox="0 0 440 480" className="map" role="group" aria-label={t("Demo map")}>
          {places.map(p => { const x = (g[p][1] - 88.2) * 105 + 20, y = (26.1 - g[p][0]) * 122 + 20, n = hit.filter((m: Any) => m.district === p).length;
            return <g key={p} tabIndex={0} role="button" onClick={() => setSel(sel === p ? "" : p)} onKeyDown={e => e.key === "Enter" && setSel(sel === p ? "" : p)} className={sel === p ? "on" : ""}><circle cx={x} cy={y} r={10 + n * 2} /><text x={x} y={y + 4} textAnchor="middle" className="n">{num(n)}</text><text x={x} y={y + 28 + n} textAnchor="middle">{t(p)}</text></g>; })}
        </svg><p className="muted">{t("Select a circle to see machines in that district.")}</p></div></div>; }}</Load>}</Load></section>;
}
