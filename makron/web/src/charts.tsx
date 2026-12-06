/* Dashboard charts. Plain HTML marks, so they reflow with the layout; every chart has a legend,
   hover/focus tooltips and a table view. Series colours come from --s1 / --s2 in styles.css
   (MAKRON green and orange, stepped per theme and checked for colour-vision separation). */
import React, { useState } from "react";
import { t, num, Table, Any } from "./lib";

type Tip = { x: number; y: number; text: string } | null;
function useTip() {
  const [tip, set] = useState<Tip>(null);
  const on = (text: string) => ({
    onMouseEnter: (e: Any) => place(e, text), onMouseMove: (e: Any) => place(e, text), onMouseLeave: () => set(null),
    onFocus: (e: Any) => place(e, text, true), onBlur: () => set(null), tabIndex: 0, "aria-label": text,
  });
  const place = (e: Any, text: string, focus = false) => {
    const box = e.currentTarget.closest(".chart").getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect();
    const x = focus || e.clientX == null ? r.left + r.width / 2 : e.clientX, y = focus || e.clientY == null ? r.top : e.clientY;
    set({ x: Math.min(Math.max(x - box.left, 70), box.width - 70), y: y - box.top, text });
  };
  const view = tip && <div className="chart-tip" role="status" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>;
  return { on, view };
}
const Legend = ({ items }: { items: [string, string][] }) => <ul className="chart-legend">{items.map(([cls, label]) => <li key={label}><i className={cls} />{t(label)}</li>)}</ul>;
function Frame({ title, note, legend, table, children }: Any) {
  const [asTable, set] = useState(false);
  return <figure className="chart card pad"><div className="row between"><h2>{t(title)}</h2><button type="button" className="link tight" aria-pressed={asTable} onClick={() => set(!asTable)}>{t(asTable ? "Show chart" : "Show table")}</button></div>
    {note && <p className="muted note">{t(note)}</p>}{legend}{asTable ? table : children}</figure>;
}

/* 100% stacked bars: utilised vs potential idle share for each machine. */
export function UtilChart({ rows, title = "Utilization by machine", compact = false }: { rows: Any[]; title?: string; compact?: boolean }) {
  const { on, view } = useTip();
  const ticks = [0, 25, 50, 75, 100];
  return <Frame title={title} note={compact ? "" : "Each bar is 100% of the machine's available time. Illustrative figures."}
    legend={<Legend items={[["s1", "Utilized"], ["s2", "Potential idle share"]]} />}
    table={<Table head={["Machine", "Utilized", "Potential idle share"]} rows={rows.map(r => [r.name, num(r.util) + "%", num(r.idle) + "%"])} />}>
    <div className="hbars" role="group" aria-label={t(title)}>
      {rows.map(r => <div className="hbar" key={r.id}>
        <span className="hbar-label" title={r.name}>{r.name}</span>
        <div className="hbar-track">
          {ticks.map(x => <i key={x} className="grid-x" style={{ left: x + "%" }} aria-hidden="true" />)}
          {r.util > 0 && <b className="seg s1" style={{ width: `calc(${r.util}% - 1px)` }} {...on(`${r.name}: ${t("Utilized")} ${num(r.util)}%`)}>{r.util >= 12 && num(r.util) + "%"}</b>}
          {r.idle > 0 && <b className="seg s2" style={{ width: `calc(${r.idle}% - 1px)` }} {...on(`${r.name}: ${t("Potential idle share")} ${num(r.idle)}%`)}>{r.idle >= 12 && num(r.idle) + "%"}</b>}
        </div></div>)}
      <div className="hbar axis" aria-hidden="true"><span /><div className="hbar-track">{ticks.map(x => <small key={x} style={{ left: x + "%" }}>{num(x)}%</small>)}</div></div>
      <p className="axis-title" aria-hidden="true"><span>{t("Machine")}</span><span>{t("Share of available time (%)")}</span></p>
    </div>{view}</Frame>;
}

/* Grouped columns: counts per stage for two series. */
export function GroupedColumns({ title, note, groups, series }: { title: string; note?: string; groups: { label: string; values: number[] }[]; series: [string, string][] }) {
  const { on, view } = useTip();
  const max = Math.max(1, ...groups.flatMap(g => g.values)), step = Math.max(1, Math.ceil(max / 4)), top = step * (Math.floor(max / step) + 1);
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  return <Frame title={title} note={note} legend={<Legend items={series} />}
    table={<Table head={["Stage", ...series.map(s => s[1])]} rows={groups.map(g => [t(g.label), ...g.values.map(v => num(v))])} />}>
    <div className="cols" role="group" aria-label={t(title)}>
      <div className="cols-y" aria-hidden="true">{ticks.map(v => <small key={v} style={{ bottom: 100 * v / top + "%" }}>{num(v)}</small>)}</div>
      <div className="cols-plot">
        {ticks.map(v => <i key={v} className="grid-y" style={{ bottom: 100 * v / top + "%" }} aria-hidden="true" />)}
        {groups.map(g => <div className="col-group" key={g.label}>
          <div className="col-marks">{g.values.map((v, i) => <span key={i} className="col-hit" {...on(`${t(g.label)} · ${t(series[i][1])}: ${num(v)}`)}>
            <b className={"col " + series[i][0]} style={{ height: v ? `max(${100 * v / top}%, 3px)` : 0 }}>{v > 0 && <em>{num(v)}</em>}</b></span>)}</div>
          <small className="col-label">{t(g.label)}</small></div>)}
      </div>
    </div>
    <p className="axis-title" aria-hidden="true"><span>{t("Number of records")}</span><span>{t("Stage")}</span></p>{view}</Frame>;
}

/* A proportion meter for one value, e.g. a share of revenue. */
export const Meter = ({ value, label }: { value: number; label: string }) => <div className="meter" role="img" aria-label={`${t(label)}: ${num(value)}%`}><i style={{ width: Math.max(0, Math.min(100, value)) + "%" }} /></div>;
