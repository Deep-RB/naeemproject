import React, { useState } from "react";
import { t, num, money, date, today, api, upload, useApp, useLoad, Load, Link, go, Empty, Badge, Form, Fields, useRun, toPaisa, Table, Stats, Bars, More, Doc, FileLink, fileUrl, Verified, Any } from "./lib";
import { CONDITIONS, Explore } from "./market";
import { companyFields, REQUIREMENTS, CAAB_HELP } from "./public";
import { Verification, VerifyNotice, Review } from "./trust";
import { OwnerOverview, MyEquipment, AddEquipment, OwnerRequests, OwnerProposals, Utilization } from "./owner";
import { SmeOverview, SavedEquipment, MyRequests, SmeProposals } from "./sme";
import { CompanySummary, Settings, PROFILE_EXTRA } from "./settings";
import { RoleSwitch } from "./ui";


const Requests = ({ list }: Any) => <Table empty="No rental requests yet" head={["Request", "Machine", "Company", "Dates", "Charge", "Status"]} rows={list.map((r: Any) => [<Link to={"/requests/" + r.id}>{r.code}</Link>, r.machine, <Company r={r} />, <>{date(r.start)} – {date(r.end)}</>, r.rent_type === "profit" && !r.total ? t("Profit share") : money(r.total), <Badge v={r.status} />])} />;
const Company = ({ r }: Any) => { const { me } = useApp(); return <>{me.role === "provider" ? r.renter : r.provider}</>; };

function Depreciation() {
  const q = useLoad("/api/assets"); const [sel, setSel] = useState(0);
  return <Load q={q}>{list => { if (!list.length) return <Empty text="You have not listed a machine yet" to="/owner/add-equipment" cta="Add Equipment" />; const a = list.find((x: Any) => x.id === sel) || list[0];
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
    {out && <><Stats items={[["Suggested daily rate", money(out.daily)], ["Suggested hourly rate", money(out.hourly), "Daily ÷ 8"], ["Suggested monthly rate", money(out.monthly), "Daily × 26"]]} /><Link className="btn ghost" to={"/owner/add-equipment?edit=" + a.id}>{t("Edit listing price")}</Link></>}</div>;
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
    <form className="card pad" onSubmit={e => { e.preventDefault(); run(async () => { await api("/api/company", "PUT", { ...v, requirements: r }); await refreshMe(); setSaved(x => x + 1); }); }}><h2>{t("Company Details")}</h2>{c.logo_id && <img className="logo-co" src={fileUrl(c.logo_id)} alt="" />}<Fields fields={[...companyFields(meta, v), ...PROFILE_EXTRA]} v={v} set={set} /><p className="muted note">{t(CAAB_HELP)}</p>
      <label><span>{t("Company Logo")}</span><input type="file" accept=".png,.jpg,.jpeg" onChange={async e => { const f = e.target.files?.[0]; if (f) await run(async () => { const id = await upload(f, "logo"); set((x: Any) => ({ ...x, logo_id: id })); }, "File uploaded"); }} /></label>
      {me.role === "renter" && <><h2>{t("Product and Production Requirements")}</h2><Fields fields={REQUIREMENTS} v={r} set={setR} /></>}<button className="btn" disabled={busy}>{t("Save changes")}</button></form></div>;
}
function RequestList({ active }: Any) { const q = useLoad("/api/requests"); return <Load q={q}>{r => <Requests list={active ? r.filter((x: Any) => ["Confirmed", "Active"].includes(x.status)) : r} />}</Load>; }
function Agreements() { const q = useLoad("/api/agreements"); return <Load q={q}>{l => <Table empty="No agreements yet" head={["Request", "Machine", "Version", "Provider", "Renter", ""]} rows={l.map((a: Any) => [<Link to={"/requests/" + a.request_id}>{a.code || "#" + a.request_id}</Link>, a.machine, num(a.version), t(a.provider_at ? "Accepted" : "Pending"), t(a.renter_at ? "Accepted" : "Pending"), <Doc className="btn ghost sm" href={`/api/agreements/${a.request_id}/pdf`}>PDF</Doc>])} />}</Load>; }
function AllPayments() { const q = useLoad("/api/payments"); return <Load q={q}>{l => <Payments list={l} reload={q.reload} />}</Load>; }

export const OWNER_NAV = [["overview", "Overview"], ["equipment", "My Equipment"], ["add-equipment", "Add Equipment"], ["requests", "Rental Requests"], ["proposals", "Partnership Proposals"], ["utilization", "Asset Utilization"], ["company-profile", "Company Profile"], ["settings", "Settings"]];
export const OWNER_MORE = [["active", "Active Rentals"], ["agreements", "Agreements"], ["payments", "Payments"], ["earnings", "Earnings"], ["depreciation", "Machine Depreciation"], ["maintenance", "Maintenance History"], ["analytics", "Analytics"], ["notifications", "Notifications"], ["reviews", "Reviews"]];
export const SME_NAV = [["overview", "Overview"], ["explore", "Explore Equipment"], ["saved", "Saved Equipment"], ["requests", "My Requests"], ["proposals", "Partnership Proposals"], ["profile", "Profile"], ["settings", "Settings"]];
export const SME_MORE = [["active", "Active Rentals"], ["agreements", "Agreements"], ["payments", "Payments"], ["notifications", "Notifications"], ["reviews", "Reviews"], ["/match", "Smart Machine Matching"]];
/* Old /dash links keep working: they map to the new workspace sections. */
export const fromDash = (role: string, tab: string) => (role === "provider" ? { "": "overview", machines: "equipment", add: "add-equipment", profile: "company-profile" } as Any : { "": "overview", browse: "explore", profile: "profile" } as Any)[tab] ?? tab;

export function Dashboard({ tab, query }: Any) {
  const { me } = useApp(); const p = me.role === "provider"; const nav = p ? OWNER_NAV : SME_NAV, more = p ? OWNER_MORE : SME_MORE;
  const edit = p && tab === "add-equipment" && query.get("edit");
  const title = edit ? "Edit Equipment" : ([...nav, ...more].find(n => n[0] === tab) || nav[0])[1];
  const profile = <div className="stack"><CompanySummary /><Profile /></div>;
  const views: Any = { overview: p ? <OwnerOverview /> : <SmeOverview />, settings: <Settings />, active: <RequestList active />, agreements: <Agreements />, payments: <AllPayments />, notifications: <Notifications />, reviews: <Reviews />,
    ...(p ? { equipment: <MyEquipment />, "add-equipment": <AddEquipment id={edit} />, requests: <OwnerRequests />, proposals: <OwnerProposals />, utilization: <Utilization />, "company-profile": profile, earnings: <Analytics earnings />, depreciation: <Depreciation />, maintenance: <Maintenance />, analytics: <Analytics /> }
      : { explore: <Explore embedded query={query} key={query.toString()} />, saved: <SavedEquipment />, requests: <MyRequests query={query} />, proposals: <SmeProposals />, profile }) };
  return <Shell base={p ? "/owner" : "/sme"} nav={nav} more={more} tab={views[tab] ? tab : "overview"} title={title} sub={<>{me.company.name} · {t(p ? "Equipment Owner / Provider" : "SME / Equipment Renter")}</>}>{views[tab] || views.overview}</Shell>;
}
export function Shell({ base, nav, more = [], tab, title, sub, children }: Any) {
  const href = (k: string) => k.startsWith("/") ? k : base + "/" + k, item = ([k, label]: Any) => <Link key={k} to={href(k)} className={k === tab ? "on" : ""} aria-current={k === tab ? "page" : undefined}>{t(label)}</Link>;
  return <div className="shell"><nav className="side" aria-label={t("Dashboard")}><div className="side-main">{nav.map(item)}</div>
    {!!more.length && <details className="side-more" open={more.some((n: Any) => n[0] === tab) || undefined}><summary>{t("More tools")}</summary><div>{more.map(item)}</div></details>}
    <div className="side-role"><RoleSwitch compact /></div></nav>
    <div className="content"><small>{sub}</small><h1>{t(title)}</h1>{children}</div></div>;
}
