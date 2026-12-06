import React, { useState } from "react";
import { t, num, money, date, today, api, upload, useApp, useLoad, Load, Link, go, Empty, Badge, Form, Fields, useRun, toPaisa, Table, Stats, Bars, More, Doc, FileLink, fileUrl, Verified, Any } from "./lib";
import { Grid, CONDITIONS, modeText } from "./market";
import { companyFields, REQUIREMENTS, CAAB_HELP } from "./public";
import { Verification, VerifyNotice, Review } from "./trust";

export const PROVIDER = [["", "Overview"], ["machines", "My Machines"], ["add", "Add New Machine"], ["requests", "Rental Requests"], ["active", "Active Rentals"], ["agreements", "Agreements"], ["payments", "Payments"], ["earnings", "Earnings"], ["depreciation", "Machine Depreciation"], ["maintenance", "Maintenance History"], ["analytics", "Analytics"], ["notifications", "Notifications"], ["reviews", "Reviews"], ["profile", "Profile Settings"]];
export const RENTER = [["", "Overview"], ["browse", "Browse Machines"], ["saved", "Saved Machines"], ["requests", "Rental Requests"], ["active", "Active Rentals"], ["agreements", "Agreements"], ["payments", "Payments"], ["notifications", "Notifications"], ["reviews", "Reviews"], ["profile", "Company Profile"]];

const Requests = ({ list }: Any) => <Table empty="No rental requests yet" head={["Request", "Machine", "Company", "Dates", "Charge", "Status"]} rows={list.map((r: Any) => [<Link to={"/requests/" + r.id}>#{r.id} {t("Open")}</Link>, r.machine, <Company r={r} />, <>{date(r.start)} – {date(r.end)}</>, r.rent_type === "profit" && !r.total ? t("Profit share") : money(r.total), <Badge v={r.status} />])} />;
const Company = ({ r }: Any) => { const { me } = useApp(); return <>{me.role === "provider" ? r.renter : r.provider}</>; };

function Listings() {
  const q = useLoad("/api/my/machines"); const [busy, run] = useRun();
  return <Load q={q}>{ms => <><VerifyNotice /><Table empty="You have not listed a machine yet" head={["Machine", "Listing", "Visibility", "Actions"]} rows={ms.map((m: Any) => [<Link to={"/machines/" + m.id}>{m.name}</Link>, <Badge v={m.status} />, t(m.active ? "Published" : "Hidden"),
    <div className="row"><Link className="btn ghost sm" to={"/dash/add?edit=" + m.id}>{t("Edit")}</Link><button className="btn ghost sm" disabled={busy} onClick={async () => { await run(() => api(`/api/machines/${m.id}/toggle`, "POST", {})); q.reload(); }}>{t(m.active ? "Hide" : "Publish")}</button></div>])} />
    {ms.map((m: Any) => <More key={m.id} title={t("Block dates") + ": " + m.name}><Blocks id={m.id} /></More>)}</>}</Load>;
}
function Blocks({ id }: Any) {
  const q = useLoad("/api/machines/" + id); const [, run] = useRun();
  return <><Form submit="Block dates" reset fields={[["start", "Start Date", "date*"], ["end", "End Date", "date*"], ["reason", "Reason", "select*", ["Maintenance", "Personal use"]]]} onSubmit={async (v: Any) => { await api(`/api/machines/${id}/block`, "POST", v); q.reload(); }} />
    <Load q={q}>{m => <Table head={["Dates", "Reason", ""]} rows={m.calendar.filter((c: Any) => c.id).map((c: Any) => [<>{date(c.start)} – {date(c.end)}</>, t(c.reason), <button className="btn ghost sm" onClick={async () => { await run(() => api("/api/blocks/" + c.id, "DELETE")); q.reload(); }}>{t("Remove")}</button>])} />}</Load></>;
}

const SECTIONS = (meta: Any, v: Any): [string, Any[]][] => [
  ["Machine Details", [["name", "Machine Name", "text*"], ["industry", "Industry", "select*", meta.industries], ["category", "Machine Category", "select*", meta.categories.filter((c: Any) => c.industry === v.industry).map((c: Any) => c.name)], ["brand", "Brand", "text*"], ["model", "Model", "text*"], ["year", "Manufacturing Year", "number*"],
    ["purchase_date", "Purchase Date", "date*"], ["price", "Original Purchase Price (BDT)", "money*"], ["salvage", "Estimated Salvage Value (BDT)", "money"], ["life_years", "Expected Useful Life (Years)", "number*"], ["description", "Machine Description", "area*"], ["function", "Machine Function"], ["capacity", "Production Capacity", "number*"], ["capacity_unit", "Capacity Unit", "text*"], ["condition", "Machine Condition", "select*", CONDITIONS], ["last_service", "Last Service Date", "date"],
    ["min_days", "Minimum Rental Duration (days)", "number*"], ["max_days", "Maximum Rental Duration (days)", "number*"], ["requirements", "Operating Requirements", "area"], ["power", "Power Consumption"], ["operator", "Operator Availability"], ["safety", "Safety Certification"], ["inspection", "Inspection Information"]]],
  ["Rental Price", [["mode", "Usage option", "select*", [["onsite", "On-site"], ["offsite", "Off-site"], ["both", "Both"]]], ["rent_type", "Agreement type", "select*", [["fixed", "Fixed Rent"], ["profit", "Profit Share"]]],
    ...(v.rent_type === "profit" ? [["share_pct", "Provider percentage (%)", "number*"], ["profit_method", "Profit Calculation Method", "area*"], ["payment_date", "Payment Date terms", "text*"], ["profit_advance", "Advance, if agreed (BDT)", "money"], ["reporting", "Reporting Requirements", "area*"]] : [["hourly", "Hourly rate (BDT)", "money"], ["daily", "Daily rate (BDT)", "money"], ["monthly", "Monthly rate (BDT)", "money"]])]],
  ["Agreement Terms", [["agreement_duration", "Agreement Duration", "text*"], ["t_operator", "Operator Responsibility", "text*"], ["t_transport", "Transportation Responsibility", "text*"], ["t_maintenance", "Maintenance Responsibility", "text*"], ["t_damage", "Damage Responsibility", "text*"], ["t_return", "Machine Return Responsibility", "text*"]]]];
const MONEY = ["price", "salvage", "hourly", "daily", "monthly", "profit_advance"];

function Editor({ id }: Any) {
  const q = useLoad(id ? "/api/machines/" + id : "/api/me");
  return <Load q={q}>{d => <EditorForm key={id || "new"} id={id} initial={id ? { ...d, ...Object.fromEntries(MONEY.map(k => [k, d[k] ? String(d[k] / 100) : ""])) } : { industry: d.company.industry, mode: "onsite", rent_type: "fixed", min_days: 1, max_days: 30, life_years: 10, photos: [] }} company={d.company} />}</Load>;
}
function EditorForm({ id, initial, company }: Any) {
  const { meta, me } = useApp(); const [v, set] = useState<Any>(initial); const [preview, setPreview] = useState(false); const [busy, run] = useRun(); const { toast } = useApp();
  const sections = SECTIONS(meta, v);
  const save = () => run(async () => {
    const out = { ...v }; MONEY.forEach(k => { out[k] = toPaisa(out[k] ?? ""); });
    const r = await api(id ? "/api/machines/" + id : "/api/machines", id ? "PUT" : "POST", out);
    if (r.draft) toast("Saved as a hidden draft. Publish it after your company is verified"); else if (r.status === "pending") toast("Submitted. An administrator must approve it before it appears in the marketplace"); go("/dash/machines");
  }, "Saved");
  if (preview) return <div className="stack"><h2>{t("Review and Publish")}</h2><div className="card pad"><h3>{t("Company Details")}</h3><p>{me.company.name} · {me.company.address}, {me.company.district} <Verified status={me.company.status} /></p></div>
    {sections.map(([title, fields]) => <div className="card pad" key={title}><h3>{t(title)}</h3><dl>{fields.map(([k, label, ty]: Any) => <div key={k}><dt>{t(label)}</dt><dd>{v[k] ? (ty.startsWith("money") ? "৳" + v[k] : k === "mode" ? modeText(v[k]) : t(String(v[k]))) : "—"}</dd></div>)}</dl></div>)}
    <div className="card pad"><h3>{t("Availability")}</h3><p>{t("Open on all dates after publishing, except dates you block under My Machines.")}</p></div>
    <div className="row"><button className="btn ghost" onClick={() => setPreview(false)}>{t("Edit")}</button><button className="btn" disabled={busy} onClick={save}>{t(id ? "Save changes" : me.company.status === "Verified" ? "Publish" : "Save as draft")}</button></div></div>;
  return <form className="stack" onSubmit={e => { e.preventDefault(); setPreview(true); scrollTo(0, 0); }}><VerifyNotice />{sections.map(([title, fields]) => <div className="card pad" key={title}><h2>{t(title)}</h2><Fields fields={fields} v={v} set={set} /></div>)}
    <div className="card pad"><h2>{t("Machine Photos")}</h2><input type="file" multiple accept=".png,.jpg,.jpeg" aria-label={t("Machine Photos")} onChange={async e => { const files = Array.from(e.target.files || []).slice(0, 6); await run(async () => { const ids = []; for (const f of files) ids.push(await upload(f, "photo")); set((x: Any) => ({ ...x, photos: ids })); }, "Photos uploaded"); }} />
      <div className="thumbs">{(v.photos || []).map((p: number) => <img key={p} src={fileUrl(p)} alt="" />)}</div></div>
    <button className="btn">{t("Preview")}</button></form>;
}

function Depreciation() {
  const q = useLoad("/api/assets"); const [sel, setSel] = useState(0);
  return <Load q={q}>{list => { if (!list.length) return <Empty text="You have not listed a machine yet" to="/dash/add" cta="Add New Machine" />; const a = list.find((x: Any) => x.id === sel) || list[0];
    return <div className="stack"><select aria-label={t("Machine")} value={a.id} onChange={e => setSel(Number(e.target.value))}>{list.map((x: Any) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <p className="banner">{t("Straight-line accounting book value. It is not the market value or a guaranteed resale price.")}</p>
      <Stats items={[["Original Purchase Price", money(a.cost)], ["Annual Depreciation", money(a.annual)], ["Monthly Depreciation", money(a.monthly)], ["Accumulated Depreciation", money(a.accumulated)], ["Estimated Book Value", money(a.book_value)], ["Remaining Useful Life", `${num(Math.floor(a.remaining_months / 12))} ${t("years")} ${num(a.remaining_months % 12)} ${t("months")}`], ["Machine Age", `${num(Math.floor(a.age_months / 12))} ${t("years")} ${num(a.age_months % 12)} ${t("months")}`], ["Maintenance Expenses", money(a.maintenance_total)]]} />
      <div className="card pad"><h2>{t("Asset Value History")}</h2><p className="muted">{t("Faded rows are projections.")}</p><ul className="bars">{a.history.map((h: Any) => <li key={h.year} className={h.past ? "" : "future"}><span>{h.year}</span><div><i style={{ width: 100 * h.book / a.cost + "%" }} /></div><b>{money(h.book)}</b></li>)}</ul></div>
      <More title="Update asset information"><Form key={a.id} submit="Save" fields={[["cost", "Original Purchase Price (BDT)", "money*"], ["purchase_date", "Purchase Date", "date*"], ["life_years", "Expected Useful Life (Years)", "number*"], ["salvage", "Estimated Salvage Value (BDT)", "money*"], ["condition", "Current Machine Condition", "select*", CONDITIONS]]}
        initial={{ cost: String(a.cost / 100), salvage: String(a.salvage / 100), life_years: a.life_years, purchase_date: a.purchase_date, condition: a.condition }} onSubmit={async (v: Any) => { await api("/api/assets/" + a.id, "PUT", v); q.reload(); }} /></More>
      <Suggest key={"s" + a.id} a={a} /></div>; }}</Load>;
}
function Suggest({ a }: Any) {
  const [out, setOut] = useState<Any>(null);
  return <div className="card pad"><h2>{t("Rental Price Suggestion")}</h2><p className="muted">{t("An estimate, not a mandatory market price. You decide the rate on your listing.")}</p>
    <Form submit="Calculate estimate" ok="" initial={{ annual_dep: String((a.remaining_months ? a.annual : 0) / 100), annual_maint: String(a.maintenance_year / 100), rental_days: 150, power_day: "0", operator_day: "0", margin: 20 }}
      fields={[["annual_dep", "Annual depreciation (BDT)", "money*"], ["annual_maint", "Annual maintenance cost (BDT)", "money*"], ["rental_days", "Expected rented days per year", "number*"], ["power_day", "Electricity / operating cost per day (BDT)", "money*"], ["operator_day", "Operator cost per day (BDT)", "money*"], ["margin", "Desired profit margin (%)", "number*"]]}
      onSubmit={async (v: Any) => setOut(await api("/api/price-suggestion", "POST", v))} />
    {out && <><Stats items={[["Suggested daily rate", money(out.daily)], ["Suggested hourly rate", money(out.hourly), "Daily ÷ 8"], ["Suggested monthly rate", money(out.monthly), "Daily × 26"]]} /><Link className="btn ghost" to={"/dash/add?edit=" + a.id}>{t("Edit listing price")}</Link></>}</div>;
}
function Maintenance() {
  const q = useLoad("/api/assets");
  return <Load q={q}>{list => !list.length ? <Empty text="You have not listed a machine yet" /> : <div className="stack"><div className="card pad"><h2>{t("Add service record")}</h2><Form submit="Add record" reset fields={[["machine", "Machine", "select*", list.map((a: Any) => [a.id, a.name])], ["date", "Date", "date*"], ["description", "Description", "text*"], ["cost", "Cost (BDT)", "money*"]]} onSubmit={async (v: Any) => { await api(`/api/machines/${v.machine}/maintenance`, "POST", v); q.reload(); }} /></div>
    <Table head={["Date", "Machine", "Description", "Cost"]} rows={list.flatMap((a: Any) => a.log.map((x: Any) => ({ ...x, name: a.name }))).sort((x: Any, y: Any) => y.date.localeCompare(x.date)).map((x: Any) => [date(x.date), x.name, x.description, money(x.cost)])} /></div>}</Load>;
}
function Analytics({ earnings }: Any) {
  const [f, set] = useState<Any>({ from: "", to: today() });
  const q = useLoad("/api/analytics?" + new URLSearchParams(Object.entries(f).filter(([, v]) => v) as Any));
  return <><div className="card pad"><Fields v={f} set={set} fields={[["from", "From", "date"], ["to", "To", "date"]]} /></div><Load q={q}>{d => <div className="stack">
    <p className="muted">{t("Measurement period")}: {date(d.from)} – {date(d.to)}. {t("Assumes 8 hours per day; blocked days are excluded from available time.")}</p>
    <Stats items={[["Rental Earnings", money(d.earnings), "Demo payments received in the period"], ["Maintenance Costs", money(d.maintenance)], ...(earnings ? [] : [["Total Registered Machines", num(d.machines)], ["Available Machines", num(d.available)], ["Rented Machines", num(d.rented)], ["Booked Hours", num(d.booked_hours)], ["Idle Hours", num(d.idle_hours)], ["Utilization Rate", num(d.utilization) + "%"]] as Any)]} />
    <div className="card pad"><h2>{t("Monthly Revenue")}</h2><Bars data={d.monthly} fmt={money} /></div>
    {!earnings && <div className="card pad"><h2>{t("Utilization by machine (%)")}</h2><Bars data={d.per_machine} /></div>}</div>}</Load></>;
}
export function Payments({ list, reload }: Any) {
  const { me } = useApp(); const [open, setOpen] = useState(0); const [method, setMethod] = useState("Demo bKash"); const [busy, run] = useRun();
  const sum = (s: string) => list.filter((p: Any) => p.status === s).reduce((a: number, p: Any) => a + p.amount, 0);
  return <><p className="banner">{t("DEMO PAYMENT — No real money will be charged.")}</p><Stats items={[["Paid (demo)", money(sum("Paid"))], ["Due now", money(sum("Due"))], ["Due after work", money(sum("Scheduled"))]]} />
    <Table empty="No payments yet. They appear after both parties accept an agreement." head={["Request", "Type", "Amount", "Status", "Reference", ""]} rows={list.map((p: Any) => [<Link to={"/requests/" + p.request_id}>#{p.request_id} {p.machine || ""}</Link>, t(p.kind), money(p.amount), <Badge v={p.status} />, p.ref || "—",
      p.status === "Paid" ? <Doc className="btn ghost sm" href={`/api/receipts/${p.id}/pdf`}>{t("Download receipt")}</Doc> : p.status === "Due" && me.role === "renter" ? (open === p.id ?
        <div className="row"><select aria-label={t("Method")} value={method} onChange={e => setMethod(e.target.value)}>{["Demo bKash", "Demo Nagad", "Demo Bank Transfer", "Demo Card"].map(m => <option key={m} value={m}>{t(m)}</option>)}</select><button className="btn sm" disabled={busy} onClick={async () => { await run(() => api(`/api/payments/${p.id}/pay`, "POST", { method }), "Demo payment recorded"); setOpen(0); reload(); }}>{t("Record demo payment")} {money(p.amount)}</button><button className="btn ghost sm" onClick={() => setOpen(0)}>{t("Close")}</button></div>
        : <button className="btn sm" onClick={() => setOpen(p.id)}>{t("Pay (demo)")}</button>) : "—"])} /></>;
}
function Notifications() {
  const q = useLoad("/api/notifications"); const [, run] = useRun();
  const read = async (id?: number) => { await run(() => api("/api/notifications/read", "POST", { id }), ""); q.reload(); };
  return <Load q={q}>{list => !list.length ? <Empty text="No notifications yet" /> : <><button className="btn ghost sm" onClick={() => read()}>{t("Mark all as read")}</button><ul className="list">{list.map((n: Any) => <li key={n.id} className={"card pad row between" + (n.read ? "" : " unread")}><a href={"#" + n.link} onClick={() => read(n.id)}>{t(n.text)}</a><small>{date(n.at)} · {t(n.read ? "Read" : "Unread")}</small></li>)}</ul></>}</Load>;
}
function Reviews() {
  const q = useLoad("/api/reviews"); const { me } = useApp();
  return <Load q={q}>{l => !l.length ? <Empty text="No reviews yet" /> : <div className="stack">{[["Written by you", l.filter((r: Any) => r.author === me.id)], ["About you", l.filter((r: Any) => r.author !== me.id)]].map(([title, list]: Any) => !!list.length && <div className="card pad" key={title}><h2>{t(title)}</h2>
    {list.map((r: Any) => <Review key={r.id} r={r} mine={r.author === me.id} changed={q.reload} title={<><Link to={"/machines/" + r.machine_id}>{r.machine}</Link>{r.author !== me.id && " · " + r.author_name}</>} />)}</div>)}</div>}</Load>;
}
export function Profile() {
  const { me, meta, refreshMe } = useApp(); const c = me.company; const [v, set] = useState<Any>(c); const [r, setR] = useState<Any>(() => JSON.parse(c.requirements || "{}")); const [busy, run] = useRun(); const [code, setCode] = useState(""); const [saved, setSaved] = useState(0);
  return <div className="stack"><div className="card pad row between"><div><h2>{c.name}</h2><Verified status={c.status} /></div><div><b>{me.email}</b><br /><Badge v={me.contact_verified ? "Contact verified" : "Contact not verified"} /></div></div>
    {!me.contact_verified && <div className="card pad"><h2>{t("Email / Phone Verification")}</h2><p className="banner">{t("DEMO: no email or SMS is sent. The code is shown on screen.")}</p><button className="btn ghost" onClick={() => run(async () => setCode((await api("/api/verify/send", "POST", {})).demo_code), "")}>{t("Get code")}</button>{code && <p><code>{code}</code></p>}
      <Form submit="Verify" fields={[["code", "Verification code", "text*"]]} onSubmit={async (x: Any) => { await api("/api/verify/confirm", "POST", x); await refreshMe(); }} /></div>}
    <Verification key={saved + c.status} />
    <form className="card pad" onSubmit={e => { e.preventDefault(); run(async () => { await api("/api/company", "PUT", { ...v, requirements: r }); await refreshMe(); setSaved(x => x + 1); }); }}><h2>{t("Company Details")}</h2>{c.logo_id && <img className="logo-co" src={fileUrl(c.logo_id)} alt="" />}<Fields fields={companyFields(meta, v)} v={v} set={set} /><p className="muted note">{t(CAAB_HELP)}</p>
      <label><span>{t("Company Logo")}</span><input type="file" accept=".png,.jpg,.jpeg" onChange={async e => { const f = e.target.files?.[0]; if (f) await run(async () => { const id = await upload(f, "logo"); set((x: Any) => ({ ...x, logo_id: id })); }, "File uploaded"); }} /></label>
      {me.role === "renter" && <><h2>{t("Product and Production Requirements")}</h2><Fields fields={REQUIREMENTS} v={r} set={setR} /></>}<button className="btn" disabled={busy}>{t("Save changes")}</button></form></div>;
}
function Overview() {
  const { me } = useApp(); const q = useLoad("/api/requests"), p = useLoad("/api/payments");
  return <Load q={q}>{r => <Load q={p}>{pay => <div className="stack"><VerifyNotice /><Stats items={[["Open requests", num(r.filter((x: Any) => ["Pending", "Under Review", "Negotiation", "Accepted", "Payment Pending"].includes(x.status)).length)], ["Active Rentals", num(r.filter((x: Any) => x.status === "Active").length)], ["Completed Rentals", num(r.filter((x: Any) => x.status === "Completed").length)], [me.role === "provider" ? "Total earnings (demo)" : "Total paid (demo)", money(pay.filter((x: Any) => x.status === "Paid").reduce((a: number, x: Any) => a + x.amount, 0))]]} />
    <div className="row">{me.role === "provider" ? <Link className="btn" to="/dash/add">{t("Add New Machine")}</Link> : <><Link className="btn" to="/explore">{t("Browse Machines")}</Link><Link className="btn ghost" to="/match">{t("Smart Machine Matching")}</Link></>}</div>
    <h2>{t("Recent requests")}</h2><Requests list={r.slice(0, 6)} /></div>}</Load>}</Load>;
}
function RequestList({ active }: Any) { const q = useLoad("/api/requests"); return <Load q={q}>{r => <Requests list={active ? r.filter((x: Any) => ["Confirmed", "Active"].includes(x.status)) : r} />}</Load>; }
function Agreements() { const q = useLoad("/api/agreements"); return <Load q={q}>{l => <Table empty="No agreements yet" head={["Request", "Machine", "Version", "Provider", "Renter", ""]} rows={l.map((a: Any) => [<Link to={"/requests/" + a.request_id}>#{a.request_id}</Link>, a.machine, num(a.version), t(a.provider_at ? "Accepted" : "Pending"), t(a.renter_at ? "Accepted" : "Pending"), <Doc className="btn ghost sm" href={`/api/agreements/${a.request_id}/pdf`}>PDF</Doc>])} />}</Load>; }
function AllPayments() { const q = useLoad("/api/payments"); return <Load q={q}>{l => <Payments list={l} reload={q.reload} />}</Load>; }
function Saved() { const q = useLoad("/api/saved"); return <Load q={q}>{l => <Grid list={l} empty="No saved machines yet" />}</Load>; }

export function Dashboard({ tab, query }: Any) {
  const { me } = useApp(); const p = me.role === "provider"; const nav = p ? PROVIDER : RENTER;
  const title = (nav.find(n => n[0] === tab) || nav[0])[1];
  const views: Any = { "": <Overview />, requests: <RequestList />, active: <RequestList active />, agreements: <Agreements />, payments: <AllPayments />, notifications: <Notifications />, reviews: <Reviews />, profile: <Profile />,
    ...(p ? { machines: <Listings />, add: <Editor id={query.get("edit")} />, earnings: <Analytics earnings />, depreciation: <Depreciation />, maintenance: <Maintenance />, analytics: <Analytics /> } : { saved: <Saved /> }) };
  return <Shell base="/dash" nav={nav.map(n => n[0] === "browse" ? ["../explore", n[1]] : n)} tab={tab} title={title} sub={me.company.name}>{views[tab] || views[""]}</Shell>;
}
export function Shell({ base, nav, tab, title, sub, children }: Any) {
  return <div className="shell"><nav className="side" aria-label={t("Dashboard")}>{nav.map(([k, label]: Any) => <Link key={k} to={k.startsWith("..") ? k.slice(2) : base + (k ? "/" + k : "")} className={k === tab ? "on" : ""}>{t(label)}</Link>)}</nav><div className="content"><small>{sub}</small><h1>{t(title)}</h1>{children}</div></div>;
}
