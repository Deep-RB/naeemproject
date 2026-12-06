import React, { useEffect, useRef, useState } from "react";
import { t, num, money, useApp, useLoad, Load, Link, go, Empty, Badge, asset, Any } from "./lib";
import { Grid, Art } from "./market";
import { Faq, Steps, ImpactStats, WHY } from "./public";

/* Hero, as designed in the owner's interface: a video scrubbed by horizontal pointer movement. */
function ScrubVideo() {
  const ref = useRef<HTMLVideoElement>(null); const prev = useRef<number | null>(null); const target = useRef(0); const last = useRef(0); const seeking = useRef(false);
  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const v = ref.current; const x = e.clientX;
      if (!v || !Number.isFinite(v.duration) || v.duration <= 0 || prev.current === null) { prev.current = x; return; }
      const delta = x - prev.current; prev.current = x; if (!delta) return;
      target.current = Math.max(0, Math.min(v.duration, target.current + (delta / innerWidth) * 0.8 * v.duration));
      if (!seeking.current) { seeking.current = true; last.current = target.current; v.currentTime = target.current; }
    };
    if (!touch) addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  const seeked = () => { const v = ref.current; if (!v) return; if (Math.abs(last.current - target.current) > 0.001) { last.current = target.current; v.currentTime = target.current; } else seeking.current = false; };
  return <div className="hero-video" aria-hidden="true"><video ref={ref} src={asset("media/hero.mp4")} muted playsInline preload="auto" autoPlay={touch} loop={touch} onSeeked={seeked} /></div>;
}
function useTypewriter(text: string, startDelay: number) {
  const [shown, set] = useState(""); const [done, setDone] = useState(false);
  useEffect(() => {
    set(""); setDone(false); const chars = Array.from(text); let i = 0; let tick: Any;
    const wait = setTimeout(() => { tick = setInterval(() => { set(chars.slice(0, ++i).join("")); if (i >= chars.length) { clearInterval(tick); setDone(true); } }, 38); }, startDelay);
    return () => { clearTimeout(wait); clearInterval(tick); };
  }, [text, startDelay]);
  return { shown, done };
}
const INTRO = "Access the machines you need. Share the capacity you have. Now, what are we building?";
const PILLS = [
  ["Explore machines", "Browse idle industrial machines by industry, location, price and dates.", "/explore"],
  ["List your machine", "Own a machine with spare capacity? List it, set your terms and start earning.", "/register?role=provider"],
  ["Find my match", "Tell us your capacity, budget and dates. Clear rules rank the machines that fit.", "/match"],
  ["See how we operate", "Request, negotiate, agree, then pay. Both parties accept the same agreement first.", "/how"],
];
function Hero() {
  const { meta } = useApp(); const [p, set] = useState({ text: INTRO, delay: 600, to: "" }); const [pills, setPills] = useState(false); const [copied, setCopied] = useState(false);
  const { shown, done } = useTypewriter(t(p.text), p.delay);
  useEffect(() => { const x = setTimeout(() => setPills(true), 400); return () => clearTimeout(x); }, []);
  return <section className="x-hero"><ScrubVideo /><div className="x-hero-body">
    <div className="x-blur" aria-hidden="true">Hey there, welcome to MAKRON,<br />shared manufacturing infrastructure</div>
    <h1 className="x-tag">Shared Power. Greater Possibilities.</h1>
    <p className="x-type" aria-label={t(p.text)}>{shown}{!done && <span className="x-caret" aria-hidden="true" />}</p>
    <div className={"x-pills" + (pills ? " on" : "")}>
      {PILLS.map(([label, text, to]) => <button key={label} type="button" className="x-pill" onClick={() => set({ text, delay: 120, to })}>{t(label)}</button>)}
      {p.to && <Link to={p.to} className="x-pill dark">{t("Take me there")} →</Link>}
      <button type="button" className="x-pill line" onClick={async () => { try { await navigator.clipboard.writeText(meta.contact); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); } }}>
        {t(copied ? "Copied" : "Reach us (demo)")}: <u>{meta.contact}</u> ⧉</button>
    </div></div>
    <button type="button" className="x-scroll" onClick={() => document.getElementById("fleet")?.scrollIntoView({ behavior: "smooth" })}>{t("Scroll")} <i>↓</i></button>
  </section>;
}
export const Feature = ({ img, eyebrow, title, text, to, cta, flip }: Any) => <div className={"feature" + (flip ? " flip" : "")}>
  <figure data-reveal=""><img src={asset("media/" + img + ".webp")} alt="" loading="lazy" /></figure>
  <div data-reveal=""><p className="eyebrow">{t(eyebrow)}</p><h2>{t(title)}</h2><p>{t(text)}</p><Link to={to} className="btn">{t(cta)}</Link></div></div>;

export function Home() {
  const res = useLoad("/api/public"); const { meta } = useApp();
  return <><Hero />
    <section className="x-wide" id="fleet"><img src={asset("media/fleet.webp")} alt="" /><div data-reveal=""><p className="eyebrow">{t("Shared manufacturing infrastructure")}</p><h2>{t("Idle machines in one factory can power production in another")}</h2></div></section>
    <div className="marquee" aria-hidden="true"><div>{[0, 1].map(k => meta.industries.map((i: string) => <span key={k + i}>{t(i)}</span>))}</div></div>
    <section className="wrap" id="solutions">
      <Feature img="dual" eyebrow="For machine providers" title="Turn spare capacity into income" text="List a machine, set hourly, daily or monthly rent or a profit share, and keep control of your calendar." to="/register?role=provider" cta="List Your Machine" />
      <Feature flip img="dog" eyebrow="For machine renters" title="Produce without buying the machine" text="Search verified providers, compare terms and pay only the agreed rental charge." to="/explore" cta="Explore Machines" />
      <Feature img="cnc" eyebrow="Provider asset tools" title="Know what your machine is worth on paper" text="Straight-line depreciation, maintenance history and an optional rental price estimate. Book value is not market value." to="/register?role=provider" cta="Get Started" />
    </section>
    <Load q={res}>{d => <>
      <section className="wrap" id="machines"><h2 data-reveal="">{t("Featured Machines")}</h2><p className="banner">{t("Demonstration marketplace: companies, listings and reviews are fictional sample data.")}</p><Grid list={d.featured} /></section>
      <section className="wrap" id="industries"><h2 data-reveal="">{t("Popular Industries")}</h2><div className="grid tiles">{meta.industries.map((i: string) => <Link data-reveal="" className="card pad tile" key={i} to={"/explore?industry=" + encodeURIComponent(i)}><Art industry={i} /><b>{t(i)}</b></Link>)}</div></section>
      <section className="x-wide short" id="how-it-works"><img src={asset("media/gantry.webp")} alt="" loading="lazy" /><div data-reveal=""><h2>{t("How MAKRON Works")}</h2></div></section>
      <section className="wrap"><Steps /></section>
      <section className="wrap" id="why"><h2 data-reveal="">{t("Why Choose MAKRON")}</h2><div className="grid">{WHY.map(([a, b]) => <div data-reveal="" className="card pad" key={a}><h3>{t(a)}</h3><p>{t(b)}</p></div>)}</div></section>
      <section className="wrap"><h2 data-reveal="">{t("Verified Factory Partners")}</h2><div className="grid tiles">{d.partners.map((x: Any) => <div data-reveal="" className="card pad" key={x.name}><b>{x.name}</b><p className="muted">{t(x.industry)} · {t(x.district)}</p><Badge v="Verified" /> {!!x.sample && <Badge v="Sample company" />}</div>)}</div></section>
      <section className="wrap" id="impact"><h2 data-reveal="">{t("Platform Statistics")}</h2><p className="muted">{t("Calculated from the records in this demo database.")}</p><div data-reveal=""><ImpactStats d={d.impact} /></div>
        <Feature img="rover" eyebrow="SDG 9 Impact" title="Industry, Innovation and Infrastructure" text="Sharing existing machinery gives smaller businesses access to manufacturing infrastructure and puts idle capacity to productive use." to="/impact" cta="See the impact dashboard" /></section>
      <section className="wrap"><h2 data-reveal="">{t("Testimonials")}</h2>{d.testimonials.length ? <div className="grid">{d.testimonials.map((x: Any, i: number) => <blockquote data-reveal="" className="card pad" key={i}><b>★ {num(x.rating)}</b><p>{x.body}</p><small>{x.name}</small></blockquote>)}</div> : <Empty text="No reviews yet" />}</section>
      <section className="wrap" id="faq"><h2 data-reveal="">{t("Frequently Asked Questions")}</h2><Faq /></section>
      <section className="x-wide"><img src={asset("media/fleet.webp")} alt="" loading="lazy" /><div data-reveal=""><h2>{t("Put idle machines to work")}</h2><Link to="/register" className="btn dark">{t("Get Started")}</Link></div></section></>}</Load></>;
}

const BANNERS: Any = { explore: ["gantry", "Find the machine your next order needs"], industries: ["fleet", "Capacity across every industry"], how: ["dual", "From request to finished production"], about: ["dog", "Shared Power. Greater Possibilities."],
  contact: ["rover", "Let's talk production"], match: ["cnc", "Precise requirements, clear matches"], map: ["rover", "Capacity closer to you"], impact: ["fleet", "More output from machines that already exist"], login: ["dual", "Welcome back"], register: ["dog", "Join the shared factory network"] };
export function Banner({ page }: { page: string }) {
  const b = BANNERS[page]; if (!b) return null; const tall = ["dual", "dog", "cnc"].includes(b[0]);
  return <div className={"x-banner" + (tall ? " tall" : "")}><img src={asset("media/" + b[0] + ".webp")} alt="" /><p>{t(b[1])}</p></div>;
}

/* Reveal on scroll. Uses a data attribute so React re-renders do not undo it. */
export function useReveal() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("anim");
    const io = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { (e.target as HTMLElement).dataset.reveal = "in"; io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    const scan = () => { document.querySelectorAll<HTMLElement>(".machine,.stat,.steps>li").forEach(el => { if (!el.hasAttribute("data-reveal")) el.dataset.reveal = ""; }); document.querySelectorAll('[data-reveal=""]').forEach(el => io.observe(el)); };
    const mo = new MutationObserver(scan); mo.observe(document.body, { childList: true, subtree: true }); scan();
    const bar = () => { const max = document.documentElement.scrollHeight - innerHeight; document.documentElement.style.setProperty("--progress", String(max > 0 ? scrollY / max : 0)); document.documentElement.classList.toggle("scrolled", scrollY > 40); };
    addEventListener("scroll", bar, { passive: true }); bar();
    return () => { io.disconnect(); mo.disconnect(); removeEventListener("scroll", bar); };
  }, []);
}
