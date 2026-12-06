import "./demo/entry"; // the simulated data layer: everything runs in the browser
import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { t, num, api, setLang, Ctx, go, Link, Load, useLoad, demo, asset, Any } from "./lib";
import { Page, Login, Register } from "./public";
import { Home, Banner, useReveal } from "./home";
import { Explore, Machine, Match, MapPage } from "./market";
import { Dashboard, fromDash } from "./dash";
import { ProposalPage, RentForm, ProposeForm } from "./partner";
import { roleHome, RoleSwitch } from "./ui";
import { RequestPage } from "./request";
import { Admin } from "./admin";
import { Chat } from "./chat";

const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { } } };
const NAV = [["/", "Home"], ["/explore", "Explore Machines"], ["/industries", "Industries"], ["/how", "How It Works"], ["/about", "About"], ["/contact", "Contact"]];
const TOP = [["machines", "Machines"], ["industries", "Industries"], ["how-it-works", "How it works"], ["impact", "Impact"]];
const MORE = [["/match", "Smart Machine Matching"], ["/map", "Nearby Factory Finder"], ["/impact", "SDG 9 Impact"]];

function Redirect({ to }: { to: string }) { useEffect(() => { location.replace("#" + to); }, [to]); return null; }

function App() {
  const [theme, setTheme] = useState(() => store.get("theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  const [lang, setL] = useState(() => store.get("lang") || "en"); setLang(lang);
  const [hash, setHash] = useState(location.hash); const [me, setMe] = useState<Any>(undefined); const [msg, setMsg] = useState<Any>(null); const [tick, setTick] = useState(0); const [menu, setMenu] = useState(false);
  const meta = useLoad("/api/meta"); useReveal();
  useEffect(() => { const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false); addEventListener("keydown", esc); return () => removeEventListener("keydown", esc); }, []);
  /* On the home page the top links scroll to a section. */
  const jump = (id: string) => { setMenu(false); if ((location.hash.slice(1) || "/") !== "/") go("/"); let n = 0; const find = () => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth" }); else if (n++ < 30) setTimeout(find, 100); }; setTimeout(find, 60); };
  const refreshMe = useCallback(() => api("/api/me").then(setMe, () => setMe(null)), []);
  useEffect(() => { const f = () => { setHash(location.hash); setMenu(false); scrollTo(0, 0); refreshMe(); }; addEventListener("hashchange", f); refreshMe(); const i = setInterval(() => { if (!document.hidden) { refreshMe(); setTick(x => x + 1); } }, 8000); return () => { removeEventListener("hashchange", f); clearInterval(i); }; }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#101827" : "#F8F3E8"); }, [theme]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (msg) { const x = setTimeout(() => setMsg(null), 5000); return () => clearTimeout(x); } }, [msg]);
  const [path, qs] = (hash.slice(1) || "/").split("?"); const parts = path.split("/").filter(Boolean); const query = new URLSearchParams(qs);
  const ctx = { me, meta: meta.data, tick, refreshMe, refreshMeta: meta.reload, refresh: refreshMe, toast: (text: string, bad = false) => setMsg({ text, bad }),
    theme, setTheme: (x: string) => { store.set("theme", x); setTheme(x); }, lang, setLanguage: (l: string) => { store.set("lang", l); setL(l); } };
  const home = roleHome(me);
  const need = (el: Any, ...roles: string[]) => !me ? <Login /> : roles.length && !roles.includes(me.role) ? <div className="empty"><p>{t("This page belongs to another role. Switch the demo account to open it.")}</p><RoleSwitch /><Link className="btn ghost" to={home}>{t("Go to my workspace")}</Link></div> : el;
  const view = () => {
    const [a, b] = parts;
    if (!a) return <Home />;
    if (a === "explore") return <Explore key={qs} query={query} />;
    if (a === "machines") return parts[2] === "rent" ? <RentForm key={b} id={b} /> : parts[2] === "propose" ? <ProposeForm key={b} id={b} /> : <Machine key={b} id={b} />;
    if (["industries", "how", "about", "contact", "impact"].includes(a)) return <Page name={a} />;
    if (a === "match") return <Match />; if (a === "map") return <MapPage />;
    if (a === "login") return <Login />; if (a === "register") return <Register key={qs} query={query} />;
    if (a === "owner") return need(<Dashboard tab={b || "overview"} query={query} />, "provider");
    if (a === "sme") return need(<Dashboard tab={b || "overview"} query={query} />, "renter");
    /* Older links: /dash/... and /profile open the matching section of the signed-in role's workspace. */
    if (a === "dash" || a === "profile") return !me ? <Login /> : <Redirect to={me.role === "admin" ? "/admin/overview" : (me.role === "provider" ? "/owner/" : "/sme/") + fromDash(me.role, a === "profile" ? "profile" : b || "") + (qs ? "?" + qs : "")} />;
    if (a === "proposals") return need(<ProposalPage key={b} id={b} />);
    if (a === "requests") return need(<RequestPage key={b} id={b} />);
    if (a === "admin") return need(<Admin tab={b || "overview"} query={query} />, "admin");
    return <div className="empty"><p>{t("Page not found")}</p><Link to="/" className="btn">{t("Home")}</Link></div>;
  };
  const Logo = ({ full }: Any) => <img src={asset(`logo-${full ? "full" : "nav"}-${theme}.png`)} alt="MAKRON" className={full ? "logo-full" : "logo"} />;
  const demoBar = demo() && <div className="demo-bar" role="note"><b>{t("Frontend Prototype — Demo Data")}</b> <span>{t("Everything is simulated and saved only in this browser. No real businesses, verifications or transactions.")}</span>{me && <RoleSwitch compact />}<button className="link" onClick={() => { demo().resetDemo(); refreshMe(); setTick(x => x + 1); go("/"); }}>{t("Reset demo")}</button></div>;
  const toggles = <><button className="x-text" onClick={() => { const l = lang === "en" ? "bn" : "en"; store.set("lang", l); setL(l); }} aria-label={t("Language")}>{lang === "en" ? "বাংলা" : "English"}</button>
    <button className="x-text" onClick={() => { const x = theme === "dark" ? "light" : "dark"; store.set("theme", x); setTheme(x); }} aria-label={t("Theme")} title={t("Theme")}>{theme === "dark" ? "☀" : "☾"}</button></>;
  return <Ctx.Provider value={ctx}>
    <div className="progress-line" aria-hidden="true" />
    <header className={"x-nav" + (!parts.length ? " home" : "") + (menu ? " open" : "")}>
      <Link to="/" aria-label="MAKRON" className="x-logo" onClick={() => { setMenu(false); scrollTo({ top: 0, behavior: "smooth" }); }}><img className="on-hero" src={asset("media/logo-hero.png")} alt="MAKRON" /><Logo /></Link>
      <nav className="x-links" aria-label={t("Primary")}>{TOP.map(([id, l], i) => <span key={id}><button type="button" onClick={() => jump(id)}>{t(l)}</button>{i < TOP.length - 1 ? ", " : ""}</span>)}</nav>
      <div className="x-right">{toggles}{me ? <><Link className="x-text" to={home}>{t("Dashboard")}{me.unread ? <span className="count">{num(me.unread)}</span> : null}</Link><button type="button" className="x-text wide-only" onClick={async () => { await api("/api/logout", "POST", {}); await refreshMe(); go("/"); }}>{t("Logout")}</button></> : <Link className="x-text wide-only" to="/login">{t("Login")}</Link>}
        <Link className="x-text underline wide-only" to="/contact">{t("Get in touch")}</Link>
        <button type="button" className="x-burger" aria-expanded={menu} aria-label={t("Menu")} onClick={() => setMenu(!menu)}><i /><i /><i /></button></div></header>
    <div className={"x-menu" + (menu ? " on" : "")} aria-hidden={!menu}>{[...NAV, ...MORE, ...(me ? [[home, "Dashboard"]] : [["/login", "Login"], ["/register", "Get Started"]])].map(([p, l]) => <Link key={p} to={p} tabIndex={menu ? 0 : -1} onClick={() => setMenu(false)}>{t(l)}</Link>)}
      {me && <button type="button" tabIndex={menu ? 0 : -1} onClick={async () => { setMenu(false); await api("/api/logout", "POST", {}); await refreshMe(); go("/"); }}>{t("Logout")}</button>}</div>
    {!!parts.length && demoBar}
    <main key={path + lang + (demo() ? me?.id : "")}>{me === undefined ? <div className="empty"><span className="spin" /></div> : <Load q={meta}>{() => <>{parts.length === 1 && <Banner page={parts[0]} />}{view()}</>}</Load>}</main>
    {!parts.length && demoBar}
    <footer><div className="wrap two"><div><Logo full /></div><div><div className="grid links">{[...NAV, ...MORE].map(([p, l]) => <Link key={p} to={p}>{t(l)}</Link>)}</div><p className="muted">{t("Frontend prototype with simulated demo data. Companies, listings, verification records, requests and payments are illustrative; no real transactions take place.")}</p></div></div></footer>
    <div className="tabbar">{(me ? [["/", "⌂", "Home"], ["/explore", "⌕", "Explore"], me.role === "admin" ? ["/admin/providers", "✓", "Providers"] : [me.role === "provider" ? "/owner/requests" : "/sme/requests", "⇄", "Requests"], me.role === "admin" ? ["/admin/renters", "✓", "Renters"] : [me.role === "provider" ? "/owner/proposals" : "/sme/proposals", "◉", "Proposals"], [home, "▦", "Dashboard"]] : [["/", "⌂", "Home"], ["/explore", "⌕", "Explore"], ["/match", "✦", "Matching"], ["/login", "◉", "Login"]]).map(([p, i, l]) => <Link key={l} to={p} className={path === p ? "on" : ""}><b aria-hidden="true">{i}</b>{t(l)}</Link>)}</div>
    {meta.data && <Chat lang={lang} />}
    {msg && <div className={"toast" + (msg.bad ? " bad" : "")} role={msg.bad ? "alert" : "status"}>{t(msg.text)}</div>}
  </Ctx.Provider>;
}
createRoot(document.getElementById("root")!).render(<App />);
// Offline shell for the hosted copy only; the one-file MAKRON.html has no service worker.
if (!(globalThis as Any).MAKRON_ASSETS && location.protocol.startsWith("http") && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
