import Link from "next/link";
import type { ToolSummary } from "@/data/registry";
import { ToolIcon } from "@/components/icons";
import { Badge } from "@/components/ui/feedback";
import { cn } from "@/lib/utils/cn";

export function ToolCard({ tool, className, compact = false }: { tool: Pick<ToolSummary, "slug" | "name" | "description" | "icon" | "status">; className?: string; compact?: boolean }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className={cn(
        "group flex gap-3 rounded-lg border border-border bg-surface p-3.5 transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-md",
        className,
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-muted transition-colors group-hover:border-accent/30 group-hover:bg-accent-soft group-hover:text-accent-soft-fg">
        <ToolIcon name={tool.icon} className="size-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-[14px] font-medium text-fg">{tool.name}</span>
          {tool.status === "limited" && <Badge tone="warning">Limited</Badge>}
          {tool.status === "unsupported" && <Badge>Not available</Badge>}
        </span>
        {!compact && <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-fg-muted">{tool.description}</span>}
      </span>
    </Link>
  );
}

export function ToolGrid({ tools, compact }: { tools: Pick<ToolSummary, "slug" | "name" | "description" | "icon" | "status" | "id">[]; compact?: boolean }) {
  return (
    <div className={cn("grid gap-2.5 sm:grid-cols-2", compact ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
      {tools.map((t) => (
        <ToolCard key={t.id} tool={t} compact={compact} />
      ))}
    </div>
  );
}
