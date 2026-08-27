import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-sm border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 font-mono uppercase tracking-widest -rotate-2 transform",
  {
    variants: {
      variant: {
        default:
          "border-primary text-primary shadow-sm",
        secondary:
          "border-secondary text-secondary-foreground",
        destructive:
          "border-destructive text-destructive shadow-sm",
        outline: "text-foreground",
        verified: "border-bale-green text-bale-green",
        pending: "border-ledger-ink text-ledger-ink",
        disputed: "border-scrap-rust text-scrap-rust",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
