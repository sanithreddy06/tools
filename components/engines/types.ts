import type { ToolDef } from "@/data/types";

export interface EngineProps {
  tool: ToolDef;
}

export function cfg<T = string>(tool: ToolDef, key: string, fallback: T): T {
  const v = tool.config?.[key];
  return (v === undefined ? fallback : v) as T;
}
