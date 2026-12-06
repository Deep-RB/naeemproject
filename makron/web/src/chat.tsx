import React, { useEffect, useRef, useState } from "react";
import { t, num, api, useApp, Link, go, Rating, Verified, Any } from "./lib";
import { rate } from "./market";

const HELLO = "Tell me what you want to produce or which machine you need. For example: I need machines for garment production.";
const EXAMPLES = ["I need machines for garment production", "I need equipment for food processing", "I need machinery for construction work"];

export function Chat({ lang }: { lang: string }) {
  const { meta, me } = useApp(); const [open, setOpen] = useState(false); const [log, setLog] = useState<Any[]>([]); const [text, setText] = useState(""); const [busy, setBusy] = useState(false);
  const context = useRef<Any>({}); const end = useRef<HTMLDivElement>(null); const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const el = end.current; if (el) el.scrollTop = el.scrollHeight; }, [log, open, busy]);
  useEffect(() => { if (open) input.current?.focus({ preventScroll: true }); }, [open]);
  const send = async (message: string) => {
    if (!message) { context.current = {}; setLog([]); return; }
    if (busy) return;
    setText(""); setBusy(true); setLog(l => [...l, { me: true, reply: message }]);
    try {
      const r = await api("/api/chat", "POST", { message, lang, context: context.current });
      context.current = r.context; setLog(l => [...l, r]);
      if (r.outcome === "matched" && r.links[0]?.href.startsWith("/explore")) go(r.links[0].href);   // show the sector behind the chat
    } catch (e: Any) { setLog(l => [...l, { reply: t(e.message), machines: [], links: [], options: [] }]); }
    finally { setBusy(false); }
  };
  if (me?.role === "admin") return null;
  return <div className={"chatbot" + (open ? " open" : "")}>
    {open && <section className="chat-panel" role="dialog" aria-label={t("MAKRON assistant")} onKeyDown={e => e.key === "Escape" && setOpen(false)}>
      <header className="chat-head"><div><b>{t("MAKRON assistant")}</b><small>{t(meta?.chat_engine === "ai" ? "AI-assisted understanding" : "Rule-based assistant, not AI")}</small></div><button type="button" aria-label={t("Close")} onClick={() => setOpen(false)}>✕</button></header>
      <div className="chat-log" ref={end} aria-live="polite"><p className="bot">{t(HELLO)}</p>
        {!log.length && <div className="chips">{EXAMPLES.map(x => <button type="button" key={x} onClick={() => send(t(x))}>{t(x)}</button>)}</div>}
        {log.map((m, i) => m.me ? <p className="user" key={i}>{m.reply}</p> : <div key={i} className="turn"><p className="bot">{m.reply}</p>
          {m.machines.map((x: Any) => <Link key={x.id} to={"/machines/" + x.id} className="chat-machine" onClick={() => innerWidth <= 860 && setOpen(false)}><b>{x.name}</b><span>{x.provider} · {t(x.district)}</span><Rating average={x.rating} count={x.review_count} /><span className="row between"><b>{rate(x)}</b><small>{t(x.available_today ? "Available today" : "Booked today")}</small></span>{x.verification === "Verified" && <Verified status="Verified" />}</Link>)}
          {!!m.links.length && <div className="chips">{m.links.map((l: Any) => <Link key={l.href} to={l.href} className="go" onClick={() => innerWidth <= 860 && setOpen(false)}>{l.label} →</Link>)}</div>}
          {i === log.length - 1 && !!m.options.length && <div className="chips">{m.options.map((o: Any) => <button type="button" key={o.label} onClick={() => send(o.send)}>{o.label}</button>)}</div>}</div>)}
        {busy && <p className="bot">…</p>}</div>
      <form onSubmit={e => { e.preventDefault(); if (text.trim()) send(text.trim()); }}><input ref={input} value={text} maxLength={500} onChange={e => setText(e.target.value)} placeholder={t("Describe your need")} aria-label={t("Describe your need")} /><button className="btn sm" disabled={busy || !text.trim()}>{t("Send")}</button></form>
      <small className="chat-note">{t(meta?.chat_engine === "ai" ? "Your message is sent to an AI service to understand it. Do not share personal details." : "Questions are logged without your account to improve the service.")}</small></section>}
    <button type="button" className="chat-fab" aria-expanded={open} aria-label={t("MAKRON assistant")} onClick={() => setOpen(!open)}>{open ? "✕" : <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M4 4h16a1 1 0 011 1v11a1 1 0 01-1 1H10l-5 4v-4H4a1 1 0 01-1-1V5a1 1 0 011-1z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>}</button></div>;
}
