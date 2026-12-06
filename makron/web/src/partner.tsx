/* Renter flows on a machine: fixed rental request and production partnership proposal; plus the proposal detail page. */
import React, { useState } from "react";
import { t, num, money, date, today, api, toPaisa, useApp, useLoad, Load, Link, Fields, useRun, Badge, Any } from "./lib";
import { modeText } from "./market";
import { Notice, Thumb, Tracker, shareText, duration, Avail, placeOf } from "./ui";
import { ShareExplainer, ProposalActions } from "./owner";

const nDays = (a: string, b: string) => a && b && b >= a ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1 : 0;
const company = (me: Any) => ({ business: me.company?.name || "", contact: me.company?.contact || me.name || "", phone: me.company?.phone || me.phone || "", location: placeOf(me.company?.city, me.company?.district) || me.company?.address || "" });
function gate(me: Any, m: Any, kind: string) {
  if (!me) return <div className="card pad"><p>{t("Sign in with the Renter Demo to continue.")}</p><Link className="btn" to="/login">{t("Login")}</Link></div>;
  if (me.role !== "renter") return <div className="card pad"><p>{t("Only renter accounts can send rental requests or partnership proposals.")}</p><Link className="btn ghost" to={"/machines/" + m.id}>{t("Back to the machine")}</Link></div>;
  const why = kind === "rent" ? (!m.fixed_on ? "This machine is offered only as a production partnership." : "") : (!m.partner_on ? "The owner has not opened this machine for production partnerships." : "");
  const off = m.availability === "Currently Unavailable" ? "The owner has marked this machine as currently unavailable." : "";
  if (why || off) return <div className="card pad"><p>{t(why || off)}</p><Link className="btn ghost" to={"/machines/" + m.id}>{t("Back to the machine")}</Link></div>;
  return null;
}
const Header = ({ m, title, lead }: Any) => <div className="flow-head"><Thumb m={m} big /><div><small><Link to={"/machines/" + m.id}>← {m.name}</Link></small><h1>{t(title)}</h1><p className="muted">{t(lead)}</p><p className="row"><span>{m.provider} · {m.place}</span><Avail v={m.availability} /></p></div></div>;

/* ---------- 6.5 Fixed rental request ---------- */
export function RentForm({ id }: Any) {
  const q = useLoad("/api/machines/" + id); const { me } = useApp();
  return <section className="wrap"><Load q={q}>{m => gate(me, m, "rent") || <RentBody m={m} me={me} />}</Load></section>;
}
function RentBody({ m, me }: Any) {
  const [v, set] = useState<Any>({ ...company(me), mode: m.mode === "both" ? "" : m.mode, start: "", end: "", usage: "", notes: "" }); const [busy, run] = useRun(); const [done, setDone] = useState<Any>(null);
  const unit = m.daily ? "daily" : m.hourly ? "hourly" : "monthly", rate = m[unit], days = nDays(v.start, v.end);
  const est = !days ? 0 : unit === "daily" ? rate * days : unit === "hourly" ? rate * 8 * days : rate * Math.ceil(days / 30);
  const range = days && (days < m.min_days || days > m.max_days) ? `${t("Rental duration must be between")} ${num(m.min_days)}–${num(m.max_days)} ${t("days")}` : "";
  if (done) return <div className="card pad confirm-panel" role="status"><Badge v="Pending" /><h1>{t("Rental request submitted")}</h1><p>{t("Request ID")}: <b>{done.code}</b></p>
    <p>{t("The equipment owner sees it under Rental Requests and can approve, reject or negotiate. You will see every change in My Requests.")}</p>
    <Notice title="Simulated Request">{t("No reservation, contract or payment has been made.")}</Notice>
    <div className="row"><Link className="btn" to="/sme/requests">{t("Go to My Requests")}</Link><Link className="btn ghost" to={"/requests/" + done.id}>{t("View request details")}</Link><Link className="btn ghost" to="/sme/explore">{t("Explore more equipment")}</Link></div></div>;
  return <>
    <Header m={m} title="Request a Fixed Rental" lead="Send the owner your dates and business details. The estimate updates as you type." />
    <div className="split rev"><form className="stack" onSubmit={e => { e.preventDefault(); if (range) return; run(async () => { const r = await api("/api/requests", "POST", { ...v, machine_id: m.id, unit, hours: 8 }); setDone(r); scrollTo(0, 0); }, "Rental request sent"); }}>
      <div className="card pad"><h2>{t("Rental period")}</h2><Fields v={v} set={set} fields={[["start", "Start Date", "date*"], ["end", "End Date", "date*"], ["mode", "Where will the machine be used?", "select*", m.mode === "both" ? [["onsite", "On-site (owner's factory)"], ["offsite", "Off-site (your factory)"]] : [[m.mode, m.mode === "onsite" ? "On-site (owner's factory)" : "Off-site (your factory)"]]], ["location", "Usage location", "text*"]]} />
        {range && <p className="err" role="alert">{range}</p>}<p className="muted note">{t("Minimum")} {num(m.min_days)} · {t("maximum")} {num(m.max_days)} {t("days")}. {t("Earliest start")}: {date(today())}.</p></div>
      <div className="card pad"><h2>{t("Business information")}</h2><Fields v={v} set={set} fields={[["business", "Business name", "text*"], ["contact", "Contact person", "text*"], ["phone", "Contact number", "tel*"]]} /></div>
      <div className="card pad"><h2>{t("Intended use")}</h2><Fields v={v} set={set} fields={[["usage", "What will you produce or process?", "area*"], ["notes", "Additional notes", "area"]]} /></div>
      <Notice title="Simulated Request">{t("Submitting creates a demo request in this browser. No actual reservation or payment is made.")}</Notice>
      <button className="btn" disabled={busy || !!range}>{busy ? t("Please wait") : t("Submit rental request")}</button></form>
      <aside className="card pad sticky estimate" aria-live="polite"><h2>{t("Estimate")}</h2><dl>
        <div><dt>{t("Equipment")}</dt><dd>{m.name}</dd></div>
        <div><dt>{t("Rental duration")}</dt><dd>{days ? duration(v.start, v.end) : "—"}</dd></div>
        <div><dt>{t(unit === "daily" ? "Daily rental price" : unit === "hourly" ? "Hourly rate (8 hours a day)" : "Monthly rate")}</dt><dd>{money(rate)}</dd></div>
        <div className="total"><dt>{t("Estimated total cost")}</dt><dd>{days ? money(est) : "—"}</dd></div></dl>
        <p className="muted note">{t(unit === "daily" ? "Estimated Rental Cost = Daily Rental Price × Number of Rental Days." : unit === "hourly" ? "Estimate = hourly rate × 8 hours × days." : "Estimate = monthly rate × each started 30-day block.")}</p>
        <p className="muted note">{modeText(v.mode || m.mode)}. {t("Payment terms in the demo agreement: on-site 40% advance and 60% after work; off-site 100% before collection.")}</p></aside></div></>;
}

/* ---------- 6.7 Propose a Production Partnership ---------- */
export function ProposeForm({ id }: Any) {
  const q = useLoad("/api/machines/" + id); const { me } = useApp();
  return <section className="wrap"><Load q={q}>{m => gate(me, m, "partner") || <ProposeBody m={m} me={me} />}</Load></section>;
}
export function shareCalc(v: Any) {
  const p = (k: string) => Number(toPaisa(v[k] || "0")) || 0;
  const revenue = p("revenue"), costs = p("raw") + p("labour") + p("power") + p("other"), profit = revenue - costs, pct = Number(v.pct) || 0;
  const base = v.model === "revenue" ? revenue : Math.max(profit, 0), owner = Math.floor((base * Math.round(pct * 100) + 5000) / 10000);
  return { revenue, costs, profit, pct, owner, renter: v.model === "revenue" ? revenue - owner : Math.max(profit, 0) - owner };
}
function ProposeBody({ m, me }: Any) {
  const model = m.share_model === "revenue" || m.share_model === "profit" ? m.share_model : "profit";
  const [v, set] = useState<Any>({ ...company(me), model, pct: m.share_pct ?? 25, unit: "pieces", project: "", product: "", description: "", quantity: "", duration: "", start: "", end: "", revenue: "", raw: "", labour: "", power: "", other: "" });
  const [busy, run] = useRun(); const [done, setDone] = useState<Any>(null); const c = shareCalc(v);
  const lockModel = m.share_model === "revenue" || m.share_model === "profit";
  const problem = v.model === "profit" && c.revenue > 0 && c.profit <= 0 ? "Estimated direct costs are not below the revenue, so there is no profit to share. Check the figures or choose revenue share" : !(c.pct > 0 && c.pct < 100) ? "Owner share must be between 0 and 100%" : "";
  if (done) return <div className="card pad confirm-panel" role="status"><Badge v="Pending Review" /><h1>{t("Partnership proposal submitted")}</h1><p>{t("Proposal ID")}: <b>{done.code}</b></p>
    <p>{t("The equipment owner sees it under Partnership Proposals and can accept, reject or ask to negotiate. Status changes appear in your Partnership Proposals.")}</p>
    <Notice title="Simulated Request">{t("This is a proposal in the demo only. It is not a legal contract and no money changes hands.")}</Notice>
    <div className="row"><Link className="btn" to="/sme/proposals">{t("Go to Partnership Proposals")}</Link><Link className="btn ghost" to={"/proposals/" + done.id}>{t("View the proposal")}</Link></div></div>;
  const F = (fields: Any[]) => <Fields fields={fields} v={v} set={set} />;
  return <>
    <Header m={m} title="Propose a Production Partnership" lead="Instead of paying a fixed rent, submit your production plan and propose sharing the project's revenue or profit with the equipment owner." />
    <div className="split rev"><form className="stack" onSubmit={e => { e.preventDefault(); if (problem) return; run(async () => {
      const out = { ...v, machine_id: m.id, revenue: toPaisa(v.revenue), raw: toPaisa(v.raw || "0"), labour: toPaisa(v.labour || "0"), power: toPaisa(v.power || "0"), other: toPaisa(v.other || "0") };
      setDone(await api("/api/proposals", "POST", out)); scrollTo(0, 0); }, "Proposal submitted"); }}>
      <div className="card pad"><h2>{t("Business information")}</h2>{F([["business", "Business name", "text*"], ["contact", "Contact person", "text*"], ["phone", "Contact number", "tel*"], ["location", "Business location", "text*"]])}</div>
      <div className="card pad"><h2>{t("Project information")}</h2><p className="muted">{t("Required machine")}: <b>{m.name}</b></p>{F([["project", "Project name", "text*"], ["product", "Product to be manufactured", "text*"], ["description", "Project description", "area*"], ["quantity", "Production quantity", "number*"], ["unit", "Unit of measurement", "select*", ["pieces", "units", "packs", "kg", "tonnes", "metres", "sets"]], ["duration", "Expected project duration (e.g. 3 weeks)", "text*"], ["start", "Expected start date", "date*"], ["end", "Expected completion date", "date*"]])}</div>
      <div className="card pad"><h2>{t("Sharing model")}</h2>
        <div className="choice-row" role="radiogroup" aria-label={t("Sharing model")}>{[["revenue", "Revenue Share", "Owner gets a percentage of total revenue. Simple; costs do not matter."], ["profit", "Profit Share", "Owner gets a percentage of revenue minus agreed direct costs."]].map(([k, l, d]) =>
          <label key={k} className={"choice" + (v.model === k ? " on" : "") + (lockModel && k !== m.share_model ? " off" : "")}><input type="radio" name="model" value={k} checked={v.model === k} disabled={lockModel && k !== m.share_model} onChange={() => set({ ...v, model: k })} /><b>{t(l)}</b><small>{t(d)}</small></label>)}</div>
        {lockModel && <p className="muted note">{t(m.share_model === "revenue" ? "This owner accepts revenue share only." : "This owner accepts profit share only.")}</p>}
        <details className="more"><summary>{t("How revenue share and profit share differ")}</summary><div><ShareExplainer /></div></details>
        {F([["pct", "Proposed owner share (%)", "number*"]])}{m.share_pct != null && <p className="muted note">{t("Owner's preferred share")}: {num(m.share_pct)}%</p>}</div>
      <div className="card pad"><h2>{t("Financial information")}</h2><p className="muted note">{t("Amounts in BDT. Only list direct costs you both agree on; overheads are not deducted automatically.")}</p>
        {F([["revenue", "Estimated total project revenue (BDT)", "money*"], ["raw", "Raw material cost (BDT)", "money"], ["labour", "Labour cost (BDT)", "money"], ["power", "Electricity and operating cost (BDT)", "money"], ["other", "Other agreed direct costs (BDT)", "money"]])}</div>
      {problem && <p className="err" role="alert">{t(problem)}</p>}
      <Notice title="Simulated Request">{t("Submitting creates a demo proposal in this browser. It does not create a legal contract.")}</Notice>
      <button className="btn" disabled={busy || !!problem}>{busy ? t("Please wait") : t("Submit proposal")}</button></form>
      <LiveCalc c={c} model={v.model} /></div></>;
}
export function LiveCalc({ c, model, title = "Live calculation" }: Any) {
  return <aside className="card pad sticky estimate" aria-live="polite"><h2>{t(title)}</h2><p><Badge v={model === "revenue" ? "Revenue Share" : "Profit Share"} /></p><dl>
    <div><dt>{t("Estimated revenue")}</dt><dd>{money(c.revenue)}</dd></div>
    {model === "profit" && <><div><dt>{t("Estimated direct costs")}</dt><dd>− {money(c.costs)}</dd></div><div><dt>{t("Estimated profit")}</dt><dd className={c.profit < 0 ? "err" : ""}>{money(c.profit)}</dd></div></>}
    <div><dt>{t("Owner share percentage")}</dt><dd>{num(c.pct)}%</dd></div>
    <div className="total"><dt>{t("Estimated owner share")}</dt><dd>{money(c.owner)}</dd></div>
    <div><dt>{t("Remaining for the renter")}</dt><dd>{money(c.renter)}</dd></div></dl>
    <p className="muted note">{t(model === "revenue" ? "Owner Share = Estimated Revenue × Owner Share Percentage." : "Direct costs = raw materials + labour + electricity/operating + other agreed costs. Profit = revenue − direct costs. Owner Share = Profit × Owner Share Percentage.")}</p>
    {model === "revenue" && c.costs > 0 && <p className="muted note">{t("Costs are listed for information; they do not change a revenue share.")}</p>}
    <p className="muted note">{t("Illustrative estimate only.")}</p></aside>;
}

/* ---------- Proposal detail ---------- */
export function ProposalPage({ id }: Any) {
  const { me, tick } = useApp(); const q = useLoad("/api/proposals/" + id, tick);
  return <section className="wrap"><Load q={q}>{p => { const isP = me.id === p.provider_id, isR = me.id === p.renter_id;
    const back = me.role === "admin" ? "/admin/overview" : isP ? "/owner/proposals" : "/sme/proposals";
    return <>
      <div className="row between"><div><small><Link to={back}>← {t("Partnership Proposals")}</Link></small><h1>{p.project}</h1><p className="muted">{p.code} · {t("Submitted")} {date(p.at)} · {p.renter} → {p.provider}</p></div><Badge v={p.status} /></div>
      <Tracker status={p.status} history={p.events.map((e: Any) => e.status)} partnership />
      <Notice title="Illustrative Information">{t("Figures are the renter's estimates. Decisions are simulated and are not legally binding.")}</Notice>
      <div className="split rev"><div className="stack">
        {isP && <div className="card pad"><h2>{t("Your decision")}</h2><ProposalActions p={p} done={q.reload} full />{!["Pending Review", "Under Review", "Negotiation"].includes(p.status) && <p className="muted">{t("No decision is waiting.")}</p>}</div>}
        {isR && p.status === "Negotiation" && <Revise p={p} done={q.reload} />}
        {isR && ["Pending Review", "Under Review", "Negotiation"].includes(p.status) && <Withdraw p={p} done={q.reload} />}
        {p.request_id && <div className="card pad highlight"><h2>{t("Demo agreement")}</h2><p>{t("The accepted proposal has a demo partnership agreement for both parties to review.")} {p.request_code} · <Badge v={p.request_status} /></p><Link className="btn sm" to={"/requests/" + p.request_id}>{t("Open the agreement")}</Link></div>}
        <div className="card pad"><h2>{t("Project information")}</h2><dl>{[["Business name", p.business.name], ["Contact person", p.business.contact], ["Contact number", p.business.phone], ["Business location", p.business.location], ["Product", p.product], ["Project description", p.description], ["Production quantity", `${num(p.quantity)} ${p.unit}`], ["Required machine", <Link to={"/machines/" + p.machine_id}>{p.machine}</Link>], ["Project duration", p.duration], ["Expected start date", date(p.start)], ["Expected completion date", date(p.end)], ["Planned period", duration(p.start, p.end)]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></div>
        <div className="card pad"><h2>{t("Financial information")}</h2><dl>{[["Estimated total revenue", money(p.revenue)], ["Raw material cost", money(p.raw)], ["Labour cost", money(p.labour)], ["Electricity and operating costs", money(p.power)], ["Other agreed direct costs", money(p.other)], ["Estimated total direct costs", money(p.costs)], ["Estimated profit", money(p.profit)], ["Sharing model", shareText(p.model)], ["Proposed owner percentage", num(p.pct) + "%"], ["Estimated owner share", <b>{money(p.owner_share)}</b>]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}</dl>
          <ShareExplainer /></div>
      </div><div className="stack">
        <div className="card pad"><Thumb m={p} big /><h3>{p.machine}</h3><p className="muted">{p.provider}</p></div>
        <div className="card pad"><h2>{t("Status history")}</h2><ol className="timeline">{[...p.events].reverse().map((e: Any) => <li key={e.id}><b>{t(e.status)}</b><small>{date(e.at)} · {e.actor}</small>{e.note && <span>{e.note}</span>}</li>)}</ol></div>
        {p.note && <div className="card pad"><h2>{t("Latest note")}</h2><p>{p.note}</p></div>}
      </div></div></>; }}</Load></section>;
}
function Revise({ p, done }: Any) {
  const [v, set] = useState<Any>({ pct: p.pct, revenue: String(p.revenue / 100), raw: String(p.raw / 100), labour: String(p.labour / 100), power: String(p.power / 100), other: String(p.other / 100), model: p.model, start: p.start, end: p.end, note: "" });
  const [busy, run] = useRun(); const c = shareCalc(v);
  return <div className="card pad highlight"><h2>{t("Revise and resubmit")}</h2><p className="muted">{t("The owner asked to negotiate")}: {p.note}</p>
    <form onSubmit={e => { e.preventDefault(); run(async () => { await api(`/api/proposals/${p.id}/action`, "POST", { action: "revise", ...v, revenue: toPaisa(v.revenue), raw: toPaisa(v.raw || "0"), labour: toPaisa(v.labour || "0"), power: toPaisa(v.power || "0"), other: toPaisa(v.other || "0") }); done(); }, "Revised proposal sent"); }}>
      <Fields v={v} set={set} fields={[["pct", "Proposed owner share (%)", "number*"], ["revenue", "Estimated total project revenue (BDT)", "money*"], ["raw", "Raw material cost (BDT)", "money"], ["labour", "Labour cost (BDT)", "money"], ["power", "Electricity and operating cost (BDT)", "money"], ["other", "Other agreed direct costs (BDT)", "money"], ["start", "Expected start date", "date*"], ["end", "Expected completion date", "date*"], ["note", "Message to the owner", "area"]]} />
      <p>{t("Estimated owner share")}: <b>{money(c.owner)}</b> ({shareText(v.model)}, {num(c.pct)}%)</p><button className="btn" disabled={busy}>{t("Send revised proposal")}</button></form></div>;
}
function Withdraw({ p, done }: Any) {
  const [busy, run] = useRun(); const [on, set] = useState(false);
  return <div className="card pad"><h2>{t("Withdraw")}</h2>{!on ? <button className="btn ghost" onClick={() => set(true)}>{t("Withdraw this proposal")}</button>
    : <div className="row"><span>{t("Withdraw")} {p.code}?</span><button className="btn danger" disabled={busy} onClick={async () => { if (await run(() => api(`/api/proposals/${p.id}/action`, "POST", { action: "withdraw" }), "Proposal withdrawn")) done(); }}>{t("Confirm withdrawal")}</button><button className="btn ghost" onClick={() => set(false)}>{t("Cancel")}</button></div>}</div>;
}

