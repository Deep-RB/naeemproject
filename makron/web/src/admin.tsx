import React, { useState } from "react";
import { t, num, money, date, api, useApp, useLoad, Load, Link, Badge, Form, useRun, Table, More, Doc, FileLink, Stats, Bars, Rating, Stars, Verified, Ask, Any } from "./lib";
import { Shell } from "./dash";
import { ImpactStats } from "./public";
import { AdminOverview, VerificationQueue } from "./verify";
import { Settings } from "./settings";

export const ADMIN_NAV = [["overview", "Overview"], ["providers", "Provider Verification"], ["renters", "Renter Verification"], ["settings", "Settings"]];
const MORE = [["analytics", "Platform Analytics"], ["companies", "All companies"], ["users", "Users"], ["machines", "Machine Listings"], ["categories", "Categories"], ["requests", "Rental Requests"], ["agreements", "Agreements"], ["payments", "Payments"], ["reviews", "Reviews"], ["chat", "Chat Assistant"], ["disputes", "Disputes"]];
const CHECKS: Any = { identity: "Company identity matches the documents", registration: "Registration number matches the certificate", address: "Company address is confirmed", contact: "Contact person and details are plausible", caab: "CAAB number matches the CAAB certificate" };
function Company({ c, act, busy }: Any) {
  const [checks, set] = useState<string[]>([]); const [note, setNote] = useState("");
  const reviewing = c.status === "Under Review"; const status = c.status === "Unverified" ? "Not submitted" : c.status;
  return <More title={`${c.name} · ${t(status)}`}>
    <p><Verified status={c.status} /> · {t(c.role)} · {c.documents.length} {t("documents")}</p>
    <dl>{[["Registered Company Name", c.name], ["Company Registration Number", c.reg_no], ["Trade License Number", c.license_no], ["CAAB Number", c.caab_applicable === "yes" ? c.caab_no : c.caab_applicable === "no" ? t("Declared not applicable") : t("Not declared")], ["Company Address", `${c.address}, ${c.district}`], ["Contact Person", c.contact], ["Phone Number", c.phone], ["Company Email", c.email], ["Industry", t(c.industry)]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl>
    {c.review_note && <p className="banner">{t("Reason")}: {c.review_note}</p>}
    <Table empty="No documents uploaded" head={["Document", "File", "Status", "Actions"]} rows={c.documents.map((f: Any) => [<>{t(f.doc_type || "Other")}{c.required.includes(f.doc_type) && <small> · {t("required")}</small>}</>, <FileLink id={f.id}>{f.original}</FileLink>, <><Badge v={f.review} />{f.note && <p className="note">{f.note}</p>}</>,
      reviewing ? <div className="row"><button className="btn ghost sm" disabled={busy} onClick={() => act({ action: "document", id: f.id, status: "Accepted" })}>{t("Accept")}</button><Ask label="Reject" reason="Reason for rejecting this document" busy={busy} onYes={(note: string) => act({ action: "document", id: f.id, status: "Rejected", note })} /></div> : "—"])} />
    {c.status === "Pending" && <button className="btn" disabled={busy} onClick={() => act({ action: "company", id: c.id, status: "Under Review" })}>{t("Start review")}</button>}
    {reviewing && <><h3>{t("Verification checklist")}</h3><p className="muted note">{t("Checks are manual. MAKRON is not connected to any government registry.")}</p>{c.checklist.map((k: string) => <label key={k} className="check"><input type="checkbox" checked={checks.includes(k)} onChange={e => set(e.target.checked ? [...checks, k] : checks.filter(x => x !== k))} /><span>{t(CHECKS[k])}</span></label>)}
      <button className="btn" disabled={busy} onClick={() => act({ action: "company", id: c.id, status: "Verified", checks })}>{t("Approve and verify")}</button></>}
    {["Pending", "Under Review", "Verified"].includes(c.status) && <div className="reject"><label><span>{t(c.status === "Verified" ? "Reason for removing verification" : "Reason for rejection")}</span><textarea rows={2} value={note} onChange={e => setNote(e.target.value)} /></label><button className="btn ghost" disabled={busy || !note.trim()} onClick={() => act({ action: "company", id: c.id, status: "Rejected", note })}>{t(c.status === "Verified" ? "Remove verification" : "Reject request")}</button></div>}
    {!!c.history.length && <><h3>{t("Status history")}</h3><ol className="timeline">{c.history.map((h: Any, i: number) => <li key={i}><b>{t(h.status === "Unverified" ? "Not submitted" : h.status)}</b><small>{date(h.at)} · {h.actor}</small>{h.note && <span>{t(h.note)}</span>}</li>)}</ol></>}
  </More>;
}
function Companies({ list, act, busy }: Any) {
  const [f, set] = useState("queue");
  const shown = list.filter((c: Any) => f === "all" || (f === "queue" ? ["Pending", "Under Review"].includes(c.status) : c.status === f));
  const n = (s: string) => num(list.filter((c: Any) => c.status === s).length);
  return <><Stats items={[["Pending", n("Pending")], ["Under Review", n("Under Review")], ["Verified", n("Verified")], ["Rejected", n("Rejected")]]} />
    <div className="row"><select aria-label={t("Status")} value={f} onChange={e => set(e.target.value)}><option value="queue">{t("Waiting for a decision")}</option><option value="all">{t("All companies")}</option>{["Verified", "Rejected", "Unverified"].map(s => <option key={s} value={s}>{t(s === "Unverified" ? "Not submitted" : s)}</option>)}</select></div>
    {shown.length ? shown.map((c: Any) => <Company key={c.id} c={c} act={act} busy={busy} />) : <Table head={[]} rows={[]} empty="No companies in this list" />}</>;
}

export function Admin({ tab, query }: Any) {
  const { meta, refreshMeta } = useApp(); const q = useLoad("/api/admin"); const [busy, run] = useRun(); const [role, setRole] = useState("");
  const act = async (data: Any) => { await run(() => api("/api/admin", "POST", data), "Updated"); q.reload(); refreshMeta(); };
  const B = (label: string, data: Any) => <button className="btn ghost sm" disabled={busy} onClick={() => act(data)}>{t(label)}</button>;
  const all = [...ADMIN_NAV, ...MORE], key = all.some(n => n[0] === tab) ? tab : "overview";
  return <Shell base="/admin" nav={ADMIN_NAV} more={MORE} tab={key} title={all.find(n => n[0] === key)![1]} sub={t("Platform Administrator · MAKRON demo")}><Load q={q}>{d => {
    const v: Any = {
      overview: () => <AdminOverview d={d} />,
      providers: () => <VerificationQueue key="p" d={d} role="provider" reload={q.reload} query={query} />,
      renters: () => <VerificationQueue key="r" d={d} role="renter" reload={q.reload} query={query} />,
      analytics: () => <ImpactStats d={d.stats} />,
      users: () => <><select aria-label={t("Role")} value={role} onChange={e => setRole(e.target.value)}><option value="">{t("All users")}</option><option value="provider">{t("Providers")}</option><option value="renter">{t("Renters")}</option></select>
        <Table head={["Name", "Email", "Role", "Company", "Account", ""]} rows={d.users.filter((u: Any) => !role || u.role === role).map((u: Any) => [u.name, u.email, t(u.role), u.company || "—", t(u.suspended ? "Suspended" : "Active"), u.role !== "admin" && B(u.suspended ? "Restore" : "Suspend", { action: "suspend", id: u.id })])} /></>,
      companies: () => <Companies list={d.companies} act={act} busy={busy} />,
      machines: () => <Table head={["Machine", "Provider", "Industry", "Status", "Actions"]} rows={d.machines.map((m: Any) => [<Link to={"/machines/" + m.id}>{m.name}</Link>, <>{m.provider}<br /><Verified status={m.verification} /></>, t(m.industry), <Badge v={m.status} />, <div className="row">{B("Approve", { action: "machine", id: m.id, status: "approved" })}{B("Reject", { action: "machine", id: m.id, status: "rejected" })}</div>])} />,
      categories: () => <><Form submit="Add category" reset fields={[["industry", "Industry", "select*", meta.industries], ["name", "Subcategory", "text*"]]} onSubmit={async (x: Any) => { await api("/api/admin", "POST", { ...x, action: "add_category" }); q.reload(); refreshMeta(); }} />
        <Table head={["Industry", "Subcategory", ""]} rows={d.categories.map((c: Any) => [t(c.industry), t(c.name), B("Remove", { action: "delete_category", id: c.id })])} /></>,
      requests: () => <Table head={["Request", "Machine", "Provider", "Renter", "Status"]} rows={d.requests.map((r: Any) => [<Link to={"/requests/" + r.id}>#{r.id}</Link>, r.machine, r.provider, r.renter, <Badge v={r.status} />])} />,
      agreements: () => <Table head={["Request", "Version", "Provider accepted", "Renter accepted", ""]} rows={d.agreements.map((a: Any) => [<Link to={"/requests/" + a.request_id}>#{a.request_id}</Link>, num(a.version), date(a.provider_at), date(a.renter_at), <Doc href={`/api/agreements/${a.request_id}/pdf`}>PDF</Doc>])} />,
      payments: () => <><p className="banner">{t("DEMO PAYMENT — No real money will be charged.")}</p><Table head={["Request", "Type", "Amount", "Status", "Reference"]} rows={d.payments.map((p: Any) => [<Link to={"/requests/" + p.request_id}>#{p.request_id}</Link>, t(p.kind), money(p.amount), <Badge v={p.status} />, p.ref || "—"])} /></>,
      reviews: () => <><h2>{t("Ratings by machine")}</h2><Table empty="No reviews yet" head={["Machine", "Provider", "Rating"]} rows={d.ratings.map((m: Any) => [<Link to={"/machines/" + m.id}>{m.name}</Link>, m.provider, <Rating average={m.rating} count={m.review_count} />])} />
        <h2>{t("All reviews")}</h2><Table empty="No reviews yet" head={["Machine", "Written by", "Rating", "Review", "Status", "Actions"]} rows={d.reviews.map((r: Any) => [<Link to={"/machines/" + r.machine_id}>{r.machine}</Link>, <>{r.author_name}<br /><small>{t(r.author_role)} · {date(r.at)}</small></>, <Stars v={r.rating} />, r.body || "—", <><Badge v={r.hidden ? "Hidden" : "Visible"} />{r.hidden_reason && <p className="note">{r.hidden_reason}</p>}</>,
          <div className="row">{r.hidden ? B("Restore", { action: "restore_review", id: r.id }) : <Ask label="Hide" reason="Reason for hiding this review" busy={busy} onYes={(reason: string) => act({ action: "hide_review", id: r.id, reason })} />}<Ask label="Remove" busy={busy} onYes={() => act({ action: "delete_review", id: r.id })} /></div>])} /></>,
      chat: () => <><p className="banner">{t(d.chat.engine === "ai" ? "An AI service is configured to read visitor questions. Recommendations still come only from listed machines." : "Rule-based assistant. No AI service is connected.")}</p>
        <Stats items={[["Questions asked", num(d.chat.total)]]} /><div className="card pad"><h2>{t("Outcomes")}</h2><Bars data={d.chat.outcomes.map((x: Any) => ({ ...x, label: t(({ matched: "Machines recommended", clarify: "Asked a follow-up", none: "Nothing suitable", info: "Information answer" } as Any)[x.label]) }))} /></div>
        <div className="card pad"><h2>{t("Sectors asked about")}</h2><Bars data={d.chat.sectors.map((x: Any) => ({ ...x, label: t(x.label) }))} /></div>
        <h2>{t("Recent questions")}</h2><p className="muted note">{t("No account or network address is stored. Emails and long numbers are masked.")}</p><Table empty="No questions yet" head={["Date", "Question", "Sector", "Results", "Engine"]} rows={d.chat.recent.map((x: Any) => [date(x.at), x.query, x.industry ? t(x.industry) : "—", num(x.results), x.engine === "ai" ? "AI" : t("Rules")])} /></>,
      disputes: () => !d.disputes.length ? <Table head={[]} rows={[]} empty="No disputes or complaints" /> : <>{d.disputes.map((x: Any) => <More key={x.id} open={x.status === "Open"} title={`#${x.request_id} · ${t(x.category)} · ${t(x.status)}`}><p>{x.author_name}: {x.details}</p><p><Link to={"/requests/" + x.request_id}>{t("Open")}</Link> {x.evidence_id && <FileLink id={x.evidence_id}>{t("Evidence")}</FileLink>}</p>
        <Form submit="Save decision" initial={{ status: x.status === "Open" ? "Under Review" : x.status, resolution: x.resolution || "", refund: x.refund }} fields={[["status", "Status", "select*", ["Under Review", "Resolved", "Rejected"]], ["refund", "Refund Status", "select*", ["Not decided", "No refund", "Refund pending", "Refunded (demo)"]], ["cancel_booking", "Cancel the booking", "select", [["1", "Yes"]]], ["resolution", "Resolution under the agreed terms", "area*"]]} onSubmit={async (y: Any) => { await api("/api/admin", "POST", { ...y, action: "dispute", id: x.id }); q.reload(); }} /></More>)}</>,
      settings: () => <div className="stack"><Settings /><div className="card pad"><h2>{t("Platform settings")}</h2><Form submit="Save changes" initial={d.settings} fields={[["require_approval", "New listings need admin approval", "select*", [["1", "Yes"], ["0", "No"]]], ["cancellation_policy", "Cancellation Policy", "area*"], ["contact_email", "Contact email", "email*"]]} onSubmit={async (y: Any) => { await api("/api/admin", "POST", { ...y, action: "settings" }); q.reload(); refreshMeta(); }} /></div></div>,
    };
    return v[key](); }}</Load></Shell>;
}
