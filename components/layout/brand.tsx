import Link from "next/link";

/** Workbench mark: a document resting on a workbench. Your file stays on your own bench (nothing is uploaded). */
export function BrandMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="5" fill="var(--fg)" />
      <path d="M9.8 4.6h3.5l2.7 2.7v4.8a.8.8 0 0 1-.8.8H9.8a.8.8 0 0 1-.8-.8V5.4a.8.8 0 0 1 .8-.8z" fill="var(--accent)" />
      <path d="M13.3 4.6v2.3a.4.4 0 0 0 .4.4H16" fill="none" stroke="var(--fg)" strokeWidth=".9" strokeLinejoin="round" opacity=".45" />
      <rect x="4.5" y="12.9" width="15" height="2.5" rx="1.25" fill="var(--bg)" />
      <rect x="6.3" y="14.6" width="2.2" height="4.9" rx=".9" fill="var(--bg)" />
      <rect x="15.5" y="14.6" width="2.2" height="4.9" rx=".9" fill="var(--bg)" />
      <path d="M8.5 17.6h7" stroke="var(--bg)" strokeWidth="1.2" strokeLinecap="round" opacity=".35" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="flex min-w-0 items-center gap-2 rounded-md font-semibold tracking-tight text-fg" aria-label="Workbench home">
      <BrandMark className="size-6 shrink-0" />
      <span className="truncate text-[15px] max-[299px]:sr-only">
        Workbench
      </span>
    </Link>
  );
}
