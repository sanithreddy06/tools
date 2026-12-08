"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/feedback";
import { LocalBackup, isArrayOf, uid } from "@/components/tools/local-data";
import { useLocalStore } from "@/hooks/use-local-store";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

type Pri = "high" | "normal" | "low";
interface Task { id: string; text: string; done: boolean; pri: Pri; due?: string; created: number }
const PRI_ORDER: Record<Pri, number> = { high: 0, normal: 1, low: 2 };
const today = () => new Date().toLocaleDateString("en-CA");

export default function TodoEngine(_: EngineProps) {
  const [tasks, setTasks] = useLocalStore<Task[]>("todo", []);
  const [text, setText] = React.useState("");
  const [pri, setPri] = React.useState<Pri>("normal");
  const [due, setDue] = React.useState("");
  const [filter, setFilter] = React.useState<"all" | "active" | "done" | "today">("active");
  const [sort, setSort] = React.useState<"manual" | "due" | "priority">("manual");
  const add = (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; setTasks([{ id: uid(), text: text.trim(), done: false, pri, due: due || undefined, created: Date.now() }, ...tasks]); setText(""); setDue(""); };
  const upd = (id: string, p: Partial<Task>) => setTasks(tasks.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const t0 = today();
  let shown = tasks.filter((t) => filter === "all" || (filter === "active" ? !t.done : filter === "done" ? t.done : !t.done && !!t.due && t.due <= t0));
  if (sort === "due") shown = [...shown].sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
  if (sort === "priority") shown = [...shown].sort((a, b) => PRI_ORDER[a.pri] - PRI_ORDER[b.pri]);
  const left = tasks.filter((t) => !t.done).length;
  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <Input className="min-w-60 flex-1" placeholder="Add a task and press Enter" value={text} onChange={(e) => setText(e.target.value)} aria-label="New task" />
        <Select className="w-32" value={pri} onChange={(e) => setPri(e.target.value as Pri)} aria-label="Priority"><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></Select>
        <Input type="date" className="w-40" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" />
        <Button type="submit" variant="primary"><Plus /> Add</Button>
      </form>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Show" value={filter} onChange={setFilter} options={[{ value: "active", label: `Active (${left})` }, { value: "today", label: "Due" }, { value: "done", label: "Done" }, { value: "all", label: "All" }]} />
        <Segmented label="Sort" value={sort} onChange={setSort} options={[{ value: "manual", label: "Newest" }, { value: "due", label: "Due date" }, { value: "priority", label: "Priority" }]} />
        {tasks.some((t) => t.done) && <Button size="sm" variant="ghost" onClick={() => setTasks(tasks.filter((t) => !t.done))}>Clear completed</Button>}
      </div>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {shown.length === 0 && <li className="p-6 text-center text-sm text-fg-muted">{filter === "done" ? "Nothing completed yet." : "No tasks here."}</li>}
        {shown.map((t) => {
          const overdue = !t.done && t.due && t.due < t0;
          return (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2">
              <input type="checkbox" className="size-4" checked={t.done} onChange={(e) => upd(t.id, { done: e.target.checked })} aria-label={`Mark "${t.text}" done`} />
              <input className={cn("min-w-0 flex-1 bg-transparent text-sm focus:outline-none", t.done && "text-fg-muted line-through")} value={t.text} onChange={(e) => upd(t.id, { text: e.target.value })} aria-label="Task text" />
              {t.pri !== "normal" && <Badge tone={t.pri === "high" ? "danger" : "neutral"}>{t.pri}</Badge>}
              {t.due && <span className={cn("text-xs tabular-nums", overdue ? "text-danger" : "text-fg-muted")}>{overdue ? "overdue · " : t.due === t0 ? "today · " : ""}{t.due}</span>}
              <Button size="icon-sm" variant="ghost" aria-label={`Delete "${t.text}"`} onClick={() => setTasks(tasks.filter((x) => x.id !== t.id))}><Trash2 /></Button>
            </li>
          );
        })}
      </ul>
      <LocalBackup name="todo" data={tasks} onImport={setTasks} validate={(d): d is Task[] => isArrayOf(d, ["id", "text", "done"])} />
    </div>
  );
}
