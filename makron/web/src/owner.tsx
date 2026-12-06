/* Provider (equipment owner) workspace: the eight main sections. */
import React, { useState } from "react";
import { t, num, money, date, api, upload, fileUrl, toPaisa, useApp, useLoad, Load, Link, go, Empty, Badge, Fields, useRun, Table, Stats, More, Any } from "./lib";
import { CONDITIONS } from "./market";
import { UtilChart, GroupedColumns } from "./charts";
import { Notice, Dialog, Confirm, Thumb, MachineCell, Avail, shareText, duration, Pills, Activity, placeOf } from "./ui";

const OPEN_REQ = ["Pending", "Under Review", "Negotiation"], OPEN_PRP = ["Pending Review", "Under Review", "Negotiation"];
export const STAGES: [string, string[]][] = [["Awaiting review", ["Pending", "Pending Review", "Under Review"]], ["Negotiation", ["Negotiation"]], ["Approved / in progress", ["Approved", "Payment Pending", "Confirmed", "Active"]], ["Completed", ["Completed"]], ["Rejected / withdrawn", ["Rejected", "Withdrawn", "Cancelled"]]];
export const stageGroups = (reqs: Any[], props: Any[]) => STAGES.map(([label, st]) => ({ label, values: [reqs.filter(r => st.includes(r.status)).length, props.filter(p => st.includes(p.status)).length] }));
const fixedOnly = (l: Any[]) => l.filter(r => r.type !== "Partnership");

/* ---------- 5.1 Overview ---------- */
export function OwnerOverview() {
  const o = useLoad("/api/overview"), u = useLoad("/api/utilization"), r = useLoad("/api/requests"), p = useLoad("/api/proposals"), a = useLoad("/api/activity?limit=8");
  return <Load q={o}>{k => <Load q={u}>{util => <Load q={r}>{reqs => <Load q={p}>{props => <div className="stack">
    <Stats items={[["Total Listed Equipment", num(k.listed)], ["Available Equipment", num(k.available), "Listings that are published and not marked Currently Unavailable"], ["Pending Rental Requests", num(k.pending_requests), "Pending, under review or in negotiation"], ["Active Partnerships", num(k.active_partnerships), "Approved production partnerships"], ["Illustrative Rental Revenue", money(k.revenue), "Sum of approved, active and completed fixed-rental requests. Illustrative only"]]} />
    <div className="row"><Link className="btn" to="/owner/add-equipment">{t("Add Equipment")}</Link><Link className="btn ghost" to="/owner/requests">{t("Review rental requests")}</Link><Link className="btn ghost" to="/owner/proposals">{t("Review partnership proposals")}</Link></div>
    <div className="card pad"><div className="row between"><h2>{t("Equipment portfolio")}</h2><Link to="/owner/equipment">{t("Manage equipment")}</Link></div>
      {!util.length ? <Empty text="You have not listed a machine yet" to="/owner/add-equipment" cta="Add Equipment" /> : <div className="portfolio">{util.map((m: Any) => <Link key={m.id} to={"/machines/" + m.id} className="pf"><Thumb m={m} /><span><b>{m.name}</b><small>{m.per_day ? money(m.per_day) + " / " + t("day") : t("Partnership only")}</small></span><Avail v={m.availability} /></Link>)}</div>}</div>
    <div className="two-charts"><GroupedColumns title="Rental and partnership activity" note="Records in the shared demo data by stage." series={[["s1", "Rental requests"], ["s2", "Partnership proposals"]]} groups={stageGroups(fixedOnly(reqs), props)} />
      <UtilChart compact title="Asset utilization preview" rows={util.slice(0, 6)} /></div>
    <div className="card pad"><div className="row between"><h2>{t("Recent rental requests")}</h2><Link to="/owner/requests">{t("View all")}</Link></div><RequestTable list={fixedOnly(reqs).slice(0, 5)} short /></div>
    <div className="card pad"><div className="row between"><h2>{t("Recent partnership proposals")}</h2><Link to="/owner/proposals">{t("View all")}</Link></div><ProposalTable list={props.slice(0, 5)} short /></div>
    <div className="card pad"><h2>{t("Recent activity")}</h2><Load q={a}>{items => <Activity items={items} />}</Load></div>
  </div>}</Load>}</Load>}</Load>}</Load>;
}

/* ---------- 5.2 My Equipment ---------- */
export function MyEquipment() {
  const q = useLoad("/api/my/machines"); const [busy, run] = useRun(); const [removing, setRemoving] = useState<Any>(null); const [blocks, setBlocks] = useState<Any>(null);
  const setAvail = async (m: Any, availability: string) => { if (await run(() => api(`/api/machines/${m.id}/availability`, "POST", { availability }), "Availability updated. The marketplace shows the change")) q.reload(); };
  return <Load q={q}>{ms => !ms.length ? <Empty text="You have not listed a machine yet" to="/owner/add-equipment" cta="Add Equipment" /> : <>
    <div className="row between"><p className="muted">{num(ms.length)} {t("machines")} · {num(ms.filter((m: Any) => m.availability !== "Currently Unavailable").length)} {t("available or limited")}</p><Link className="btn" to="/owner/add-equipment">{t("Add Equipment")}</Link></div>
    <Table head={["Photo", "Machine", "Category", "Manufacturer", "Model", "Location", "Availability", "Daily price", "Partnership", "Listing", "Actions"]} rows={ms.map((m: Any) => [
      <Thumb m={m} />, <Link to={"/machines/" + m.id}>{m.name}</Link>, t(m.group), m.brand, m.model, m.place,
      <select aria-label={t("Change availability") + ": " + m.name} value={m.availability} disabled={busy} onChange={e => setAvail(m, e.target.value)}>{["Available", "Limited Availability", "Currently Unavailable"].map(a => <option key={a} value={a}>{t(a)}</option>)}</select>,
      m.per_day ? money(m.per_day) : <small className="muted">{t("Not offered")}</small>,
      m.partner_on ? <>{shareText(m.share_model)}<br /><small>{num(m.share_pct)}% {t("owner share")}</small></> : <small className="muted">{t("Not offered")}</small>,
      <><Badge v={m.status === "approved" ? (m.active ? "Published" : "Hidden") : m.status} />{m.status === "approved" && <button className="link tight" disabled={busy} onClick={async () => { if (await run(() => api(`/api/machines/${m.id}/toggle`, "POST", {}), m.active ? "Listing hidden" : "Listing published")) q.reload(); }}>{t(m.active ? "Hide" : "Publish")}</button>}</>,
      <div className="row nowrap"><Link className="btn ghost sm" to={"/machines/" + m.id}>{t("View Details")}</Link><Link className="btn ghost sm" to={"/owner/add-equipment?edit=" + m.id}>{t("Edit")}</Link><button className="btn ghost sm" onClick={() => setBlocks(m)}>{t("Block dates")}</button><button className="btn ghost sm danger-text" onClick={() => setRemoving(m)}>{t("Remove")}</button></div>])} />
    {removing && <Confirm title="Remove this listing?" danger confirm="Remove listing" busy={busy} onClose={() => setRemoving(null)}
      text={<>{t("This removes")} <b>{removing.name}</b> {t("from My Equipment and the marketplace. Open requests and proposals for it are declined. Machines with an approved or active rental cannot be removed.")}</>}
      onYes={async () => { if (await run(() => api("/api/machines/" + removing.id, "DELETE"), "Listing removed")) { setRemoving(null); q.reload(); } }} />}
    {blocks && <Dialog title={t("Block dates") + ": " + blocks.name} onClose={() => setBlocks(null)}><Blocks id={blocks.id} /></Dialog>}
  </>}</Load>;
}
function Blocks({ id }: Any) {
  const q = useLoad("/api/machines/" + id); const [busy, run] = useRun(); const [v, set] = useState<Any>({});
  return <><form onSubmit={async e => { e.preventDefault(); if (await run(() => api(`/api/machines/${id}/block`, "POST", v), "Dates blocked")) { set({}); q.reload(); } }}>
    <Fields v={v} set={set} fields={[["start", "Start Date", "date*"], ["end", "End Date", "date*"], ["reason", "Reason", "select*", ["Maintenance", "Personal use"]]]} /><button className="btn" disabled={busy}>{t("Block dates")}</button></form>
    <Load q={q}>{m => <Table empty="No blocked dates" head={["Dates", "Reason", ""]} rows={m.calendar.filter((c: Any) => c.id).map((c: Any) => [<>{date(c.start)} – {date(c.end)}</>, t(c.reason), <button className="btn ghost sm" onClick={async () => { if (await run(() => api("/api/blocks/" + c.id, "DELETE"), "Removed")) q.reload(); }}>{t("Remove")}</button>])} />}</Load></>;
}

/* ---------- 5.3 Add / edit equipment ---------- */
const UNITS: [string, string][] = [["daily", "Per day"], ["hourly", "Per hour"], ["monthly", "Per month"]];
export function AddEquipment({ id }: Any) {
  const q = useLoad(id ? "/api/machines/" + id : "/api/me");
  return <Load q={q}>{d => <EquipmentForm key={id || "new"} id={id} initial={id ? fromMachine(d) : { industry: d.company?.industry || "", group: "", availability: "Available", mode: "onsite", condition: "Good", fixed_on: true, partner_on: false, unit: "daily", min_days: 1, max_days: 30, share_model: "either", share_pct: 25, location: d.company ? placeOf(d.company.city, d.company.district) : "", image_mode: "demo", image: "", photos: [] }} />}</Load>;
}
const fromMachine = (m: Any) => {
  const unit = ["daily", "hourly", "monthly"].find(k => m[k]) || "daily";
  return { ...m, unit, rate: m[unit] ? String(m[unit] / 100) : "", price: m.price ? String(m.price / 100) : "", salvage: m.salvage ? String(m.salvage / 100) : "", fixed_on: !!m.fixed_on, partner_on: !!m.partner_on, share_model: m.share_model || "either", share_pct: m.share_pct ?? 25, location: m.location || m.place,
    image_mode: m.image?.startsWith("http") ? "url" : m.photos?.length && !m.image ? "device" : "demo", image_url: m.image?.startsWith("http") ? m.image : "", image: m.image?.startsWith("http") ? "" : m.image || "" };
};
function EquipmentForm({ id, initial }: Any) {
  const { meta } = useApp(); const [v, set] = useState<Any>(initial); const [busy, run] = useRun(); const [done, setDone] = useState<Any>(null);
  const cats = meta.categories.filter((c: Any) => c.industry === v.industry).map((c: Any) => c.name);
  const submit = (e: Any) => {
    e.preventDefault();
    run(async () => {
      if (!v.fixed_on && !v.partner_on) throw new Error("Enable fixed rental, production partnership or both");
      const rate = toPaisa(v.rate ?? ""); if (v.fixed_on && !(Number(rate) > 0)) throw new Error("Enter the rental price in BDT");
      const image = v.image_mode === "url" ? String(v.image_url || "").trim() : v.image_mode === "demo" ? v.image : "";
      if (v.image_mode === "url" && !/^https:\/\/\S+$/i.test(image)) throw new Error("Enter an image address that starts with https://");
      const out: Any = { ...v, image, photos: v.image_mode === "device" ? v.photos : [], hourly: "", daily: "", monthly: "", [v.unit]: rate, price: v.price ? toPaisa(v.price) : "", salvage: v.salvage ? toPaisa(v.salvage) : "" };
      const r = await api(id ? "/api/machines/" + id : "/api/machines", id ? "PUT" : "POST", out);
      setDone({ id: r.id || id, draft: r.draft, pending: r.status === "pending" }); scrollTo(0, 0);
    }, id ? "Changes saved" : "Equipment added");
  };
  if (done) return <div className="card pad confirm-panel" role="status"><h2>{t(id ? "Changes saved" : "Equipment added")}</h2>
    <p>{t(done.draft ? "Saved as a hidden draft. It is published after your company is verified." : done.pending ? "Submitted. An administrator approves it before it appears in the marketplace." : "The listing is in My Equipment and visible in the marketplace.")}</p>
    <div className="row"><Link className="btn" to="/owner/equipment">{t("Go to My Equipment")}</Link><Link className="btn ghost" to={"/machines/" + done.id}>{t("View listing")}</Link><Link className="btn ghost" to="/explore">{t("Open the marketplace")}</Link>{!id && <button className="btn ghost" onClick={() => { set(initial); setDone(null); }}>{t("Add another")}</button>}</div></div>;
  const F = (fields: Any[]) => <Fields fields={fields} v={v} set={set} />;
  return <form className="stack" onSubmit={submit} noValidate={false}>
    <Notice title="Frontend Prototype — Demo Data">{t("The listing is saved in this browser only. No server receives it.")}</Notice>
    <div className="card pad"><h2>{t("Basic information")}</h2>{F([["name", "Equipment name", "text*"], ["group", "Category", "select*", meta.groups], ["industry", "Industry", "select*", meta.industries], ["category", "Machine type", "select*", cats], ["brand", "Manufacturer", "text*"], ["model", "Model", "text*"], ["year", "Manufacturing Year", "number"], ["location", "Location (area, district)", "text*"], ["description", "Description", "area*"]])}</div>
    <div className="card pad"><h2>{t("Technical information")}</h2>{F([["capacity", "Capacity (number)", "number*"], ["capacity_unit", "Capacity unit", "text*"], ["capacity_text", "Production capacity (e.g. 1,200 parts per shift)"], ["condition", "Machine condition", "select*", CONDITIONS], ["power", "Power requirements"], ["specs", "Technical specifications", "area"], ["requirements", "Operating requirements", "area"]])}</div>
    <div className="card pad"><h2>{t("Access models")}</h2><p className="muted">{t("Fixed rental: the renter pays a set price per day. Production partnership: the renter proposes a project and shares revenue or profit with you instead of a fixed fee.")}</p>
      <label className="check"><input type="checkbox" checked={!!v.fixed_on} onChange={e => set({ ...v, fixed_on: e.target.checked })} /><span>{t("Enable Fixed Rental")}</span></label>
      <label className="check"><input type="checkbox" checked={!!v.partner_on} onChange={e => set({ ...v, partner_on: e.target.checked })} /><span>{t("Enable Production Partnership")}</span></label>
      {v.partner_on && F([["share_model", "Sharing model you accept", "select*", [["either", "Revenue or profit share"], ["revenue", "Revenue share only"], ["profit", "Profit share only"]]], ["share_pct", "Preferred owner share (%)", "number*"]])}</div>
    <div className="card pad"><h2>{t("Commercial information")}</h2>{F([...(v.fixed_on ? [["rate", "Rental price (BDT)", "money*"], ["unit", "Rental pricing unit", "select*", UNITS]] : []), ["min_days", "Minimum rental period (days)", "number*"], ["max_days", "Maximum rental period (days)", "number*"], ["availability", "Availability", "select*", meta.availability], ["mode", "Where the machine is used", "select*", [["onsite", "On-site (your factory)"], ["offsite", "Off-site (renter's factory)"], ["both", "Both"]]]])}</div>
    <div className="card pad"><h2>{t("Images")}</h2><ImagePicker v={v} set={set} busy={busy} run={run} /></div>
    <More title="Asset details for depreciation (optional)">{F([["purchase_date", "Purchase Date", "date"], ["price", "Original Purchase Price (BDT)", "money"], ["salvage", "Estimated Salvage Value (BDT)", "money"], ["life_years", "Expected Useful Life (Years)", "number"]])}</More>
    <More title="Agreement terms (optional, standard terms are used if left blank)">{F([["t_operator", "Operator Responsibility"], ["t_transport", "Transportation Responsibility"], ["t_maintenance", "Maintenance Responsibility"], ["t_damage", "Damage Responsibility"], ["t_return", "Machine Return Responsibility"]])}</More>
    <div className="row"><button className="btn" disabled={busy}>{busy ? t("Please wait") : t(id ? "Save changes" : "Add Equipment")}</button><Link className="btn ghost" to="/owner/equipment">{t("Cancel")}</Link></div>
  </form>;
}
function ImagePicker({ v, set, busy, run }: Any) {
  const { meta } = useApp(); const mode = v.image_mode;
  return <>
    <Pills label="Image source" value={mode} set={(m: string) => set({ ...v, image_mode: m })} items={[["demo", "Choose a demo image"], ["url", "Image URL"], ["device", "Image from this device"]]} />
    {mode === "demo" && <div className="gallery" role="radiogroup" aria-label={t("Demo images")}>{meta.images.map((im: Any) => <label key={im.path} className={"pick" + (v.image === im.path ? " on" : "")}><input type="radio" name="image" value={im.path} checked={v.image === im.path} onChange={() => set({ ...v, image: im.path })} /><Thumb m={{ image: im.path }} big /><small>{t(im.label)}</small></label>)}</div>}
    {mode === "url" && <><label><span>{t("Image address (https://…)")}</span><input type="url" inputMode="url" placeholder="https://" value={v.image_url || ""} onChange={e => set({ ...v, image_url: e.target.value })} /></label>{/^https:\/\/\S+$/.test(v.image_url || "") && <Thumb m={{ image: v.image_url }} big />}</>}
    {mode === "device" && <><p className="muted note">{t("The picture is kept in this browser only. Nothing is uploaded to a server.")}</p><input type="file" multiple accept=".png,.jpg,.jpeg" aria-label={t("Machine Photos")} disabled={busy} onChange={async e => { const files = Array.from(e.target.files || []).slice(0, 6); await run(async () => { const ids = []; for (const f of files) ids.push(await upload(f, "photo")); set((x: Any) => ({ ...x, photos: ids })); }, "Photo added"); }} />
      <div className="thumbs">{(v.photos || []).map((p: number) => <img key={p} src={fileUrl(p)} alt="" />)}</div></>}
  </>;
}

/* ---------- 5.4 Rental requests ---------- */
export function RequestTable({ list, short = false, actions }: Any) {
  return <Table empty="No rental requests yet" head={short ? ["Request ID", "Renter", "Machine", "Submitted", "Duration", "Estimated amount", "Status"] : ["Request ID", "Equipment", "Renter", "Contact person", "Start", "End", "Duration", "Estimated amount", "Submitted", "Status", "Actions"]}
    rows={list.map((r: Any) => short ? [<Link to={"/requests/" + r.id}>{r.code}</Link>, r.renter, <MachineCell m={r} />, date(r.created), duration(r.start, r.end), money(r.total), <Badge v={r.status} />]
      : [<Link to={"/requests/" + r.id}>{r.code}</Link>, <MachineCell m={r} />, r.renter, r.contact || "—", date(r.start), date(r.end), duration(r.start, r.end), money(r.total), date(r.created), <Badge v={r.status} />, actions(r)])} />;
}
export function OwnerRequests() {
  const q = useLoad("/api/requests"); const [busy, run] = useRun(); const [f, setF] = useState("all"); const [dlg, setDlg] = useState<Any>(null);
  const act = async (r: Any, action: string, data: Any = {}, ok = "Updated") => { if (await run(() => api(`/api/requests/${r.id}/action`, "POST", { ...data, action }), ok)) { setDlg(null); q.reload(); } };
  return <Load q={q}>{all => { const list = fixedOnly(all), n = (s: string[]) => list.filter((r: Any) => s.includes(r.status)).length;
    const shown = list.filter((r: Any) => f === "all" || (f === "open" ? OPEN_REQ.includes(r.status) : f === "approved" ? ["Approved", "Payment Pending", "Confirmed", "Active"].includes(r.status) : r.status === f));
    return <>
      <Pills label="Filter requests" value={f} set={setF} items={[["all", "All", list.length], ["open", "Awaiting decision", n(OPEN_REQ)], ["approved", "Approved", n(["Approved", "Payment Pending", "Confirmed", "Active"])], ["Completed", "Completed", n(["Completed"])], ["Rejected", "Rejected", n(["Rejected", "Cancelled"])]]} />
      <RequestTable list={shown} actions={(r: Any) => <div className="row nowrap"><Link className="btn ghost sm" to={"/requests/" + r.id}>{t("View Request")}</Link>
        {OPEN_REQ.includes(r.status) && <><button className="btn sm" disabled={busy || !!r.proposal} title={r.proposal ? t("Waiting for the renter to answer your proposal") : undefined} onClick={() => setDlg({ r, kind: "approve" })}>{t("Approve")}</button>
          <button className="btn ghost sm" disabled={busy} onClick={() => setDlg({ r, kind: "negotiate" })}>{t("Negotiate")}</button><button className="btn ghost sm danger-text" disabled={busy} onClick={() => setDlg({ r, kind: "reject" })}>{t("Reject")}</button></>}</div>} />
      <p className="muted note">{t("Partnership agreements created from accepted proposals are listed under Partnership Proposals.")}</p>
      {dlg?.kind === "approve" && <Confirm title="Approve this rental request?" confirm="Approve" busy={busy} onClose={() => setDlg(null)} onYes={() => act(dlg.r, "accept", {}, "Request approved. The renter sees the new status")}
        text={<>{dlg.r.code} · {dlg.r.machine} · {dlg.r.renter}<br />{date(dlg.r.start)} – {date(dlg.r.end)} · {money(dlg.r.total)}<br /><small className="muted">{t("A simulated decision: it prepares a demo agreement for both parties to accept. No real booking or payment is made.")}</small></>} />}
      {dlg?.kind === "reject" && <Confirm title="Reject this rental request?" danger confirm="Reject" note="Reason (shared with the renter)" busy={busy} onClose={() => setDlg(null)} onYes={(note: string) => act(dlg.r, "reject", { note }, "Request rejected")} text={`${dlg.r.code} · ${dlg.r.machine} · ${dlg.r.renter}`} />}
      {dlg?.kind === "negotiate" && <Dialog title="Negotiate this request" onClose={() => setDlg(null)}><Negotiate r={dlg.r} busy={busy} onSend={(v: Any) => act(dlg.r, "propose", v, "Counter-proposal sent. Status: Negotiation")} /></Dialog>}
    </>; }}</Load>;
}
function Negotiate({ r, busy, onSend }: Any) {
  const [v, set] = useState<Any>({ start: r.start, end: r.end, total: String(r.total / 100), note: "" });
  return <form onSubmit={e => { e.preventDefault(); onSend({ ...v, total: toPaisa(v.total) }); }}><p className="muted">{r.code} · {r.machine} · {r.renter}</p>
    <Fields v={v} set={set} fields={[["start", "Start Date", "date*"], ["end", "End Date", "date*"], ["total", "Proposed total (BDT)", "money*"], ["note", "Message to the renter", "area"]]} /><button className="btn" disabled={busy}>{t("Send counter-proposal")}</button></form>;
}

/* ---------- 5.5 Partnership proposals ---------- */
export function ProposalTable({ list, short = false, actions, renter = false }: Any) {
  const head = short ? ["Proposal ID", renter ? "Equipment owner" : "Renter", "Project", "Equipment", "Sharing model", "Owner share", "Status"]
    : ["Proposal ID", renter ? "Equipment owner" : "Renter", "Project", "Equipment", "Product", "Quantity", "Estimated revenue", "Direct costs", "Sharing model", "Owner %", "Estimated owner share", "Completion", "Submitted", "Status", ...(actions ? ["Actions"] : [])];
  return <Table empty="No partnership proposals yet" head={head} rows={list.map((p: Any) => short
    ? [<Link to={"/proposals/" + p.id}>{p.code}</Link>, renter ? p.provider : p.renter, p.project, <MachineCell m={p} />, shareText(p.model), <>{num(p.pct)}% · {money(p.owner_share)}</>, <Badge v={p.status} />]
    : [<Link to={"/proposals/" + p.id}>{p.code}</Link>, renter ? p.provider : p.renter, p.project, <MachineCell m={p} />, p.product, `${num(p.quantity)} ${p.unit}`, money(p.revenue), money(p.costs), shareText(p.model), num(p.pct) + "%", <b>{money(p.owner_share)}</b>, date(p.end), date(p.at), <Badge v={p.status} />, ...(actions ? [actions(p)] : [])])} />;
}
export const ShareExplainer = () => <div className="explain"><div><h3>{t("Revenue Share")}</h3><p>{t("The owner receives the agreed percentage of the estimated project revenue. Costs do not change the owner's amount.")}</p><code>{t("Owner share = Revenue × Owner %")}</code></div>
  <div><h3>{t("Profit Share")}</h3><p>{t("The owner receives the agreed percentage of the profit: revenue minus the agreed direct costs (raw materials, labour, electricity and operating, other agreed costs). Unlisted overheads are not deducted.")}</p><code>{t("Owner share = (Revenue − Direct costs) × Owner %")}</code></div></div>;
export function ProposalActions({ p, done, full = false }: Any) {
  const [busy, run] = useRun(); const [dlg, setDlg] = useState("");
  const act = async (action: string, note = "", ok = "Updated") => { if (await run(() => api(`/api/proposals/${p.id}/action`, "POST", { action, note }), ok)) { setDlg(""); done(); } };
  if (!OPEN_PRP.includes(p.status)) return full ? null : <Link className="btn ghost sm" to={"/proposals/" + p.id}>{t("View Full Proposal")}</Link>;
  return <div className={full ? "row" : "row nowrap"}>{!full && <Link className="btn ghost sm" to={"/proposals/" + p.id}>{t("View Full Proposal")}</Link>}
    {full && p.status === "Pending Review" && <button className="btn ghost sm" disabled={busy} onClick={() => act("review", "", "Marked Under Review")}>{t("Mark Under Review")}</button>}
    <button className="btn sm" disabled={busy} onClick={() => setDlg("accept")}>{t("Accept Proposal")}</button><button className="btn ghost sm" disabled={busy} onClick={() => setDlg("negotiate")}>{t("Request Negotiation")}</button><button className="btn ghost sm danger-text" disabled={busy} onClick={() => setDlg("reject")}>{t("Reject")}</button>
    {dlg === "accept" && <Confirm title="Accept this partnership proposal?" confirm="Accept Proposal" busy={busy} onClose={() => setDlg("")} onYes={(note: string) => act("accept", note, "Proposal accepted. The renter sees the new status")} note="Note to the renter (optional)"
      text={<>{p.code} · {p.project}<br />{shareText(p.model)} · {num(p.pct)}% → <b>{money(p.owner_share)}</b> ({t("estimate")})<br /><small className="muted">{t("A simulated decision, not a legally binding agreement. A demo agreement is prepared for both parties to review.")}</small></>} />}
    {dlg === "negotiate" && <Confirm title="Request negotiation" confirm="Send request" note="What would you like to change?" noteRequired busy={busy} onClose={() => setDlg("")} onYes={(note: string) => act("negotiate", note, "Negotiation requested")} text={`${p.code} · ${p.project}`} />}
    {dlg === "reject" && <Confirm title="Reject this proposal?" danger confirm="Reject" note="Reason (shared with the renter)" busy={busy} onClose={() => setDlg("")} onYes={(note: string) => act("reject", note, "Proposal rejected")} text={`${p.code} · ${p.project}`} />}
  </div>;
}
export function OwnerProposals() {
  const q = useLoad("/api/proposals"); const [f, setF] = useState("all");
  return <Load q={q}>{list => { const n = (s: string[]) => list.filter((p: Any) => s.includes(p.status)).length; const shown = list.filter((p: Any) => f === "all" || (f === "open" ? OPEN_PRP.includes(p.status) : f === "closed" ? ["Rejected", "Withdrawn", "Cancelled"].includes(p.status) : p.status === f));
    return <div className="stack">
      <Stats items={[["Awaiting decision", num(n(OPEN_PRP))], ["Active partnerships", num(n(["Approved"]))], ["Completed", num(n(["Completed"]))], ["Estimated owner share (open + active)", money(list.filter((p: Any) => [...OPEN_PRP, "Approved"].includes(p.status)).reduce((a: number, p: Any) => a + p.owner_share, 0)), "Illustrative estimates from the proposals"]]} />
      <details className="more"><summary>{t("How revenue share and profit share differ")}</summary><div><ShareExplainer /></div></details>
      <Pills label="Filter proposals" value={f} set={setF} items={[["all", "All", list.length], ["open", "Awaiting decision", n(OPEN_PRP)], ["Approved", "Approved", n(["Approved"])], ["Completed", "Completed", n(["Completed"])], ["closed", "Rejected / withdrawn", n(["Rejected", "Withdrawn", "Cancelled"])]]} />
      <ProposalTable list={shown} actions={(p: Any) => <ProposalActions p={p} done={q.reload} />} />
      <p className="muted note">{t("Figures are the renter's estimates. Decisions here are simulated and are not legally binding.")}</p>
    </div>; }}</Load>;
}

/* ---------- 5.6 Asset utilization ---------- */
export function Utilization() {
  const q = useLoad("/api/utilization"); const [edit, setEdit] = useState<Any>(null);
  return <Load q={q}>{rows => { if (!rows.length) return <Empty text="You have not listed a machine yet" to="/owner/add-equipment" cta="Add Equipment" />;
    const avg = Math.round(rows.reduce((a: number, r: Any) => a + r.util, 0) / rows.length), hi = [...rows].sort((a, b) => b.util - a.util), high = rows.filter((r: Any) => r.util >= 60), idle = rows.filter((r: Any) => r.util <= 40);
    return <div className="stack">
      <Notice title="Illustrative utilization data — no live machine monitoring is connected.">{t("No sensors, telemetry or IoT devices are connected. New machines without a set figure use booked days over the last 90 days.")}</Notice>
      <Stats items={[["Average utilization", num(avg) + "%"], [t("Highest utilization") + ": " + hi[0].name.split(" (")[0], num(hi[0].util) + "%"], [t("Most potential idle capacity") + ": " + hi[hi.length - 1].name.split(" (")[0], num(hi[hi.length - 1].idle) + "% " + t("idle")], ["Machines tracked", num(rows.length)]]} />
      <UtilChart rows={rows} title="Machine-by-machine utilization" />
      <div className="card pad"><h2>{t("Utilization interpretation")}</h2>
        <p>{high.length ? <>{t("Higher utilization")}: <b>{high.map((r: Any) => `${r.name} (${num(r.util)}%)`).join(", ")}</b>. {t("These machines are busy most of the time; keep rates firm and plan maintenance windows early.")}</> : t("No machine is above 60% utilization.")}</p>
        <p>{idle.length ? <>{t("Greater potential idle capacity")}: <b>{idle.map((r: Any) => `${r.name} (${num(r.idle)}% ${t("idle")})`).join(", ")}</b>. {t("Consider a lower daily rate, a shorter minimum period or opening a production partnership to attract more use.")}</> : t("No machine is below 40% utilization.")}</p>
        <p className="muted note">{t("Interpretation is generated from the illustrative percentages above using fixed thresholds (60% and 40%). It is not a forecast.")}</p></div>
      <div className="card pad"><h2>{t("Machine-by-machine breakdown")}</h2><Table head={["Machine", "Utilization", "Potential idle share", "Availability", "Daily rental rate", "Partnership", "Source", ""]} rows={rows.map((r: Any) => [<MachineCell m={r} to={"/machines/" + r.id} />, <b>{num(r.util)}%</b>, num(r.idle) + "%", <Avail v={r.availability} />, r.per_day ? money(r.per_day) : <small className="muted">{t("Not offered")}</small>, r.partner_on ? `${num(r.share_pct)}%` : "—", <small>{t(r.source === "illustrative" ? "Illustrative" : "From bookings")}</small>, <button className="btn ghost sm" onClick={() => setEdit(r)}>{t("Adjust Terms")}</button>])} /></div>
      {edit && <Dialog title={t("Adjust Terms") + ": " + edit.name} onClose={() => setEdit(null)}><AdjustTerms m={edit} done={() => { setEdit(null); q.reload(); }} /></Dialog>}
    </div>; }}</Load>;
}
function AdjustTerms({ m, done }: Any) {
  const { meta } = useApp(); const [busy, run] = useRun();
  const [v, set] = useState<Any>({ availability: m.availability, daily: m.daily ? String(m.daily / 100) : "", min_days: m.min_days, partner_on: !!m.partner_on, share_pct: m.share_pct ?? 25 });
  return <form onSubmit={async e => { e.preventDefault(); if (await run(() => api(`/api/machines/${m.id}/terms`, "POST", { ...v, daily: m.fixed_on && v.daily !== "" ? toPaisa(v.daily) : "" }), "Terms updated. The marketplace and dashboard use the new terms")) done(); }}>
    <p className="muted">{t("Simulated change: it updates the listing in this browser's demo data.")}</p>
    <Fields v={v} set={set} fields={[["availability", "Availability", "select*", meta.availability], ...(m.fixed_on ? [["daily", "Daily rental rate (BDT)", "money"]] : []), ["min_days", "Minimum rental period (days)", "number*"]] as Any} />
    <label className="check"><input type="checkbox" checked={v.partner_on} disabled={!m.fixed_on && v.partner_on} onChange={e => set({ ...v, partner_on: e.target.checked })} /><span>{t("Offer as a production partnership")}</span></label>
    {v.partner_on && <Fields v={v} set={set} fields={[["share_pct", "Preferred owner share (%)", "number*"]]} />}
    <button className="btn" disabled={busy}>{t("Save terms")}</button></form>;
}

