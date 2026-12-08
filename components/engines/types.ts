import type { ToolDef } from "@/data/types";

export interface EngineProps {
  tool: ToolDef;
}

/** Reads an engine config value from the registry entry, with a typed fallback. */
export function cfg(tool: ToolDef, key: string, fallback: string): string;
export function cfg(tool: ToolDef, key: string, fallback: number): number;
export function cfg(tool: ToolDef, key: string, fallback: boolean): boolean;
export function cfg<T>(tool: ToolDef, key: string, fallback: T): T;
export function cfg(tool: ToolDef, key: string, fallback: unknown): unknown {
  const v = tool.config?.[key];
  return v === undefined ? fallback : v;
}
