/* Renter (SME) workspace: overview, saved equipment, my requests and partnership proposals. Explore reuses the marketplace. */
import React, { useState } from "react";
import { t, num, money, date, api, useLoad, Load, Link, go, Empty, Badge, useRun, Table, Stats, Any } from "./lib";
import { GroupedColumns } from "./charts";
import { Thumb, MachineCell, Avail, shareText, Pills, Activity } from "./ui";
import { ProposalTable, stageGroups } from "./owner";

const OPEN = ["Pending", "Under Review", "Negotiation", "Pending Review"];
const APPROVED = ["Approved", "Payment Pending", "Confirmed", "Active"];

/* Requests and proposals as one list for the renter. A proposal stands for its partnership; the agreement request it creates is not listed twice. */
const entries = (reqs: Any[], props: Any[]) => [
  ...reqs.filter(r => r.type !== "Partnership").map(r => ({ key: "r" + r.id, id: r.code, link: "/requests/" + r.id, m: r, type: "Fixed Rental", at: r.created, amount: money(r.total), status: r.status })),
  ...props.map(p => ({ key: "p" + p.id, id: p.code, link: "/proposals/" + p.id, m: p, type: "Partnership", at: p.at, amount: <>{money(p.owner_share)} <small className="muted">{t("owner share")}</small></>, status: p.status, project: p.project })),
].sort((a, b) => String(b.at).localeCompare(String(a.at)));

export function SmeOverview() {
  const o = useLoad("/api/overview"), r = useLoad("/api/requests"), p = useLoad("/api/proposals"), s = useLoad("/api/saved"), a = useLoad("/api/activity?limit=8"); const [q, setQ] = useState("");
  return <Load q={o}>{k => <Load q={r}>{reqs => <Load q={p}>{props => <div className="stack">
    <Stats items={[["Total Requests", num(k.total), "Fixed rental requests and partnership proposals"], ["Pending Requests", num(k.pending), "Pending, under review or in negotiation"], ["Approved Requests", num(k.approved), "Approved, confirmed or active"], ["Active Partnerships", num(k.active_partnerships)]]} />
    <form className="card pad find" role="search" onSubmit={e => { e.preventDefault(); go("/sme/explore" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : "")); }}>
      <div><h2>{t("Find Equipment")}</h2><p className="muted">{t("Search CNC machines, cutting, moulding, textile, packaging, printing and more from verified demo owners.")}</p></div>
      <div className="row"><input aria-label={t("Search equipment")} placeholder={t("e.g. CNC milling, Gazipur")} value={q} onChange={e => setQ(e.target.value)} /><button className="btn">{t("Search")}</button><Link className="btn ghost" to="/sme/explore">{t("Browse all equipment")}</Link></div></form>
    <div className="card pad"><div className="row between"><h2>{t("Saved Equipment")}</h2><Link to="/sme/saved">{t("View all")}</Link></div><Load q={s}>{l => !l.length ? <p className="muted">{t("No saved machines yet")}</p> : <div className="portfolio">{l.slice(0, 4).map((m: Any) => <Link key={m.id} to={"/machines/" + m.id} className="pf"><Thumb m={m} /><span><b>{m.name}</b><small>{m.provider} · {m.per_day ? money(m.per_day) + " / " + t("day") : t("Partnership only")}</small></span><Avail v={m.availability} /></Link>)}</div>}</Load></div>
    <div className="two-charts">
      <GroupedColumns title="Request Status Overview" note="Your submitted requests and proposals by stage." series={[["s1", "Rental requests"], ["s2", "Partnership proposals"]]} groups={stageGroups(reqs.filter((x: Any) => x.type !== "Partnership"), props)} />
      <div className="card pad"><h2>{t("Partnership Overview")}</h2><Stats items={[["Active", num(props.filter((x: Any) => x.status === "Approved").length)], ["Pending", num(props.filter((x: Any) => OPEN.includes(x.status)).length)], ["Completed", num(props.filter((x: Any) => x.status === "Completed").length)]]} />
        <ul className="plain">{props.slice(0, 4).map((x: Any) => <li key={x.id} className="row between"><Link to={"/proposals/" + x.id}>{x.code} · {x.project}</Link><Badge v={x.status} /></li>)}</ul>
        <Link className="btn ghost sm" to="/sme/proposals">{t("All partnership proposals")}</Link></div></div>
    <div className="card pad"><h2>{t("Recent Activity")}</h2><Load q={a}>{items => <Activity items={items} />}</Load></div>
    <div className="card pad"><div className="row between"><h2>{t("Recent requests and proposals")}</h2><Link to="/sme/requests">{t("My Requests")}</Link></div><EntryTable list={entries(reqs, props).slice(0, 5)} /></div>
  </div>}</Load>}</Load>}</Load>;
}

const EntryTable = ({ list }: Any) => <Table empty="No requests yet. Explore equipment to send one." head={["Request ID", "Equipment", "Request type", "Submitted", "Estimated amount", "Status", ""]}
  rows={list.map((e: Any) => [<Link to={e.link}>{e.id}</Link>, <MachineCell m={e.m} />, <>{t(e.type)}{e.project && <><br /><small className="muted">{e.project}</small></>}</>, date(e.at), e.amount, <Badge v={e.status} />, <Link className="btn ghost sm" to={e.link}>{t("View Details")}</Link>])} />;

export function MyRequests({ query }: Any) {
  const r = useLoad("/api/requests"), p = useLoad("/api/proposals"); const [tab, setTab] = useState(query?.get("tab") || "all"); const [st, setSt] = useState("");
  return <Load q={r}>{reqs => <Load q={p}>{props => { const all = entries(reqs, props), shown = all.filter(e => (tab === "all" || (tab === "fixed" ? e.type === "Fixed Rental" : e.type === "Partnership")) && (!st || e.status === st));
    return <div className="stack">
      <Pills label="Request type" value={tab} set={setTab} items={[["all", "All", all.length], ["fixed", "Fixed Rental", all.filter(e => e.type === "Fixed Rental").length], ["partner", "Partnerships", all.filter(e => e.type === "Partnership").length]]} />
      <div className="row"><label className="inline"><span>{t("Status")}</span><select value={st} onChange={e => setSt(e.target.value)}><option value="">{t("All statuses")}</option>{[...new Set(all.map(e => e.status))].map(s => <option key={s} value={s}>{t(s)}</option>)}</select></label></div>
      <EntryTable list={shown} />
      <p className="muted note">{t("Statuses update as soon as the equipment owner acts. Everything here is simulated demo data.")}</p></div>; }}</Load>}</Load>;
}

export function SmeProposals() {
  const q = useLoad("/api/proposals");
  return <Load q={q}>{list => <div className="stack">
    <Stats items={[["Pending Review", num(list.filter((x: Any) => ["Pending Review", "Under Review"].includes(x.status)).length)], ["Negotiation", num(list.filter((x: Any) => x.status === "Negotiation").length)], ["Approved", num(list.filter((x: Any) => x.status === "Approved").length)], ["Completed", num(list.filter((x: Any) => x.status === "Completed").length)]]} />
    <div className="row"><Link className="btn" to="/sme/explore?access=partner">{t("Find partnership-ready equipment")}</Link></div>
    <ProposalTable list={list} renter actions={(x: Any) => <Link className="btn ghost sm" to={"/proposals/" + x.id}>{t(x.status === "Negotiation" ? "Revise" : "Open")}</Link>} />
    <p className="muted note">{t("Proposals are simulated. Accepting one does not create a legal contract.")}</p></div>}</Load>;
}

export function SavedEquipment() {
  const q = useLoad("/api/saved"); const [busy, run] = useRun();
  return <Load q={q}>{l => !l.length ? <Empty text="No saved machines yet" to="/sme/explore" cta="Explore Equipment" /> :
    <Table head={["Photo", "Machine", "Company", "Location", "Rental price", "Availability", "Partnership", ""]} rows={l.map((m: Any) => [<Thumb m={m} />, <Link to={"/machines/" + m.id}>{m.name}</Link>, m.provider, m.place, m.per_day ? <>{money(m.per_day)} <small>/ {t("day")}</small></> : <small className="muted">{t("Not offered")}</small>, <Avail v={m.availability} />, m.partner_on ? shareText(m.share_model) : "—",
      <div className="row nowrap"><Link className="btn ghost sm" to={"/machines/" + m.id}>{t("View Details")}</Link><button className="btn ghost sm" disabled={busy} onClick={async () => { if (await run(() => api("/api/saved/" + m.id, "POST", {}), "Removed from Saved")) q.reload(); }}>{t("Remove from Saved")}</button></div>])} />}</Load>;
}
