import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { CircleAlert, CircleCheck, TriangleAlert, type LucideIcon } from "lucide-react"

const alertVariants = cva(
  "group/alert relative grid w-full max-w-reading grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 rounded-lg border px-3 py-2.5 text-left text-foreground *:[svg]:size-5",
  {
    variants: {
      variant: {
        error: "border-destructive bg-destructive-soft *:[svg]:text-destructive",
        warning: "border-warning bg-warning-soft *:[svg]:text-warning",
        success: "border-success bg-success-soft *:[svg]:text-success",
      },
    },
  }
)

const signs: Record<NonNullable<VariantProps<typeof alertVariants>["variant"]>, LucideIcon> = {
  error: CircleAlert,
  warning: TriangleAlert,
  success: CircleCheck,
}

/** An error, a warning or a success in the flow of the page, with its sign. It sets no role. A result of an action is announced by the live region around it, which exists before its content. */
function Alert({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<"div"> & Required<VariantProps<typeof alertVariants>>) {
  const Sign = signs[variant ?? "error"]
  return (
    <div
      data-slot="alert"
      data-variant={variant}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <Sign aria-hidden="true" />
      <div className="col-start-2 min-w-0">{children}</div>
    </div>
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-semibold", className)}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-foreground [&_p:not(:last-child)]:mb-2",
        className
      )}
      {...props}
    />
  )
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn("mt-2", className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
