"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Label, Segmented, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Stat } from "@/components/ui/panel";
import { BigResult, NumField, fmt, money, num } from "@/components/tools/calc-bits";
import { DownloadButton } from "@/components/tools/common";
import { amortise, compound, emi, slabCost, type Slab } from "@/lib/processors/calc/finance";
import { toCsv } from "@/lib/processors/data/csv";
import { cfg, type EngineProps } from "./types";

const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
const Card = ({ children }: { children: React.ReactNode }) => <div className="space-y-4 rounded-lg border border-border bg-surface p-4">{children}</div>;
const Stats = ({ children }: { children: React.ReactNode }) => <div className="grid gap-2 sm:grid-cols-3">{children}</div>;

function Gst() {
  const [amt, setAmt] = React.useState("10000");
  const [rate, setRate] = React.useState("18");
  const [mode, setMode] = React.useState<"add" | "remove">("add");
  const [split, setSplit] = React.useState<"intra" | "inter">("intra");
  const a = num(amt), r = num(rate);
  const base = mode === "add" ? a : a / (1 + r / 100);
  const tax = base * (r / 100);
  return (
    <Card>
      <div className="flex flex-wrap gap-3">
        <Segmented label="Mode" value={mode} onChange={setMode} options={[{ value: "add", label: "Add GST (exclusive)" }, { value: "remove", label: "Remove GST (inclusive)" }]} />
        <Segmented label="Supply" value={split} onChange={setSplit} options={[{ value: "intra", label: "CGST + SGST" }, { value: "inter", label: "IGST" }]} />
      </div>
      <Grid>
        <NumField label={mode === "add" ? "Amount before GST" : "Amount including GST"} value={amt} onChange={setAmt} prefix="₹" />
        <div className="space-y-1.5">
          <NumField label="GST rate" value={rate} onChange={setRate} suffix="%" />
          <div className="flex flex-wrap gap-1">{["0", "0.25", "3", "5", "18", "40"].map((x) => <Button key={x} size="sm" variant={rate === x ? "primary" : "outline"} className="h-7" onClick={() => setRate(x)}>{x}%</Button>)}</div>
        </div>
      </Grid>
      <BigResult label={mode === "add" ? "Total including GST" : "Amount before GST"} value={money(mode === "add" ? base + tax : base)} />
      <Stats>
        <Stat label="Net amount" value={money(base)} />
        <Stat label="Total GST" value={money(tax)} />
        {split === "intra" ? <Stat label="CGST + SGST" value={`${money(tax / 2)} each`} hint={`${fmt(r / 2)}% + ${fmt(r / 2)}%`} /> : <Stat label="IGST" value={money(tax)} hint={`${fmt(r)}%`} />}
      </Stats>
    </Card>
  );
}

function Discount() {
  const [price, setPrice] = React.useState("2499");
  const [d1, setD1] = React.useState("20");
  const [d2, setD2] = React.useState("");
  const p = num(price), a = num(d1) || 0, b = num(d2) || 0;
  const final = p * (1 - a / 100) * (1 - b / 100);
  const eff = p ? (1 - final / p) * 100 : NaN;
  return (
    <Card>
      <Grid>
        <NumField label="Original price" value={price} onChange={setPrice} prefix="₹" />
        <NumField label="Discount" value={d1} onChange={setD1} suffix="%" />
        <NumField label="Extra discount (optional)" value={d2} onChange={setD2} suffix="%" hint="Applied after the first discount" />
      </Grid>
      <BigResult label="You pay" value={money(final)} sub={`You save ${money(p - final)}`} />
      {b > 0 && <p className="text-sm text-fg-muted">{fmt(a)}% + {fmt(b)}% stacked is an effective discount of <b>{fmt(eff, 2)}%</b>, not {fmt(a + b)}%.</p>}
    </Card>
  );
}

function EmiCalc({ loan }: { loan?: boolean }) {
  const [p, setP] = React.useState("2500000");
  const [r, setR] = React.useState("8.5");
  const [t, setT] = React.useState("20");
  const [unit, setUnit] = React.useState<"y" | "m">("y");
  const [extra, setExtra] = React.useState("");
  const [show, setShow] = React.useState(false);
  const P = num(p), R = num(r), months = Math.round(unit === "y" ? num(t) * 12 : num(t));
  const valid = P > 0 && R >= 0 && months > 0 && months <= 600;
  const e = valid ? emi(P, R, months) : NaN;
  const rows = React.useMemo(() => (valid ? amortise(P, R, months) : []), [valid, P, R, months]);
  const X = num(extra) || 0;
  const rowsX = React.useMemo(() => (valid && X > 0 ? amortise(P, R, months, X) : null), [valid, P, R, months, X]);
  const totalInt = rows.reduce((s, x) => s + x.interest, 0);
  const totalIntX = rowsX?.reduce((s, x) => s + x.interest, 0) ?? 0;
  const pctInt = totalInt / (P + totalInt);
  return (
    <Card>
      <Grid>
        <NumField label="Loan amount" value={p} onChange={setP} prefix="₹" hint={Number.isFinite(P) ? money(P).replace(".00", "") : undefined} />
        <NumField label="Interest rate (per year)" value={r} onChange={setR} suffix="%" />
        <div className="space-y-1.5">
          <NumField label="Tenure" value={t} onChange={setT} suffix={unit === "y" ? "years" : "months"} />
          <Segmented size="sm" label="Tenure unit" value={unit} onChange={setUnit} options={[{ value: "y", label: "Years" }, { value: "m", label: "Months" }]} />
        </div>
        {loan && <NumField label="Extra payment each month (optional)" value={extra} onChange={setExtra} prefix="₹" />}
      </Grid>
      {!valid ? <p className="text-sm text-fg-muted">Enter a positive amount, a rate of 0 or more, and a tenure up to 50 years.</p> : (
        <>
          <BigResult label="Monthly EMI" value={money(e)} />
          <Stats>
            <Stat label="Principal" value={money(P)} />
            <Stat label="Total interest" value={money(totalInt)} />
            <Stat label="Total payable" value={money(P + totalInt)} />
          </Stats>
          <div aria-hidden className="flex h-3 overflow-hidden rounded-full bg-surface-3"><div className="bg-accent" style={{ width: `${(1 - pctInt) * 100}%` }} /><div className="flex-1 bg-warning/70" /></div>
          <p className="text-xs text-fg-muted">Principal {fmt((1 - pctInt) * 100, 1)}% · Interest {fmt(pctInt * 100, 1)}%. Calculated with monthly reducing balance, the method used by most Indian banks.</p>
          {rowsX && (
            <div className="rounded-md border border-success/30 bg-success-soft p-3 text-sm">
              Paying {money(X)} extra each month clears the loan in <b>{rowsX.length} months</b> instead of {months} ({months - rowsX.length} months sooner) and saves <b>{money(totalInt - totalIntX)}</b> in interest.
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setShow((s) => !s)}>{show ? "Hide" : "Show"} amortisation schedule</Button>
            <DownloadButton size="sm" variant="outline" filename="amortisation-schedule.csv" mime="text/csv" label="Download CSV"
              text={toCsv({ headers: ["Month", "Payment", "Principal", "Interest", "Balance"], rows: (rowsX ?? rows).map((x) => [x.month, x.payment.toFixed(2), x.principal.toFixed(2), x.interest.toFixed(2), x.balance.toFixed(2)].map(String)) })} />
          </div>
          {show && (
            <div className="max-h-96 overflow-auto rounded-md border border-border">
              <table className="w-full text-right text-sm tabular-nums">
                <thead className="sticky top-0 bg-surface-2 text-xs text-fg-muted"><tr><th className="px-3 py-2 text-left">Month</th><th className="px-3">Payment</th><th className="px-3">Principal</th><th className="px-3">Interest</th><th className="px-3">Balance</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {(rowsX ?? rows).map((x) => <tr key={x.month}><td className="px-3 py-1.5 text-left">{x.month}</td><td className="px-3">{fmt(x.payment, 0)}</td><td className="px-3">{fmt(x.principal, 0)}</td><td className="px-3">{fmt(x.interest, 0)}</td><td className="px-3">{fmt(x.balance, 0)}</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function Simple() {
  const [p, setP] = React.useState("100000"); const [r, setR] = React.useState("7"); const [t, setT] = React.useState("3");
  const si = (num(p) * num(r) * num(t)) / 100;
  return (
    <Card>
      <Grid><NumField label="Principal" value={p} onChange={setP} prefix="₹" /><NumField label="Rate (per year)" value={r} onChange={setR} suffix="%" /><NumField label="Time" value={t} onChange={setT} suffix="years" /></Grid>
      <BigResult label="Maturity amount" value={money(num(p) + si)} sub={`Interest: ${money(si)}`} />
      <p className="text-xs text-fg-muted">Simple interest = P × R × T ÷ 100.</p>
    </Card>
  );
}

function Compound() {
  const [p, setP] = React.useState("100000"); const [r, setR] = React.useState("7.5"); const [t, setT] = React.useState("5");
  const [n, setN] = React.useState("4"); const [c, setC] = React.useState("");
  const P = num(p), R = num(r), T = num(t);
  const ok = P >= 0 && R >= 0 && T > 0 && T <= 100;
  const res = ok ? compound(P, R, T, +n, num(c) || 0) : null;
  return (
    <Card>
      <Grid>
        <NumField label="Initial amount" value={p} onChange={setP} prefix="₹" />
        <NumField label="Annual rate" value={r} onChange={setR} suffix="%" />
        <NumField label="Years" value={t} onChange={setT} />
        <div className="space-y-1.5"><Label htmlFor="ci-n">Compounding</Label>
          <Select id="ci-n" value={n} onChange={(e) => setN(e.target.value)}><option value="1">Yearly</option><option value="2">Half-yearly</option><option value="4">Quarterly (most FDs)</option><option value="12">Monthly</option><option value="365">Daily</option></Select></div>
        <NumField label="Monthly contribution (optional)" value={c} onChange={setC} prefix="₹" />
      </Grid>
      {res && (
        <>
          <BigResult label="Final balance" value={money(res.balance)} />
          <Stats><Stat label="Total invested" value={money(res.invested)} /><Stat label="Interest earned" value={money(res.interest)} /><Stat label="Effective annual rate" value={`${fmt((((1 + R / 100 / +n) ** +n) - 1) * 100, 3)}%`} /></Stats>
          <div className="max-h-72 overflow-auto rounded-md border border-border">
            <table className="w-full text-right text-sm tabular-nums"><thead className="sticky top-0 bg-surface-2 text-xs text-fg-muted"><tr><th className="px-3 py-2 text-left">Year</th><th className="px-3">Invested</th><th className="px-3">Balance</th></tr></thead>
              <tbody className="divide-y divide-border">{res.yearly.map((y) => <tr key={y.year}><td className="px-3 py-1.5 text-left">{y.year}</td><td className="px-3">{money(y.invested)}</td><td className="px-3">{money(y.balance)}</td></tr>)}</tbody></table>
          </div>
          <p className="text-xs text-fg-muted">Before tax. Actual FD returns depend on the bank&apos;s exact compounding and payout rules.</p>
        </>
      )}
    </Card>
  );
}

function Bmi() {
  const [sys, setSys] = React.useState<"metric" | "imperial">("metric");
  const [h, setH] = React.useState("170"); const [w, setW] = React.useState("68");
  const [ft, setFt] = React.useState("5"); const [inch, setIn] = React.useState("7"); const [lb, setLb] = React.useState("150");
  const hm = sys === "metric" ? num(h) / 100 : (num(ft) * 12 + (num(inch) || 0)) * 0.0254;
  const kg = sys === "metric" ? num(w) : num(lb) * 0.45359237;
  const bmi = kg / (hm * hm);
  const ok = Number.isFinite(bmi) && bmi > 5 && bmi < 100;
  const who = bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal range" : bmi < 30 ? "Overweight" : "Obese";
  const asia = bmi < 18.5 ? "Underweight" : bmi < 23 ? "Normal range" : bmi < 25 ? "Overweight" : "Obese";
  return (
    <Card>
      <Segmented label="Units" value={sys} onChange={setSys} options={[{ value: "metric", label: "Metric (cm, kg)" }, { value: "imperial", label: "Imperial (ft/in, lb)" }]} />
      <Grid>
        {sys === "metric" ? (<><NumField label="Height" value={h} onChange={setH} suffix="cm" /><NumField label="Weight" value={w} onChange={setW} suffix="kg" /></>) : (
          <><div className="grid grid-cols-2 gap-2"><NumField label="Feet" value={ft} onChange={setFt} suffix="ft" /><NumField label="Inches" value={inch} onChange={setIn} suffix="in" /></div><NumField label="Weight" value={lb} onChange={setLb} suffix="lb" /></>)}
      </Grid>
      {ok ? (
        <>
          <BigResult label="Your BMI" value={fmt(bmi, 1)} sub={`WHO: ${who} · Asian cut-offs: ${asia}`} />
          <p className="text-sm text-fg-muted">For your height, the WHO normal range (18.5–24.9) is {fmt(18.5 * hm * hm, 1)}–{fmt(24.9 * hm * hm, 1)} kg. Many Indian guidelines use 18.5–22.9 for adults of Asian descent.</p>
        </>
      ) : <p className="text-sm text-fg-muted">Enter a realistic height and weight.</p>}
    </Card>
  );
}

function Fuel() {
  const [d, setD] = React.useState("350"); const [m, setM] = React.useState("15"); const [p, setP] = React.useState("103"); const [people, setPeople] = React.useState("1");
  const [rt, setRt] = React.useState(false);
  const dist = num(d) * (rt ? 2 : 1);
  const litres = dist / num(m);
  const cost = litres * num(p);
  return (
    <Card>
      <Grid>
        <NumField label="Distance" value={d} onChange={setD} suffix="km" />
        <NumField label="Mileage" value={m} onChange={setM} suffix="km/l" />
        <NumField label="Fuel price" value={p} onChange={setP} prefix="₹" suffix="/ litre" />
        <NumField label="Split between" value={people} onChange={setPeople} suffix="people" />
      </Grid>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rt} onChange={(e) => setRt(e.target.checked)} /> Round trip</label>
      <BigResult label="Trip fuel cost" value={money(cost)} sub={`${fmt(litres, 2)} litres for ${fmt(dist)} km${num(people) > 1 ? ` · ${money(cost / num(people))} per person` : ""}`} />
    </Card>
  );
}

function Electricity() {
  const [units, setUnits] = React.useState("320");
  const [slabs, setSlabs] = React.useState<{ upto: string; rate: string }[]>([{ upto: "100", rate: "3" }, { upto: "200", rate: "4.5" }, { upto: "400", rate: "6" }, { upto: "", rate: "7.5" }]);
  const [fixed, setFixed] = React.useState("100"); const [duty, setDuty] = React.useState("5");
  const parsed: Slab[] = slabs.map((s) => ({ upto: s.upto.trim() ? num(s.upto) : null, rate: num(s.rate) || 0 }));
  const res = slabCost(num(units) || 0, parsed);
  const dutyAmt = (res.total * (num(duty) || 0)) / 100;
  const total = res.total + (num(fixed) || 0) + dutyAmt;
  return (
    <Card>
      <Grid><NumField label="Units consumed" value={units} onChange={setUnits} suffix="kWh" /><NumField label="Fixed / meter charges" value={fixed} onChange={setFixed} prefix="₹" /><NumField label="Electricity duty" value={duty} onChange={setDuty} suffix="% of energy" /></Grid>
      <div className="space-y-2">
        <Label>Slab tariff (enter your board&apos;s current rates)</Label>
        {slabs.map((s, i) => (
          <div key={i} className="flex items-end gap-2">
            <NumField className="flex-1" label={`Slab ${i + 1}: up to`} value={s.upto} placeholder="no limit" onChange={(v) => setSlabs((x) => x.map((y, j) => (j === i ? { ...y, upto: v } : y)))} suffix="units" />
            <NumField className="flex-1" label="Rate" value={s.rate} onChange={(v) => setSlabs((x) => x.map((y, j) => (j === i ? { ...y, rate: v } : y)))} prefix="₹" suffix="/ unit" />
            <Button variant="ghost" size="icon" aria-label="Remove slab" onClick={() => setSlabs((x) => x.filter((_, j) => j !== i))} disabled={slabs.length < 2}><Trash2 /></Button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setSlabs((x) => [...x, { upto: "", rate: "" }])}><Plus /> Add slab</Button>
      </div>
      <BigResult label="Estimated bill" value={money(total)} sub={`Energy ${money(res.total)} + fixed ${money(num(fixed) || 0)} + duty ${money(dutyAmt)}`} />
      <ul className="text-sm text-fg-muted">{res.lines.map((l, i) => <li key={i}>{fmt(l.from)}–{fmt(l.to)}: {fmt(l.units)} units × ₹{fmt(l.rate)} = {money(l.cost)}</li>)}</ul>
    </Card>
  );
}

function Tip() {
  const [bill, setBill] = React.useState("2400"); const [tip, setTip] = React.useState("10"); const [n, setN] = React.useState("4");
  const [round, setRound] = React.useState(false);
  const b = num(bill), t = (b * (num(tip) || 0)) / 100, people = Math.max(1, Math.floor(num(n) || 1));
  let each = (b + t) / people;
  if (round) each = Math.ceil(each);
  return (
    <Card>
      <Grid>
        <NumField label="Bill amount" value={bill} onChange={setBill} prefix="₹" />
        <div className="space-y-1.5"><NumField label="Tip" value={tip} onChange={setTip} suffix="%" />
          <div className="flex gap-1">{["0", "5", "10", "15", "20"].map((x) => <Button key={x} size="sm" className="h-7" variant={tip === x ? "primary" : "outline"} onClick={() => setTip(x)}>{x}%</Button>)}</div></div>
        <NumField label="People" value={n} onChange={setN} />
      </Grid>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={round} onChange={(e) => setRound(e.target.checked)} /> Round each share up to the nearest rupee</label>
      <BigResult label="Each person pays" value={money(each)} sub={`Tip ${money(t)} · Total ${money(b + t)}`} />
    </Card>
  );
}

export default function FinanceEngine({ tool }: EngineProps) {
  const kind = cfg(tool, "kind", "emi");
  switch (kind) {
    case "gst": return <Gst />;
    case "discount": return <Discount />;
    case "emi": return <EmiCalc />;
    case "loan": return <EmiCalc loan />;
    case "simple": return <Simple />;
    case "compound": return <Compound />;
    case "bmi": return <Bmi />;
    case "fuel": return <Fuel />;
    case "electricity": return <Electricity />;
    case "tip": return <Tip />;
    default: return <p>Unknown calculator.</p>;
  }
}
