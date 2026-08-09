import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase",
  {
    variants: {
      variant: {
        high: "bg-warning-container/30 text-warning border border-warning/40",
        medium:
          "bg-muted text-secondary border border-border",
        review:
          "bg-primary-muted text-primary border border-primary/30",
        success:
          "bg-success/10 text-success border border-success/30",
        destructive:
          "bg-destructive-container/30 text-destructive border border-destructive/30",
      },
    },
    defaultVariants: {
      variant: "medium",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(badgeVariants({ variant, className }))}
        {...props}
      />
    );
  }
);
Badge.displayName = "Badge";

export { Badge, badgeVariants };
