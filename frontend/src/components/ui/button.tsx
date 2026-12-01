import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium select-none cursor-pointer transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hazard [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-fg text-canvas shadow-[var(--shadow-card)] hover:bg-fg/85",
        accent: "bg-hazard text-on-hazard shadow-[var(--shadow-card)] hover:bg-hazard-strong",
        destructive: "bg-danger text-on-hazard hover:bg-hazard-strong",
        outline: "border border-line-strong bg-surface/70 text-fg hover:bg-surface hover:border-muted/60",
        secondary: "bg-raised text-fg hover:bg-line",
        ghost: "text-fg hover:bg-raised",
        link: "text-hazard underline-offset-4 hover:underline px-0 h-auto rounded-none",
      },
      size: {
        default: "h-11 px-5 text-sm",
        sm: "h-9 px-3 text-[13px]",
        lg: "h-12 px-7 text-[15px]",
        icon: "h-11 w-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        // Default to type="button" so a button inside a form never submits by accident.
        type={asChild ? undefined : (type ?? "button")}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
