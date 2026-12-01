import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Title block shared by every signed-in screen. */
export default function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-8">
      {back && (
        <Link
          href={back.href}
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg"
        >
          <ArrowLeft size={15} aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold sm:text-[1.75rem]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function PageLoading({ label }: { label: string }) {
  return (
    <div role="status" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <span className="sr-only">{label}</span>
      <div aria-hidden className="skeleton h-8 w-64" />
      <div aria-hidden className="skeleton mt-3 h-4 w-96 max-w-full" />
      <div aria-hidden className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
      </div>
    </div>
  );
}
