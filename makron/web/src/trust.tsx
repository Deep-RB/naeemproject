import React, { useState } from "react";
import { verificationLabel } from "./ui";
import { t, num, date, api, upload, useApp, useLoad, Load, Link, Badge, Form, useRun, Table, Empty, FileLink, Stars, Rating, Ask, Any } from "./lib";

export const DOC_TYPES = ["Company registration certificate", "Trade licence", "CAAB certificate", "Address proof", "Authorised person ID", "Other"];
const SCORES: [string, string][] = [["rating", "Overall rating (1–5)"], ["quality", "Machine Quality"], ["reliability", "Provider Reliability"], ["communication", "Communication"], ["timeliness", "Timeliness"]];
export const scoreFields = (labels: [string, string][] = SCORES): Any[] => [...labels.map(([k, l]) => [k, l, "select*", ["5", "4", "3", "2", "1"]]), ["body", "Written Review", "area"]];

/* A review with edit and delete for its author. */
export function Review({ r, mine, changed, labels, title }: Any) {
  const [edit, set] = useState(false); const [busy, run] = useRun();
  return <blockquote className="review"><div className="row between"><span><Stars v={r.rating} /> <b>{title ?? r.author_name}</b></span><small>{date(r.at)}{r.updated ? " · " + t("edited") : ""}</small></div>
    <p>{r.body || <span className="muted">{t("No written feedback")}</span>}</p>
    <small>{(labels || SCORES).slice(1).map(([k, l]: Any) => `${t(l)} ${num(r[k])}`).join(" · ")}</small>
    {!!r.hidden && <p className="err note">{t("Hidden by an administrator")}{r.hidden_reason ? ": " + r.hidden_reason : ""}</p>}
    {mine && !r.hidden && (edit ? <Form fields={scoreFields(labels)} submit="Save changes" ok="Review updated" initial={Object.fromEntries([...SCORES.map(([k]) => [k, String(r[k])]), ["body", r.body]])}
      onSubmit={async (v: Any) => { await api("/api/reviews/" + r.id, "PUT", v); set(false); changed(); }}><button type="button" className="link" onClick={() => set(false)}>{t("Cancel")}</button></Form>
      : <div className="row"><button className="btn ghost sm" onClick={() => set(true)}>{t("Edit review")}</button><Ask label="Delete review" busy={busy} onYes={async () => { if (await run(() => api("/api/reviews/" + r.id, "DELETE"), "Review deleted")) changed(); }} /></div>)}
  </blockquote>;
}

export function MachineReviews({ id, canReview, changed }: Any) {
  const [sort, set] = useState("recent"); const q = useLoad(`/api/machines/${id}/reviews?sort=${sort}`);
  const reload = () => { q.reload(); changed(); };
  return <div className="card pad" id="reviews"><div className="row between"><h2>{t("Reviews and Ratings")}</h2>
    <select aria-label={t("Sort reviews")} value={sort} onChange={e => set(e.target.value)}><option value="recent">{t("Most Recent")}</option><option value="high">{t("Highest Rated")}</option><option value="low">{t("Lowest Rated")}</option></select></div>
    <p className="muted note">{t("Only renters who completed a rental of this machine can review it.")}</p>
    {canReview && <p><Link className="btn sm" to={"/requests/" + canReview}>{t("Review your completed rental")}</Link></p>}
    <Load q={q}>{d => !d.count ? <Empty text="No reviews yet" /> : <><div className="summary"><div><b className="avg">{num(d.average)}<small> / {num(5)}</small></b><Rating average={d.average} count={d.count} /></div>
      <ul className="bars">{d.breakdown.map((x: Any) => <li key={x.stars}><span>{num(x.stars)} ★</span><div><i style={{ width: 100 * x.count / d.count + "%" }} /></div><b>{num(x.count)}</b></li>)}</ul></div>
      {d.items.map((r: Any) => <Review key={r.id} r={r} mine={r.mine} changed={reload} />)}</>}</Load></div>;
}

/* Why verification matters, shown wherever an unverified company meets a restriction. */
export function VerifyNotice({ text }: { text?: string }) {
  const { me } = useApp(); const s = me?.company?.status;
  if (!me || me.role === "admin" || s === "Verified") return null;
  return <div className="banner verify" role="note"><b>{t(s === "Pending" || s === "Under Review" ? "Verification in progress" : s === "Rejected" ? "Verification was rejected" : s === "Additional Information Requested" ? "Additional information requested" : "Your company is not verified")}</b>
    <p>{t(text || (me.role === "provider" ? "Listings can be saved but are published only after your company is verified. Rental agreements also need verification." : "You can browse and send requests. Accepting a rental agreement needs a verified company."))} {t("Verification confirms who each company is before machines and agreements change hands.")}</p>
    <Link className="btn sm" to="/profile">{t("Go to verification")}</Link></div>;
}

export function Verification() {
  const { refreshMe } = useApp(); const q = useLoad("/api/company/verification"); const [busy, run] = useRun(); const [type, setType] = useState(DOC_TYPES[0]);
  return <div className="card pad"><h2>{t("Company Verification")}</h2><Load q={q}>{v => <>
    <p className="row"><span className="muted">{t("Demo Verification Status")}:</span> <Badge v={verificationLabel(v.status)} /></p>
    {["Rejected", "Additional Information Requested"].includes(v.status) && v.note && <p className="banner">{t(v.status === "Rejected" ? "Reason" : "Information requested")}: {v.note}</p>}
    <p className="muted">{t({ Unverified: "Upload the required documents and submit them for review.", Pending: "Submitted. Waiting for an administrator to start the review.", "Under Review": "An administrator is reviewing your information.", Verified: "Your company is approved in the demo. Changing identity details removes the badge until it is reviewed again.", Rejected: "Correct the problem, upload new documents and submit again.", "Additional Information Requested": "The administrator asked for more information. Update your details or documents and submit again." }[v.status as string] || "")}</p>
    <h3>{t("Required documents")}</h3><ul className="checks">{v.required.map((d: string) => <li key={d} className={v.missing.includes(d) ? "" : "ok"}>{v.missing.includes(d) ? "○" : "✓"} {t(d)}</li>)}</ul>
    <Table empty="No documents uploaded" head={["Document", "File", "Status"]} rows={v.documents.map((d: Any) => [t(d.doc_type || "Other"), <FileLink id={d.id}>{d.original}</FileLink>, <><Badge v={d.review} />{d.note && <p className="note">{d.note}</p>}</>])} />
    <div className="fields"><label><span>{t("Document type")}</span><select value={type} onChange={e => setType(e.target.value)}>{DOC_TYPES.map(d => <option key={d} value={d}>{t(d)}</option>)}</select></label>
      <label><span>{t("Choose file")} (PDF/PNG/JPG)</span><input type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={busy} onChange={async e => { const input = e.target, f = input.files?.[0]; if (f && await run(() => upload(f, "doc", type), "File uploaded")) q.reload(); input.value = ""; }} /></label></div>
    {["Unverified", "Rejected", "Additional Information Requested"].includes(v.status) && <button className="btn" disabled={busy} onClick={async () => { if (await run(async () => { await api("/api/company/submit", "POST", {}); await refreshMe(); }, "Sent for verification")) q.reload(); }}>{t("Submit for verification")}</button>}
    {!!v.history.length && <><h3>{t("Status history")}</h3><ol className="timeline">{v.history.map((h: Any, i: number) => <li key={i}><b>{t(verificationLabel(h.status))}</b><small>{date(h.at)}</small>{h.note && <span>{t(h.note)}</span>}</li>)}</ol></>}</>}</Load></div>;
}
