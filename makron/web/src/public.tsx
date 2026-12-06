import React, { useState } from "react";
import { t, num, money, api, upload, useApp, useLoad, Load, Link, go, Fields, Form, Badge, Stats, Empty, useRun, More, demo, asset, Any } from "./lib";
import { Grid, Art } from "./market";
import { DOC_TYPES } from "./trust";
import { roleHome } from "./ui";

export const STEPS = [["List or search", "Providers list idle machines. Renters search by industry, place, price and dates."], ["Request and negotiate", "Send a request, agree on price and dates, and clarify details in messages."], ["Agree, then pay", "Both parties accept the same agreement version before any payment opens."], ["Produce and review", "Use the machine, complete the rental and review each other."]];
export const WHY = [["Access without purchase", "Pay for the time you need instead of buying costly equipment."], ["Earn from idle capacity", "Turn unused machine hours into rental income."], ["Clear agreements", "Responsibilities, payment terms and versions are recorded."], ["Company verification", "Administrators review trade documents before marking a company verified."]];
const FAQ = [["Who pays on MAKRON?", "The renter pays the rental charge to use a provider's machine."], ["How are fixed-rent payments split?", "At the provider's factory: 40% advance and 60% after the work. At the renter's factory: 100% of the rental charge before collection. It is never the purchase price of the machine."], ["How does profit share work?", "The percentage, calculation method, payment date, advance and reporting are agreed first. The 40% and 100% rules do not apply."], ["Is real money charged?", "No. This demonstration records demo payments only."]];
export const Faq = () => <>{FAQ.map(([q, a]) => <More key={q} title={q}><p>{t(a)}</p></More>)}</>;
export const Steps = () => <ol className="grid steps">{STEPS.map(([a, b], i) => <li className="card pad" key={a}><em>{num(i + 1)}</em><h3>{t(a)}</h3><p>{t(b)}</p></li>)}</ol>;
const Industries = () => { const { meta } = useApp(); return <div className="grid tiles">{meta.industries.map((i: string) => <Link className="card pad tile" key={i} to={"/explore?industry=" + encodeURIComponent(i)}><Art industry={i} /><b>{t(i)}</b><small>{meta.categories.filter((c: Any) => c.industry === i).map((c: Any) => t(c.name)).join(" · ")}</small></Link>)}</div>; };
export const ImpactStats = ({ d }: Any) => <Stats items={[["Registered Factories", num(d.factories)], ["Verified Companies", num(d.verified)], ["Shared Machines", num(d.machines)], ["Completed Rentals", num(d.completed)], ["Businesses Supported", num(d.businesses), "Renters with at least one completed rental"], ["Shared Machine Hours", num(d.hours), "Completed rental days × 8 assumed hours"], ["Idle Capacity Utilized", num(d.utilized) + "%", "Booked days ÷ listed machine days, last 90 days"], ["Economic Value Generated", money(d.value), "Sum of charges on completed rentals"]]} />;

export function Page({ name }: { name: string }) {
  const { meta } = useApp(); const imp = useLoad("/api/impact");
  return <section className="wrap">{name === "industries" ? <><h1>{t("Industries")}</h1><Industries /></>
    : name === "how" ? <><h1>{t("How MAKRON Works")}</h1><Steps /><h2>{t("Frequently Asked Questions")}</h2><Faq /></>
      : name === "about" ? <><h1>{t("About")}</h1><p className="lead">{t("MAKRON is a shared manufacturing infrastructure platform that connects factories with unused machinery to businesses that need manufacturing equipment.")}</p><div className="grid">{WHY.map(([a, b]) => <div className="card pad" key={a}><h3>{t(a)}</h3><p>{t(b)}</p></div>)}</div></>
        : name === "impact" ? <><h1>{t("SDG 9 Impact Dashboard")}</h1><p className="lead">{t("Industry, Innovation and Infrastructure")}</p><Load q={imp}>{d => <ImpactStats d={d} />}</Load><div className="card pad"><h2>{t("How it is measured")}</h2><p>{t("All figures come from records in this demo database. Hours assume 8 working hours per rental day. Economic value is the sum of charges on completed rentals. No environmental or carbon figures are claimed.")}</p></div></>
          : <><h1>{t("Contact")}</h1><div className="card pad"><p>{t("Demo contact address (not a live mailbox):")}</p><a href={"mailto:" + meta.contact}>{meta.contact}</a></div></>}</section>;
}

export function Login() {
  const { refreshMe, toast, meta } = useApp(); const [forgot, set] = useState(false); const [token, setToken] = useState("");
  return <section className="wrap narrow"><div className="card pad">{!forgot ? <><h1>{t("Login")}</h1>
    <Form submit="Login" ok="" fields={[["email", "Email", "email*"], ["password", "Password", "password*"]]} onSubmit={async (v: Any) => { const u = await api("/api/login", "POST", v); await refreshMe(); go(roleHome(u)); }} />
    {demo() && <div className="stack quick"><b>{t("One-tap demo access")}</b>{[["provider", "Provider Demo", "Bengal Precision Works"], ["renter", "Renter Demo", "Padma Metal & Engineering SME"], ["admin", "Admin Demo", "Platform Administrator"]].map(([k, l, who]) => <button key={k} className="btn ghost demo-login" onClick={async () => { try { const u = await api("/api/demo/switch", "POST", { role: k }); await refreshMe(); go(roleHome(u)); } catch (e: Any) { toast(e.message, true); } }}><b>{t(l)}</b><small>{t(who)}</small></button>)}<p className="muted note">{t("Demo accounts need no real authentication. Do not enter real passwords or documents.")}</p></div>}
    <button className="link" onClick={() => set(true)}>{t("Forgot Password")}</button>
    {meta.demo && <div className="note"><b>{t("Demo accounts")}</b> ({t("password")}: <code>Demo@1234</code>)<br />bengal@makron.demo · padmametal@makron.demo · admin@makron.demo<br /><small className="muted">{t("Also available")}: provider@makron.demo · renter@makron.demo</small></div>}</>
    : <><h1>{t("Password Reset")}</h1>{!token ? <Form submit="Send reset link" ok="" fields={[["email", "Email", "email*"]]} onSubmit={async (v: Any) => { const r = await api("/api/forgot", "POST", v); if (r.demo_token) setToken(r.demo_token); else toast("If the account exists, reset instructions were issued"); }} />
      : <><p className="banner">{t("DEMO: no email is sent. Set the new password here.")}</p><Form submit="Set new password" ok="Password updated" fields={[["password", "New password (8+ characters)", "password*"]]} onSubmit={async (v: Any) => { await api("/api/reset", "POST", { ...v, token }); setToken(""); set(false); }} /></>}
      <button className="link" onClick={() => { set(false); setToken(""); }}>{t("Back to login")}</button></>}</div></section>;
}

export const companyFields = (meta: Any, v: Any): Any[] => [["name", "Registered Company Name", "text*"], ["industry", "Industry", "select*", meta.industries], ["subcategory", "Subcategory", "select", meta.categories.filter((c: Any) => c.industry === v.industry).map((c: Any) => c.name)],
  ["reg_no", "Company Registration Number", "text*"], ["license_no", "Trade License Number"], ["address", "Company Address", "text*"], ["division", "Division", "select", ["Dhaka", "Chattogram", "Rajshahi", "Khulna", "Sylhet", "Rangpur", "Barishal", "Mymensingh"]], ["district", "District", "text*"], ["city", "City"],
  ["contact", "Contact Person", "text*"], ["phone", "Phone Number", "tel*"], ["email", "Company Email", "email*"],
  ["caab_applicable", "Does a CAAB number legally apply to your company or activity?", "select*", [["no", "No, it does not apply"], ["yes", "Yes, it applies"]]],
  ...(v.caab_applicable === "yes" ? [["caab_no", "CAAB Number", "text*"]] : []), ["description", "Company Description", "area"]];
export const CAAB_HELP = "CAAB means Civil Aviation Authority of Bangladesh. Choose Yes only if the law requires your company or activity to hold a CAAB number, for example aviation-related work. If unsure, ask your legal adviser.";
export const REQUIREMENTS: Any[] = [["product", "What product do you manufacture?"], ["category", "Product Category"], ["machine", "Required Machine"], ["quantity", "Production Quantity"], ["capacity", "Required Production Capacity"], ["specs", "Product Specifications", "area"], ["location", "Preferred Location"], ["duration", "Required Rental Duration"], ["start", "Preferred Start Date", "date"], ["budget", "Budget (BDT)", "number"]];

export function Register({ query }: Any) {
  const { meta, refreshMe } = useApp(); const [step, setStep] = useState(1); const [busy, run] = useRun();
  const [v, set] = useState<Any>({ role: query.get("role") || "" }); const [r, setR] = useState<Any>({}); const [logo, setLogo] = useState<File | null>(null); const [docs, setDocs] = useState<Record<string, File>>({});
  const required = [DOC_TYPES[0], ...(v.caab_applicable === "yes" ? ["CAAB certificate"] : [])];
  const names = ["Choose Your Role", "Select Industry", "Company Details", v.role === "provider" ? "Review" : "Production Needs"];
  const next = async (e: Any) => {
    e.preventDefault(); if (step < 4) { setStep(step + 1); return; }
    await run(async () => {
      await api("/api/register", "POST", { role: v.role, email: v.login, password: v.password, name: v.contact, phone: v.phone, company: v, requirements: r });
      try {
        if (logo) await api("/api/company", "PUT", { ...v, logo_id: await upload(logo, "logo") });
        const chosen = Object.entries(docs).filter(([type]) => type !== "CAAB certificate" || v.caab_applicable === "yes");
        for (const [type, f] of chosen) await upload(f, "doc", type);
        if (required.every(type => docs[type])) await api("/api/company/submit", "POST", {});
      } finally { await refreshMe(); }
      go(required.every(type => docs[type]) ? (v.role === "provider" ? "/owner/add-equipment" : "/sme/explore") : v.role === "provider" ? "/owner/company-profile" : "/sme/profile");
    }, "Account created");
  };
  return <section className="wrap narrow"><h1>{t("Create account")}</h1><ol className="progress">{names.map((n, i) => <li key={n} className={i + 1 <= step ? "on" : ""} aria-current={i + 1 === step ? "step" : undefined}><i>{num(i + 1)}</i>{t(n)}</li>)}</ol>
    <form className="card pad" onSubmit={next}>
      {step === 1 && <div className="grid two-col">{[["provider", "Machine Provider", "I want to rent out a machine."], ["renter", "Machine Renter", "I want to rent a machine."]].map(([k, a, b]) => <label key={k} className={"card pad choice" + (v.role === k ? " on" : "")}><input type="radio" name="role" required checked={v.role === k} onChange={() => set({ ...v, role: k })} /><h3>{t(a)}</h3><p>{t(b)}</p></label>)}</div>}
      {step === 2 && <Fields v={v} set={set} fields={companyFields(meta, v).slice(1, 3)} />}
      {step === 3 && <><Fields v={v} set={set} fields={[...companyFields(meta, v).filter(f => !["industry", "subcategory"].includes(f[0])), ["login", "Login email", "email*"], ["password", "Password (8+ characters)", "password*"]]} />
        <p className="muted note">{t(CAAB_HELP)}</p>
        <div className="fields"><label><span>{t("Company Logo")} (PNG/JPG)</span><input type="file" accept=".png,.jpg,.jpeg" onChange={e => setLogo(e.target.files?.[0] || null)} /></label></div></>}
      {step === 4 && <>{v.role === "provider" ? <p>{t("After creating your account you will add your first machine.")}</p> : <Fields v={r} set={setR} fields={REQUIREMENTS} />}
        <h3>{t("Verification Documents")} (PDF/PNG/JPG)</h3><p className="muted note">{t("Upload now or later. Verification starts when the required documents are submitted. Only you and administrators can open them.")}</p>
        <div className="fields">{DOC_TYPES.filter(d => d !== "CAAB certificate" || v.caab_applicable === "yes").slice(0, -1).map(type => <label key={type}><span>{t(type)}{required.includes(type) ? " · " + t("required for verification") : ""}</span><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => { const f = e.target.files?.[0]; setDocs(d => { const x = { ...d }; if (f) x[type] = f; else delete x[type]; return x; }); }} /></label>)}</div></>}
      <div className="row between">{step > 1 ? <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>{t("Back")}</button> : <span />}<button className="btn" disabled={busy}>{t(step < 4 ? "Continue" : "Create account")}</button></div></form></section>;
}
