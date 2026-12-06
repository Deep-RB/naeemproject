import React, { useState } from "react";
import { t, num, money, date, today, api, useApp, useLoad, Load, Link, go, Empty, Badge, Form, Fields, useRun, toPaisa, Table, fileUrl, Rating, Stars, Verified, Any } from "./lib";
import { MachineReviews, VerifyNotice } from "./trust";

const ART: Any = { "Garments & Textile": "M12 40c10-20 30 20 40 0M12 28c10-20 30 20 40 0M12 52c10-20 30 20 40 0", "Steel & Re-rolling (Rod)": "M10 22h44M10 42h44M22 22a10 10 0 100 20M42 22a10 10 0 100 20",
  Cement: "M16 52h32l-4-26H20zM24 26l4-12h8l4 12", Pharmaceuticals: "M20 44l24-24a8.5 8.5 0 0112 12L32 56a8.5 8.5 0 01-12-12zM30 34l12 12", "Food & Agro-processing": "M32 56V20M32 32c-14 0-16-12-16-16 12 0 16 8 16 16zm0 12c14 0 16-12 16-16-12 0-16 8-16 16z",
  "Pulp & Paper": "M18 10h20l10 10v34H18zM38 10v10h10M25 32h16M25 42h16", Construction: "M10 54h44M18 54V14h6v40M24 18h28M24 14l28 4M46 18v12M42 30h8v8h-8z", Plastics: "M26 10h12v8l6 8v28H20V26l6-8zM20 36h24", Other: "M32 20a12 12 0 100 24 12 12 0 000-24zM32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M21 43l-6 6" };
export const Art = ({ industry }: Any) => <svg viewBox="0 0 64 64" aria-hidden="true"><path d={ART[industry] || ART.Other} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export const Photo = ({ m, id }: Any) => {
  const pic = id || m.photos?.[0], url = pic ? fileUrl(pic) : "";
  const [broken, setBroken] = useState("");
  // Fall back to the illustration when there is no photo or it cannot be loaded
  return url && broken !== url ? <img className="photo" src={url} alt={m.name} loading="lazy" decoding="async" onError={() => setBroken(url)} /> : <div className="photo art"><Art industry={m.industry} /><small>{t("Illustration, no photo yet")}</small></div>;
};

export function rate(m: Any) {
  if (m.rent_type === "profit") return <>{t("Profit share")} · {num(m.share_pct)}%</>;
  const u = ["daily", "hourly", "monthly"].find(k => m[k])!;
  return <>{money(m[u])} <small>/ {t(u === "daily" ? "day" : u === "hourly" ? "hour" : "month")}</small></>;
}
export const modeText = (m: string) => t(m === "onsite" ? "On-site (provider's factory)" : m === "offsite" ? "Off-site (renter's factory)" : "On-site or off-site");
export function Card({ m, extra }: Any) {
  return <Link to={"/machines/" + m.id} className="card machine"><Photo m={m} />
    <div className="pad"><div className="row between"><small>{t(m.industry)}</small>{m.verification === "Verified" && <Verified status="Verified" />}</div>
      <h3>{m.name}</h3><p><Rating average={m.rating} count={m.review_count} /></p><p className="muted">{m.provider} · {t(m.district)}</p>
      <p className="muted">{num(m.capacity)} {m.capacity_unit} · {t(m.condition)}</p>
      <p className="muted">{t(m.available_today ? "Available today" : "Booked today")}</p>
      <div className="price">{rate(m)}</div>{extra}</div></Link>;
}
export const Grid = ({ list, empty = "No machines match your search" }: Any) => list.length ? <div className="grid">{list.map((m: Any) => <Card key={m.id} m={m} />)}</div> : <Empty text={empty} />;

const opts = (meta: Any, industry?: string) => meta.categories.filter((c: Any) => !industry || c.industry === industry).map((c: Any) => c.name);
export const CONDITIONS = ["Excellent", "Good", "Fair", "Needs service"];

export function Explore({ query }: Any) {
  const { meta } = useApp();
  const [f, set] = useState<Any>(() => ({ sort: "recent", ...Object.fromEntries(query) }));
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as Any).toString();
  const res = useLoad("/api/machines?" + qs);
  return <section className="wrap"><div className="row between"><h1>{t("Explore Machines")}</h1><div className="row"><Link className="btn ghost sm" to="/match">{t("Smart Machine Matching")}</Link><Link className="btn ghost sm" to="/map">{t("Nearby Factory Finder")}</Link></div></div>
    <div className="split"><aside className="card pad"><Fields v={f} set={set} fields={[["q", "Search"], ["industry", "Industry", "select", meta.industries], ["category", "Machine Type", "select", [...new Set(opts(meta, f.industry))]],
      ["location", "City or district"], ["min", "Minimum price per day (BDT)", "number"], ["max", "Maximum price per day (BDT)", "number"], ["capacity", "Minimum capacity", "number"],
      ["condition", "Condition", "select", CONDITIONS], ["mode", "On-site / Off-site", "select", [["onsite", "On-site"], ["offsite", "Off-site"]]], ["start", "Available from", "date"], ["end", "Available to", "date"],
      ["sort", "Sort by", "select", [["recent", "Recently Added"], ["low", "Lowest Price"], ["high", "Highest Price"], ["near", "Nearest Location"], ["rating", "Highest Rated"]]]]} />
      <button className="btn ghost" onClick={() => set({ sort: "recent" })}>{t("Clear filters")}</button></aside>
      <div><p className="muted note">{t("Nearest uses approximate district centres, based on your company district.")}</p><Load q={res}>{d => <Grid list={d} />}</Load></div></div></section>;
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

function RequestForm({ m }: Any) {
  const { me } = useApp();
  if (!me) return <><Link to="/login" className="btn block">{t("Log in to Request Rental")}</Link><p className="muted note">{t("New here?")} <Link to="/register">{t("Get Started")}</Link></p></>;
  if (me.role !== "renter") return <p className="muted">{t("Only machine renters can send rental requests.")}</p>;
  const units = ["daily", "hourly", "monthly"].filter(u => m[u]);
  return <><VerifyNotice /><Form submit="Request Rental" ok="Rental request sent" initial={{ mode: m.mode === "both" ? "" : m.mode, unit: units[0], hours: 8, location: me.company?.address }}
    fields={[["start", "Start Date", "date*"], ["end", "End Date", "date*"], ["mode", "On-site or Off-site", "select*", m.mode === "both" ? [["onsite", "On-site"], ["offsite", "Off-site"]] : [[m.mode, m.mode === "onsite" ? "On-site" : "Off-site"]]],
      ...(units.length ? [["unit", "Rate type", "select*", units.map(u => [u, u])]] : []), ...(units.includes("hourly") ? [["hours", "Hours per day (hourly rate)", "number"]] : []),
      ["usage", "Intended Usage", "area*"], ["location", "Usage Location", "text*"], ["notes", "Additional Requirements", "area"]]}
    onSubmit={async (v: Any) => { const r = await api("/api/requests", "POST", { ...v, machine_id: m.id }); go("/requests/" + r.id); }}>
    <p className="muted note">{t("Charge = rate × units. Monthly rates count each started 30-day block.")}</p></Form></>;
}

export function Machine({ id }: Any) {
  const res = useLoad("/api/machines/" + id); const [busy, run] = useRun(); const { me } = useApp(); const [pic, setPic] = useState<number>();
  return <section className="wrap"><Load q={res}>{m => <>
    <div className="row between"><div><small>{t(m.industry)} · {t(m.category)}</small><h1>{m.name}</h1><p className="muted">{m.provider} · {t(m.district)}, {t(m.division)}</p><p className="row"><Verified status={m.verification} /><button type="button" className="link tight" onClick={() => document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" })}><Rating average={m.rating} count={m.review_count} /></button></p></div>
      {me?.role === "renter" && <button className="btn ghost" disabled={busy} onClick={async () => { await run(() => api("/api/saved/" + m.id, "POST", {}), ""); res.reload(); }}>{t(m.saved ? "★ Saved" : "☆ Save")}</button>}
      {m.owner && me.role === "provider" && <Link to={"/dash/add?edit=" + m.id} className="btn">{t("Edit listing")}</Link>}</div>
    {m.owner && me.role === "provider" && (m.verification !== "Verified" ? <VerifyNotice /> : !m.active && <p className="banner">{t("This listing is hidden. Publish it under My Machines.")}</p>)}
    <div className="split rev machine-page"><div className="stack">
      <div className="card"><Photo m={m} id={pic} />{m.photos.length > 1 && <div className="thumbs">{m.photos.map((p: number) => <button key={p} onClick={() => setPic(p)}><img src={fileUrl(p)} alt="" /></button>)}</div>}</div>
      <div className="card pad"><h2>{t("Machine Specifications")}</h2><p>{m.description}</p><dl>{[["Brand", m.brand], ["Model", m.model], ["Manufacturing Year", m.year], ["Machine Function", m.function], ["Production Capacity", num(m.capacity) + " " + m.capacity_unit], ["Condition", t(m.condition)], ["Last Service", date(m.last_service)],
        ["Power Consumption", m.power], ["Operator Availability", m.operator], ["Safety Certification", m.safety], ["Inspection Information", m.inspection], ["Operating Requirements", m.requirements], ["Rental Duration", `${num(m.min_days)}–${num(m.max_days)} ${t("days")}`]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></div>
      <div className="card pad"><h2>{t("Maintenance History")}</h2><Table head={["Date", "Description"]} rows={m.maintenance.map((x: Any) => [date(x.date), x.description])} /></div>
      <div className="card pad"><h2>{t("Rental Conditions")}</h2><dl>{[["Agreement Duration", m.agreement_duration], ["Operator Responsibility", m.t_operator], ["Transportation Responsibility", m.t_transport], ["Maintenance Responsibility", m.t_maintenance], ["Damage Responsibility", m.t_damage], ["Machine Return Responsibility", m.t_return],
        ...(m.rent_type === "profit" ? [["Profit Calculation Method", m.profit_method], ["Payment Date", m.payment_date], ["Advance Payment", money(m.profit_advance)], ["Reporting Requirements", m.reporting]] : [])].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></div>
      <MachineReviews id={m.id} canReview={m.can_review} changed={res.reload} />
    </div><div className="stack">
      <div className="card pad"><div className="price big">{rate(m)}</div>{m.rent_type === "fixed" && <p className="muted">{["hourly", "daily", "monthly"].filter(u => m[u]).map(u => `${t(u)} ${money(m[u])}`).join(" · ")}</p>}<p>{modeText(m.mode)}</p>
        <p className="note">{m.rent_type === "profit" ? t("Profit share has its own agreed payment terms.") : t("On-site: 40% advance, 60% after work. Off-site: 100% of the rental charge before collection.")}</p><p><Rating average={m.rating} count={m.review_count} /></p><RequestForm m={m} /></div>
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
