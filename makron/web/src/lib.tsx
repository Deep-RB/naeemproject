import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { BN } from "./i18n";

export type Any = any;
export const Ctx = createContext<Any>(null);
export const useApp = () => useContext(Ctx);
let LANG = "en";
export const setLang = (l: string) => { LANG = l; };
export const t = (s: string): string => {
  if (LANG !== "bn" || !s) return s;
  if (BN[s]) return BN[s];
  const i = s.indexOf(": ");
  return i > 0 && BN[s.slice(0, i)] ? BN[s.slice(0, i)] + s.slice(i) : s;
};
const loc = () => (LANG === "bn" ? "bn-BD" : "en-IN");
export const num = (n: number) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 2 }).format(n);
export const money = (p: number | null | undefined) => p == null ? "—" : "৳" + new Intl.NumberFormat(loc(), { maximumFractionDigits: 2, minimumFractionDigits: p % 100 ? 2 : 0 }).format(p / 100);
export const date = (s?: string) => s ? new Intl.DateTimeFormat(LANG === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(s.slice(0, 10) + "T00:00:00")) : "—";
export const toPaisa = (v: string) => { const m = /^\s*(\d+)(?:\.(\d{1,2}))?\s*$/.exec(String(v ?? "")); return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0")) : v === "" || v == null ? "" : NaN; };
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

/* In the one-click build a browser backend replaces the server. */
export const demo = (): Any => (globalThis as Any).MAKRON_DEMO;
export const asset = (name: string): string => /^(https?:|data:|blob:)/.test(name) ? name : (globalThis as Any).MAKRON_ASSETS?.[name] || name;
export const fileUrl = (id: number): string => demo() ? demo().fileOf(id)?.data || "" : "/files/" + id;
async function save(filename: string, data: Blob) {
  const d = await (window as Any).claude?.use?.("downloads");
  if (d) return d.save({ filename, data });
  const a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function Doc({ href, className, children }: Any) {
  const { toast } = useApp();
  if (!demo()) return <a href={href} className={className}>{children}</a>;
  return <button type="button" className={className || "link"} onClick={async () => { try { const f = demo().documentFor(href); await save(f.name, f.blob); } catch { toast("Download was not completed", true); } }}>{children}</button>;
}
export function FileLink({ id, children }: Any) {
  if (!demo()) return <a href={"/files/" + id} target="_blank">{children}</a>;
  return <button type="button" className="link" onClick={async () => { const f = demo().fileOf(id); await save(f.original, await (await fetch(f.data)).blob()).catch(() => { }); }}>{children}</button>;
}
const readData = (f: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = no; r.readAsDataURL(f); });
async function demoUpload(file: File, kind: string, docType?: string) {
  const image = /^image\/(png|jpeg)$/.test(file.type);
  if (!image && (file.type !== "application/pdf" || kind === "photo" || kind === "logo")) throw new Error("Only PNG, JPG or PDF files are allowed (photos: PNG or JPG)");
  let data: string;
  if (image) { const b = await createImageBitmap(file), k = Math.min(1, 800 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = b.width * k; c.height = b.height * k; c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height); data = c.toDataURL(file.type, .8); }
  else { if (file.size > 1_000_000) throw new Error("The one-click demo accepts PDF files up to 1 MB"); data = await readData(file); }
  return (await api("/api/upload", "POST", { kind, doc_type: docType, name: file.name, data })).id;
}
export async function api(url: string, method = "GET", data?: Any) {
  if (demo()) return demo().handle(url, method, data);
  const form = data instanceof FormData;
  let r: Response;
  try {
    r = await fetch(url, { method, headers: { "X-Makron": "1", ...(data && !form ? { "Content-Type": "application/json" } : {}) }, body: form ? data : data ? JSON.stringify(data) : undefined });
  } catch { throw new Error("Cannot reach the server"); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error || "Something went wrong");
  return j;
}
export async function upload(file: File, kind: string, docType?: string) { if (demo()) return demoUpload(file, kind, docType); const f = new FormData(); f.append("file", file); f.append("kind", kind); if (docType) f.append("doc_type", docType); return (await api("/api/upload", "POST", f)).id; }

export function useLoad(url: string, dep: Any = null) {
  const [s, set] = useState<Any>({ data: undefined, error: "", url: "" });
  const [n, setN] = useState(0);
  useEffect(() => { let on = true; api(url).then(data => on && set({ data, error: "", url }), e => on && set({ data: undefined, error: e.message, url })); return () => { on = false; }; }, [url, n, dep]);
  const reload = useCallback(() => setN(x => x + 1), []);
  return { data: s.url === url ? s.data : undefined, error: s.url === url ? s.error : "", reload };
}
export function Load({ q, children }: { q: Any; children: (d: Any) => Any }) {
  if (q.error) return <div className="empty"><p className="err">{t(q.error)}</p><button className="btn ghost" onClick={q.reload}>{t("Try again")}</button></div>;
  if (q.data === undefined) return <div className="empty" role="status"><span className="spin" />{t("Loading")}</div>;
  return children(q.data);
}
export const go = (p: string) => { location.hash = p; };
export const Link = ({ to, children, ...p }: Any) => <a href={"#" + to} {...p}>{children}</a>;
export const Empty = ({ text, to, cta }: Any) => <div className="empty"><p>{t(text)}</p>{to && <Link to={to} className="btn">{t(cta)}</Link>}</div>;
const tone: Any = { Verified: "ok", "Under Review": "hot", Hidden: "bad", Visible: "ok", approved: "ok", Confirmed: "ok", Completed: "ok", Paid: "ok", Accepted: "ok", Active: "hot", "Payment Pending": "hot", Due: "hot", Rejected: "bad", rejected: "bad", Cancelled: "bad", Void: "bad" };
export const Badge = ({ v }: { v: string }) => <span className={"badge " + (tone[v] || "")}>{t(v)}</span>;

/* Two-step button, optionally collecting a reason. Browser pop-ups are blocked in some hosted viewers. */
export function Ask({ label, reason, busy, onYes }: Any) {
  const [on, set] = useState(false); const [why, setWhy] = useState("");
  if (!on) return <button type="button" className="btn ghost sm" disabled={busy} onClick={() => set(true)}>{t(label)}</button>;
  return <span className="ask">{reason && <input autoFocus aria-label={t(reason)} placeholder={t(reason)} value={why} maxLength={500} onChange={e => setWhy(e.target.value)} />}
    <button type="button" className="btn sm" disabled={busy || (!!reason && !why.trim())} onClick={() => { set(false); onYes(why.trim()); setWhy(""); }}>{t("Confirm")}: {t(label)}</button>
    <button type="button" className="btn ghost sm" onClick={() => set(false)}>{t("Cancel")}</button></span>;
}
export const Stars = ({ v }: { v: number }) => <span className="stars" role="img" aria-label={`${num(v)} / ${num(5)}`}><span aria-hidden="true">★★★★★</span><i aria-hidden="true" style={{ width: v * 20 + "%" }}>★★★★★</i></span>;
export const Rating = ({ average, count }: Any) => count ? <span className="rating"><Stars v={average} /> <b>{new Intl.NumberFormat(LANG === "bn" ? "bn-BD" : "en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(average)}</b> <small>({num(count)} {t(count === 1 ? "review" : "reviews")})</small></span> : <span className="rating"><small>{t("No reviews yet")}</small></span>;
export const Verified = ({ status }: { status: string }) => status === "Verified" ? <span className="verified" title={t("Demo Verification Status: simulated, not a real-world verification")}>✓ {t("Verified (demo)")}</span> : <Badge v={status === "Unverified" ? "Not verified" : status} />;

export function useRun() {
  const { toast, refresh } = useApp();
  const [busy, set] = useState(false);
  return [busy, async (fn: () => Promise<Any>, ok = "Saved") => {
    set(true);
    try { await fn(); if (ok) toast(ok); refresh(); return true; }
    catch (e: Any) { toast(e.message, true); return false; }
    finally { set(false); }
  }] as const;
}

/* Generic form. Field: [key, label, type, options]. A trailing * on type means required. type "money" is entered in BDT and sent as paisa. */
export type Field = [string, string, string?, Any?];
export function Fields({ fields, v, set }: { fields: Field[]; v: Any; set: (v: Any) => void }) {
  return <div className="fields">{fields.map(([k, label, type = "text", opt]) => {
    const req = type.endsWith("*"), ty = type.replace("*", "");
    const p: Any = { id: "f-" + k, required: req, value: v[k] ?? "", onChange: (e: Any) => set({ ...v, [k]: e.target.value }) };
    return <label key={k} className={ty === "area" ? "wide" : ""}><span>{t(label)}{req && <em> *</em>}</span>
      {ty === "select" ? <select {...p}><option value="">{t("Select")}</option>{(opt || []).map((o: Any) => { const [val, text] = Array.isArray(o) ? o : [o, o]; return <option key={val} value={val}>{t(text)}</option>; })}</select>
        : ty === "area" ? <textarea rows={3} {...p} />
          : <input {...p} type={ty === "money" ? "text" : ty} inputMode={ty === "money" ? "decimal" : undefined} pattern={ty === "money" ? "\\s*\\d+(\\.\\d{1,2})?\\s*" : undefined} step={ty === "number" ? "any" : undefined} min={ty === "number" ? 0 : undefined} title={ty === "money" ? t("Amount in BDT") : undefined} />}
    </label>;
  })}</div>;
}
export function Form({ fields, initial = {}, submit, onSubmit, ok, children, reset }: Any) {
  const [v, set] = useState<Any>(initial); const [busy, run] = useRun();
  return <form onSubmit={async e => {
    e.preventDefault();
    const out = { ...v }; fields.forEach(([k, , ty]: Field) => { if (ty?.startsWith("money")) out[k] = toPaisa(out[k]); });
    if (await run(() => onSubmit(out), ok) && reset) set(initial);
  }}><Fields fields={fields} v={v} set={set} />{children}<button className="btn" disabled={busy}>{busy ? t("Please wait") : t(submit)}</button></form>;
}
export const More = ({ title, children, open }: Any) => <details className="more" open={open}><summary>{t(title)}</summary><div>{children}</div></details>;
export const Table = ({ head, rows, empty = "Nothing here yet" }: Any) => !rows.length ? <Empty text={empty} /> :
  <div className="scroll"><table><thead><tr>{head.map((h: string, i: number) => <th key={i}>{t(h)}</th>)}</tr></thead><tbody>{rows.map((r: Any[], i: number) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
export const Stats = ({ items }: { items: [string, Any, string?][] }) => <div className="stats">{items.map(([l, v, h]) => <div className="card stat" key={l} title={h ? t(h) : undefined}><b>{v}</b><span>{t(l)}</span></div>)}</div>;
export const Bars = ({ data, fmt = num, empty = "No data for this period" }: Any) => {
  if (!data.length) return <Empty text={empty} />;
  const max = Math.max(...data.map((d: Any) => d.value), 1);
  return <ul className="bars">{data.map((d: Any) => <li key={d.label}><span>{d.label}</span><div><i style={{ width: (100 * d.value / max) + "%" }} /></div><b>{fmt(d.value)}</b></li>)}</ul>;
};
