/* Shared pieces for the provider, renter and admin workspaces. */
import React, { useEffect, useRef, useState } from "react";
import { t, num, money, date, api, asset, fileUrl, useApp, Link, go, Badge, Any } from "./lib";
import { Art } from "./market";

export const ROLE_HOME: Any = { provider: "/owner/overview", renter: "/sme/overview", admin: "/admin/overview" };
export const roleHome = (me: Any) => ROLE_HOME[me?.role] || "/";

/* Switch the signed-in demo account. The shared demo data is kept as it is. */
export function useSwitch() {
  const { refreshMe, toast } = useApp();
  return async (role: string) => {
    try { const u = await api("/api/demo/switch", "POST", { role }); await refreshMe(); go(ROLE_HOME[u.role]); toast(t("Switched to") + " " + t(LABEL[role])); }
    catch (e: Any) { toast(e.message, true); }
  };
}
const LABEL: Any = { provider: "Provider Demo", renter: "Renter Demo", admin: "Admin Demo" };
export function RoleSwitch({ compact = false }: Any) {
  const { me } = useApp(); const to = useSwitch();
  return <div className={"role-switch" + (compact ? " compact" : "")} role="group" aria-label={t("Switch demo role")}>
    {!compact && <span>{t("Switch demo role")}</span>}
    {["provider", "renter", "admin"].map(r => <button key={r} type="button" className={"btn sm " + (me?.role === r ? "" : "ghost")} aria-pressed={me?.role === r} onClick={() => to(r)}>{compact ? t({ provider: "Provider", renter: "Renter", admin: "Admin" }[r] as string) : t("Switch to") + " " + t(LABEL[r])}</button>)}
  </div>;
}

/* Small notices that say plainly what is simulated. */
export const Notice = ({ title, children }: Any) => <div className="banner notice" role="note"><b>{t(title)}</b>{children && <span> {typeof children === "string" ? t(children) : children}</span>}</div>;

/* Modal dialog with focus kept inside; Escape or the backdrop closes it. */
export function Dialog({ title, onClose, children, wide = false }: Any) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null; const el = ref.current!;
    (el.querySelector("input,select,textarea,button:not(.x)") as HTMLElement | null)?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") { const f = [...el.querySelectorAll<HTMLElement>("button,input,select,textarea,a[href]")].filter(x => !(x as Any).disabled); if (!f.length) return; const a = f[0], b = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); } }
    };
    addEventListener("keydown", key); document.body.classList.add("modal-open");
    return () => { removeEventListener("keydown", key); document.body.classList.remove("modal-open"); prev?.focus?.(); };
  }, []);
  return <div className="modal" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={"dialog card" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label={t(title)} ref={ref}>
      <div className="row between dialog-head"><h2>{t(title)}</h2><button type="button" className="x" aria-label={t("Close")} onClick={onClose}>✕</button></div>
      <div className="dialog-body">{children}</div></div></div>;
}

/* Confirmation dialog for important actions; optionally asks for a note. */
export function Confirm({ title, text, confirm, note, noteRequired, danger, busy, onYes, onClose, children, ready = true }: Any) {
  const [why, setWhy] = useState("");
  return <Dialog title={title} onClose={onClose}>
    {text && <p>{typeof text === "string" ? t(text) : text}</p>}{children}
    {note && <label><span>{t(note)}{noteRequired && <em> *</em>}</span><textarea rows={3} value={why} maxLength={800} onChange={e => setWhy(e.target.value)} /></label>}
    <div className="row dialog-actions"><button type="button" className="btn ghost" onClick={onClose}>{t("Cancel")}</button>
      <button type="button" className={"btn" + (danger ? " danger" : "")} disabled={busy || !ready || (noteRequired && !why.trim())} onClick={() => onYes(why.trim())}>{t(confirm)}</button></div>
  </Dialog>;
}

/* Status tracker: Submitted → Under Review → Negotiation → Approved (→ Completed), showing the real current status. */
const REQ_STEPS = ["Submitted", "Under Review", "Negotiation", "Approved", "Completed"];
const STAGE: Any = { Pending: 0, "Pending Review": 0, "Under Review": 1, Negotiation: 2, Approved: 3, "Payment Pending": 3, Confirmed: 3, Active: 3, Completed: 4 };
export function Tracker({ status, history = [], partnership = false }: { status: string; history?: string[]; partnership?: boolean }) {
  const ended = ["Rejected", "Withdrawn", "Cancelled"].includes(status);
  const seen = new Set([0, ...history.map(h => STAGE[h]).filter((x: Any) => x != null)]);
  const at = ended ? Math.max(...seen) : STAGE[status] ?? 0;
  const steps = REQ_STEPS.slice(0, partnership && status !== "Completed" ? 4 : 5);
  return <ol className="tracker" aria-label={t("Status tracker")}>
    {steps.map((s, i) => {
      const past = i < at || (ended && i === at), here = !ended && i === at, skipped = past && !seen.has(i), done = (past && !skipped) || (here && i === steps.length - 1);
      return <li key={s} className={[done && "done", here && "here", skipped && "skipped"].filter(Boolean).join(" ")} aria-current={here ? "step" : undefined}>
        <i aria-hidden="true">{done ? "✓" : skipped ? "–" : num(i + 1)}</i><span>{t(s)}{here && STAGE[status] === i && !["Pending", "Pending Review", s].includes(status) ? ` · ${t(status)}` : ""}</span>{skipped && <small>{t("Skipped")}</small>}</li>;
    })}
    {ended && <li className="here end" aria-current="step"><i aria-hidden="true">✕</i><span>{t(status)}</span></li>}
  </ol>;
}

/* Machine photo thumbnail with a fallback illustration. */
export function Thumb({ m, big = false }: Any) {
  const src = m.photo ? fileUrl(m.photo) : m.image ? asset(m.image) : m.photos?.[0] ? fileUrl(m.photos[0]) : "";
  const [bad, setBad] = useState("");
  return src && bad !== src ? <img className={"thumb" + (big ? " big" : "")} src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(src)} /> : <span className={"thumb art" + (big ? " big" : "")} aria-hidden="true"><Art industry={m.industry} /></span>;
}
export const MachineCell = ({ m, to }: Any) => <span className="mcell"><Thumb m={m} />{to ? <Link to={to}>{m.machine || m.name}</Link> : <b>{m.machine || m.name}</b>}</span>;

export const Avail = ({ v }: { v: string }) => <span className={"avail " + ({ Available: "ok", "Limited Availability": "mid", "Currently Unavailable": "no" } as Any)[v]}>{t(v || "Available")}</span>;
export const shareText = (model: string) => t(model === "revenue" ? "Revenue Share" : model === "profit" ? "Profit Share" : "Revenue or Profit Share");
export const amount = (r: Any) => r.type === "Partnership" || r.rent_type === "profit" ? (r.total ? money(r.total) : t("Partnership")) : money(r.total);
export const duration = (a: string, b: string) => { const n = Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1; return `${num(n)} ${t(n === 1 ? "day" : "days")}`; };
export const when = (s?: string) => date(s);
/* "Keraniganj, Dhaka" + "Dhaka" → "Keraniganj, Dhaka" */
export const placeOf = (...parts: Any[]) => [...new Set(parts.filter(Boolean).flatMap(x => String(x).split(",").map(s => s.trim())).filter(Boolean))].join(", ");

/* Filter pills that work like tabs. */
export function Pills({ value, set, items, label }: Any) {
  return <div className="pills" role="tablist" aria-label={t(label)}>{items.map(([k, l, n]: Any) => <button key={k} role="tab" type="button" aria-selected={value === k} className={value === k ? "on" : ""} onClick={() => set(k)}>{t(l)}{n != null && <span className="count">{num(n)}</span>}</button>)}</div>;
}

/* Timeline of recent activity from the shared data. */
export function Activity({ items, empty = "No recent activity" }: Any) {
  if (!items.length) return <p className="muted">{t(empty)}</p>;
  return <ol className="activity">{items.map((a: Any, i: number) => <li key={i} className={"k-" + a.kind}><i aria-hidden="true" /><div><Link to={a.link}>{t(a.title)}</Link><small>{a.detail}</small></div><small className="at">{date(a.at)}</small></li>)}</ol>;
}

export const StatusBadge = ({ v }: { v: string }) => <Badge v={v} />;
export const verificationLabel = (s: string) => s === "Verified" ? "Approved" : s === "Unverified" ? "Not submitted" : s;
