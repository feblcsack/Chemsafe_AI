import { cn } from "@/lib/utils";

type Variant = "default" | "safe" | "danger" | "warning" | "info" | "muted";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: Variant;
  /** Show the GHS-diamond status marker. On by default for status variants so
   *  meaning never rides on colour alone. */
  marker?: boolean;
}

const tone: Record<Variant, string> = {
  default: "border-line-strong bg-surface text-fg",
  safe: "border-fg/15 bg-fg/[0.06] text-fg",
  danger: "border-danger/30 bg-danger/10 text-danger",
  warning: "border-warn/30 bg-warn/[0.07] text-warn",
  info: "border-line-strong bg-raised text-muted",
  muted: "border-line text-muted",
};

export function Badge({ className, variant = "default", marker, children, ...props }: BadgeProps) {
  const showMarker = marker ?? (variant === "safe" || variant === "danger" || variant === "warning");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap",
        tone[variant],
        className
      )}
      {...props}
    >
      {showMarker && <span aria-hidden className="ghs-diamond" data-hollow={variant === "warning" ? "" : undefined} />}
      {children}
    </span>
  );
}
