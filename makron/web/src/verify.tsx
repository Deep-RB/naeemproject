/* Admin: overview and the separate provider and renter verification workflows. All records are simulated. */
import React, { useState } from "react";
import { t, num, date, api, go, useApp, useRun, Link, Badge, Table, Stats, FileLink, Any } from "./lib";
import { Notice, Confirm, Dialog, Pills, verificationLabel, placeOf } from "./ui";

const WAITING = ["Pending", "Under Review", "Additional Information Requested"];
const CHECKS: Any = { identity: "Company identity matches the documents", registration: "Registration number matches the certificate", address: "Company address is confirmed", contact: "Contact person and details are plausible", caab: "CAAB number matches the CAAB certificate" };
const label = (s: string) => verificationLabel(s);

export function AdminOverview({ d }: Any) {
  const c = d.companies, of = (role: string, st?: string[]) => c.filter((x: Any) => x.role === role && (!st || st.includes(x.status))).length;
  const recent = c.flatMap((x: Any) => x.history.map((h: Any) => ({ ...h, company: x.name, role: x.role, cid: x.id }))).sort((a: Any, b: Any) => String(b.at).localeCompare(String(a.at))).slice(0, 10);
  return <div className="stack">
    <Notice title="Demo Verification Status">{t("Verification records are simulated. MAKRON is not connected to any government registry, and approving a demo company does not verify a real business.")}</Notice>
    <Stats items={[["Total Providers", num(of("provider"))], ["Total Renters", num(of("renter"))], ["Pending Provider Applications", num(of("provider", WAITING))], ["Pending Renter Applications", num(of("renter", WAITING))], ["Approved Providers", num(of("provider", ["Verified"]))], ["Approved Renters", num(of("renter", ["Verified"]))]]} />
    <div className="row"><Link className="btn" to="/admin/providers">{t("Provider Verification")}</Link><Link className="btn ghost" to="/admin/renters">{t("Renter Verification")}</Link></div>
    <div className="card pad"><h2>{t("Recent verification activity")}</h2><ol className="activity">{recent.map((h: Any, i: number) => <li key={i} className="k-verification"><i aria-hidden="true" /><div><Link to={"/admin/" + (h.role === "provider" ? "providers" : "renters") + "?open=" + h.cid}>{h.company}</Link><small>{t(h.role === "provider" ? "Provider" : "Renter")} · {t(label(h.status))}{h.note ? " · " + h.note : ""}</small></div><small className="at">{date(h.at)}</small></li>)}</ol></div>
  </div>;
}

export function VerificationQueue({ d, role, reload, query }: Any) {
  const { refreshMeta, refreshMe, toast } = useApp(); const list = d.companies.filter((c: Any) => c.role === role);
  const [tab, setTab] = useState("pending"); const [open, setOpen] = useState<number>(Number(query?.get("open")) || 0); const [dlg, setDlg] = useState<Any>(null); const [busy, run] = useRun();
  const pending = list.filter((c: Any) => WAITING.includes(c.status)), approved = list.filter((c: Any) => c.status === "Verified"), other = list.filter((c: Any) => !WAITING.includes(c.status) && c.status !== "Verified");
  const shown = tab === "pending" ? pending : tab === "approved" ? approved : other;
  const who = role === "provider" ? "Provider" : "Renter";
  const decide = async (c: Any, decision: string, extra: Any = {}, ok = "Updated") => { if (await run(() => api("/api/admin", "POST", { action: "verify", id: c.id, decision, ...extra }), ok)) { setDlg(null); reload(); refreshMeta(); } };
  const current = list.find((c: Any) => c.id === open);
  /* Demo only: sign in as the company to see the status from its side. The role switch returns to the admin. */
  const openAs = async (c: Any) => {
    const u = d.users.find((x: Any) => x.id === c.user_id);
    try { await api("/api/demo/switch", "POST", { email: u?.email }); await refreshMe(); go(c.role === "provider" ? "/owner/company-profile" : "/sme/profile"); toast(t("Signed in as") + " " + c.name); }
    catch (e: Any) { toast(e.message, true); }
  };
  const actions = (c: Any) => <div className="row nowrap"><button className="btn ghost sm" onClick={() => setOpen(c.id)}>{t("View Details")}</button>
    {["Pending", "Under Review"].includes(c.status) && <><button className="btn sm" disabled={busy} onClick={() => { setOpen(0); setDlg({ c, kind: "approve" }); }}>{t("Approve")}</button><button className="btn ghost sm" disabled={busy} onClick={() => { setOpen(0); setDlg({ c, kind: "info" }); }}>{t("Request Additional Information")}</button></>}
    {[...WAITING, "Verified"].includes(c.status) && <button className="btn ghost sm danger-text" disabled={busy} onClick={() => { setOpen(0); setDlg({ c, kind: "reject" }); }}>{t(c.status === "Verified" ? "Revoke" : "Reject")}</button>}</div>;
  return <div className="stack">
    <Notice title="Demo Verification Status">{t("Applications, registration numbers and documents are illustrative placeholders. Decisions update the shared demo data only.")}</Notice>
    <Pills label={who + " verification"} value={tab} set={setTab} items={[["pending", role === "provider" ? "Pending Providers" : "Pending Renters", pending.length], ["approved", role === "provider" ? "Approved Providers" : "Approved Renters", approved.length], ["other", "Rejected / not submitted", other.length]]} />
    {tab === "pending" && <><h2>{t(role === "provider" ? "Pending Providers" : "Pending Renters")}</h2><Table empty="No applications are waiting" head={[role === "provider" ? "Company" : "SME / company", "Contact person", "Email", "Phone", "Business location", "Business category", "Registration (illustrative)", "Submitted", "Status", "Actions"]}
      rows={shown.map((c: Any) => [<b>{c.name}</b>, c.contact, c.email, c.phone, placeOf(c.city, c.district, c.division), c.business_category || t(c.industry), <small>{c.reg_no}<br />{c.license_no}</small>, date(c.submitted_at), <Badge v={label(c.status)} />, actions(c)])} /></>}
    {tab === "approved" && <><h2>{t(role === "provider" ? "Approved Providers" : "Approved Renters")}</h2><Table empty="No approved accounts yet" head={[role === "provider" ? "Company" : "SME / company", "Contact person", "Business location", "Approval date", "Status", ""]}
      rows={shown.map((c: Any) => [<b>{c.name}</b>, c.contact, placeOf(c.city, c.district, c.division), date(approvedAt(c)), <Badge v="Approved" />, actions(c)])} /></>}
    {tab === "other" && <Table empty="Nothing here" head={["Company", "Contact person", "Business location", "Status", "Reason", ""]} rows={shown.map((c: Any) => [<b>{c.name}</b>, c.contact, placeOf(c.city, c.district, c.division), <Badge v={label(c.status)} />, c.review_note || "—", <button className="btn ghost sm" onClick={() => setOpen(c.id)}>{t("View Details")}</button>])} />}
    {current && <Dialog wide title={current.name} onClose={() => setOpen(0)}><Details c={current} busy={busy} doc={async (data: Any) => { if (await run(() => api("/api/admin", "POST", data), "Updated")) reload(); }} />
      <div className="row dialog-actions">{current.status === "Pending" && <button className="btn ghost" disabled={busy} onClick={() => decide(current, "review", {}, "Marked Under Review")}>{t("Mark Under Review")}</button>}{actions(current)}</div>
      <p className="muted note row between"><span>{t("To see this status from the company's side, open its profile. Use the role switch to return to the admin.")}</span><button type="button" className="btn ghost sm" onClick={() => openAs(current)}>{t("Open company profile (demo sign-in)")}</button></p></Dialog>}
    {dlg?.kind === "approve" && <Approve c={dlg.c} busy={busy} onClose={() => setDlg(null)} onYes={(checks: string[], note: string) => decide(dlg.c, "approve", { checks, note }, `${dlg.c.name} ${t("approved")}`)} />}
    {dlg?.kind === "reject" && <Confirm title={dlg.c.status === "Verified" ? "Revoke this approval?" : "Reject this application?"} danger confirm={dlg.c.status === "Verified" ? "Revoke" : "Reject"} note="Reason (shared with the company)" noteRequired busy={busy} onClose={() => setDlg(null)} onYes={(note: string) => decide(dlg.c, "reject", { note }, "Application rejected")} text={`${dlg.c.name} · ${t(label(dlg.c.status))}`} />}
    {dlg?.kind === "info" && <Confirm title="Request additional information?" confirm="Send request" note="Which information is needed?" noteRequired busy={busy} onClose={() => setDlg(null)} onYes={(note: string) => decide(dlg.c, "info", { note }, "Additional information requested")} text={`${dlg.c.name}: ${t("the status becomes Additional Information Requested until the company resubmits.")}`} />}
  </div>;
}
const approvedAt = (c: Any) => c.history.find((h: Any) => h.status === "Verified")?.at || c.reviewed_at;

function Approve({ c, busy, onClose, onYes }: Any) {
  const [checks, set] = useState<string[]>([]);
  return <Confirm title="Approve this application?" confirm="Approve" busy={busy} ready={checks.length === c.checklist.length} note="Admin note (optional)" onClose={onClose} onYes={(note: string) => onYes(checks, note)}
    text={<>{t("Approving gives")} <b>{c.name}</b> {t("the demo Approved status. Confirm each manual check first.")}</>}>
    <fieldset className="checks-box"><legend>{t("Verification checklist")}</legend>{c.checklist.map((k: string) => <label key={k} className="check"><input type="checkbox" checked={checks.includes(k)} onChange={e => set(e.target.checked ? [...checks, k] : checks.filter(x => x !== k))} /><span>{t(CHECKS[k])}</span></label>)}</fieldset>
    <p className="muted note">{t("Checks are manual and simulated. No external verification service is used.")}</p>
  </Confirm>;
}

function Details({ c, busy, doc }: Any) {
  return <div className="stack details">
    <p className="row"><Badge v={label(c.status)} /><span className="muted">{t(c.role === "provider" ? "Provider" : "Renter")} · {t("Submitted")} {date(c.submitted_at)}{c.reviewed_at ? ` · ${t("Last reviewed")} ${date(c.reviewed_at)}` : ""}</span></p>
    <Notice title="Illustrative Information">{t("This application is simulated demo data. Documents are sample placeholders, not genuine legal documents.")}</Notice>
    <section><h3>{t("Business information")}</h3><dl>{[["Registered Company Name", c.name], ["Business category", c.business_category], ["Industry", t(c.industry)], ["Year established", c.founded], ["Industrial specializations", c.specializations], ["Description", c.description]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></section>
    <section><h3>{t("Contact information")}</h3><dl>{[["Contact person", c.contact], ["Email", c.email], ["Phone", c.phone], ["Website", c.website], ["Company Address", placeOf(c.address, c.city, c.district, c.division)]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></section>
    <section><h3>{t("Registration details (illustrative)")}</h3><dl>{[["Company Registration Number", c.reg_no], ["Trade License Number", c.license_no], ["CAAB Number", c.caab_applicable === "yes" ? c.caab_no : t("Declared not applicable")]].map(([k, v]: Any) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl></section>
    <section><h3>{t("Submitted documents (sample placeholders)")}</h3><Table empty="No documents uploaded" head={["Document", "File", "Status", ""]} rows={c.documents.map((f: Any) => [<>{t(f.doc_type || "Other")}{c.required.includes(f.doc_type) && <small> · {t("required")}</small>}</>, <><FileLink id={f.id}>{f.original}</FileLink> <span className="badge">{t("Sample")}</span></>, <><Badge v={f.review} />{f.note && <p className="note">{f.note}</p>}</>,
      c.status === "Under Review" && f.review !== "Accepted" ? <div className="row nowrap"><button className="btn ghost sm" disabled={busy} onClick={() => doc({ action: "document", id: f.id, status: "Accepted" })}>{t("Accept")}</button></div> : "—"])} /></section>
    <section><h3>{t("Admin notes")}</h3>{c.review_note ? <p className="banner">{c.review_note}</p> : <p className="muted">{t("No notes yet")}</p>}
      <h3>{t("Status history")}</h3><ol className="timeline">{c.history.map((h: Any, i: number) => <li key={i}><b>{t(label(h.status))}</b><small>{date(h.at)} · {h.actor}</small>{h.note && <span>{h.note}</span>}</li>)}</ol></section>
  </div>;
}
