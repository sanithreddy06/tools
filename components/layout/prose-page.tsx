import { PageHeader } from "./page-header";

export function ProsePage({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6">
      <PageHeader title={title} description={description} crumbs={[{ href: "/", label: "Home" }, { label: title }]} />
      <div className="prose-tool space-y-4 text-[15px]">{children}</div>
    </div>
  );
}
