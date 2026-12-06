/* Company profile summary and the Settings page, shared by all three roles. */
import React, { useState } from "react";
import { t, api, fileUrl, useApp, useLoad, Load, Fields, useRun, demo, go, Badge, Any } from "./lib";
import { Notice, RoleSwitch, Confirm, verificationLabel, placeOf } from "./ui";

/* Extra profile details used by the workspace profile pages. */
export const PROFILE_EXTRA: Any[] = [["business_category", "Business category"], ["website", "Website"], ["founded", "Year established", "number"], ["specializations", "Industrial specializations", "area"]];

export function CompanySummary() {
  const { me } = useApp(); const c = me.company; if (!c) return null;
  const rows: [string, Any][] = [["Business category", c.business_category], ["Business location", placeOf(c.city, c.district, c.division)], ["Company address", c.address], ["Contact person", c.contact], ["Email", c.email], ["Phone number", c.phone], ["Website", c.website ? <a href={/^https?:/.test(c.website) ? c.website : "https://" + c.website} target="_blank" rel="noreferrer noopener">{c.website}</a> : null], ["Year established", c.founded], ["Industrial specializations", c.specializations]];
  return <div className="card pad company-card">
    <div className="row">{c.logo_id ? <img className="logo-co" src={fileUrl(c.logo_id)} alt="" /> : <span className="logo-co initials" aria-hidden="true">{c.name.split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("")}</span>}
      <div><h2>{c.name}</h2><p className="row"><span className="muted">{t("Demo Verification Status")}:</span> <Badge v={verificationLabel(c.status)} /></p></div></div>
    {c.description && <p>{c.description}</p>}
    <dl>{rows.map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v || "—"}</dd></div>)}</dl>
    <p className="muted note">{t("Simulated verification record. MAKRON is not connected to any government registry, and no real business has been verified.")}</p>
  </div>;
}

export function Settings() {
  const q = useLoad("/api/settings");
  return <Load q={q}>{s => <SettingsForm key={JSON.stringify(s)} s={s} reload={q.reload} />}</Load>;
}
function SettingsForm({ s, reload }: Any) {
    const { me, refreshMe, theme, setTheme, lang, setLanguage } = useApp(); const [busy, run] = useRun(); const [reset, setReset] = useState(false);
    const [v, set] = useState<Any>({ name: s.name, phone: s.phone }); const [p, setP] = useState<Any>(s.prefs);
    const box = (k: string, label: string, hint = "") => <label className="check" key={k}><input type="checkbox" checked={!!p[k]} onChange={e => setP({ ...p, [k]: e.target.checked })} /><span>{t(label)}{hint && <small className="muted"> · {t(hint)}</small>}</span></label>;
    const save = (e: Any) => { e.preventDefault(); run(async () => { await api("/api/settings", "PUT", { ...v, prefs: p }); await refreshMe(); reload(); }, "Settings saved"); };
    return <form className="stack" onSubmit={save}>
      <div className="card pad"><h2>{t("Account information")}</h2><Fields v={v} set={set} fields={[["name", "Your name", "text*"], ["phone", "Phone number", "tel"]]} />
        <dl><div><dt>{t("Email")}</dt><dd>{s.email}</dd></div><div><dt>{t("Role")}</dt><dd>{t(s.role === "provider" ? "Equipment Owner / Provider" : s.role === "renter" ? "SME / Equipment Renter" : "Platform Administrator")}</dd></div>{me.company && <div><dt>{t("Company")}</dt><dd>{me.company.name}</dd></div>}</dl>
        <p className="muted note">{t("Demo accounts need no password here. Nothing is sent to a server.")}</p></div>
      <div className="card pad"><h2>{t("Notification preferences")}</h2><p className="muted note">{t("Controls the simulated in-app notifications. No email or SMS is sent.")}</p>
        {s.role !== "admin" && box("notify_requests", "Rental request updates")}{s.role !== "admin" && box("notify_proposals", "Partnership proposal updates")}{box("notify_verification", "Verification status changes")}{s.role !== "admin" && box("notify_messages", "New messages")}{box("weekly_summary", "Weekly summary on the overview", "Shown in the app only")}</div>
      {s.role !== "admin" && <div className="card pad"><h2>{t("Privacy")}</h2>{box("show_phone", "Show my phone number to the other party in requests and proposals")}{box("show_profile", "Show my company profile on machine pages")}</div>}
      <div className="card pad"><h2>{t("Interface preferences")}</h2><div className="row">
        <label><span>{t("Theme")}</span><select value={theme} onChange={e => setTheme(e.target.value)}><option value="light">{t("Light")}</option><option value="dark">{t("Dark")}</option></select></label>
        <label><span>{t("Language")}</span><select value={lang} onChange={e => setLanguage(e.target.value)}><option value="en">English</option><option value="bn">বাংলা</option></select></label></div>
        <p className="muted note">{t("Theme and language apply immediately and are remembered in this browser.")}</p></div>
      <div className="row"><button className="btn" disabled={busy}>{t("Save settings")}</button></div>
      <div className="card pad"><h2>{t("Demo role switching")}</h2><p className="muted">{t("Switch between the provider, renter and administrator demo accounts. The shared demo data stays as it is.")}</p><RoleSwitch />
        {demo() && <><h3>{t("Demo data")}</h3><Notice title="Frontend Prototype — Demo Data">{t("All records are simulated and stored only in this browser.")}</Notice><button type="button" className="btn ghost" onClick={() => setReset(true)}>{t("Reset demo data")}</button></>}</div>
      {reset && <Confirm title="Reset all demo data?" danger confirm="Reset demo data" text="Every change made in this browser (listings, requests, proposals, verification decisions) is replaced by the original demo data." onClose={() => setReset(false)} onYes={async () => { demo().resetDemo(); setReset(false); await refreshMe(); go("/"); }} />}
    </form>;
  }
