import * as React from "react";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-[15px] text-fg placeholder:text-muted/80 transition-colors hover:border-muted/50 focus-visible:outline-none focus-visible:border-hazard focus-visible:ring-4 focus-visible:ring-hazard/15 aria-[invalid=true]:border-danger disabled:opacity-50";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(field, "flex h-11", className)} {...props} />
  )
);
Input.displayName = "Input";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(field, "flex py-2.5 leading-relaxed", className)} {...props} />
  )
);
Textarea.displayName = "Textarea";

export { Input, Textarea };
