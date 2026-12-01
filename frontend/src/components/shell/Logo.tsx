import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The ChemSafe logo. The artwork is ink on white; multiply blending drops
 * the white so it sits on any of the paper surfaces (including glass).
 * `markOnly` crops to the goggled diamond for the collapsed sidebar.
 */
export default function Logo({
  href = "/",
  markOnly = false,
  className,
}: {
  href?: string;
  markOnly?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="ChemSafe home"
      className={cn("flex shrink-0 items-center overflow-hidden rounded-md", markOnly ? "w-[34px]" : "w-auto", className)}
    >
      <Image
        src="/chemsafe-logo-tight.png"
        alt="ChemSafe"
        width={112}
        height={39}
        priority
        className="h-9 w-auto max-w-none mix-blend-multiply"
      />
    </Link>
  );
}
