import Image from "next/image";

/**
 * Shared frame for the sign-in and sign-up screens: the form on a white
 * card, beside an ink panel with a Hazmon (hidden on small screens).
 */
export default function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-start justify-center px-3 pb-10 pt-24 sm:items-center sm:px-5 sm:pt-28">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[32px] border border-line bg-surface shadow-[var(--shadow-float)] lg:grid-cols-[1fr_1.05fr]">
        <div className="px-6 py-10 sm:px-12 sm:py-14">
          <p className="font-[family-name:var(--font-hand)] text-2xl text-hazard">workplace</p>
          <h1 className="mt-1 text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-muted">{description}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-line pt-5 text-sm text-muted">{footer}</div>}
        </div>

        <div aria-hidden className="relative isolate m-3 hidden overflow-hidden rounded-[24px] bg-fg lg:block">
          <Image
            src="/hazmon/pulmonar.jpeg"
            alt=""
            fill
            sizes="(min-width: 1024px) 480px, 0px"
            className="object-cover object-center opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-fg via-fg/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-8 text-canvas">
            <p className="font-[family-name:var(--font-hand)] text-3xl text-[#e2783f]">Pulmonar says:</p>
            <p className="mt-2 max-w-sm text-xl font-medium leading-snug">
              Check the zone, check your PPE, then start the job.
            </p>
            <ul className="mt-6 flex flex-wrap gap-2 text-xs">
              {["Live PPE monitoring", "Zone check-in by QR", "Supervisor alerts"].map((t) => (
                <li key={t} className="rounded-full border border-canvas/25 bg-canvas/10 px-3 py-1 backdrop-blur">{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
