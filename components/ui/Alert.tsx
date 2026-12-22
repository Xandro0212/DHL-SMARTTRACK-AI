import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AlertVariant = "info" | "success" | "warning" | "error";

const styles: Record<AlertVariant, { box: string; icon: typeof Info; iconClass: string }> = {
  info: {
    box: "border-blue-200 bg-blue-50/80 text-blue-900",
    icon: Info,
    iconClass: "text-blue-600",
  },
  success: {
    box: "border-emerald-200 bg-emerald-50/80 text-emerald-900",
    icon: CheckCircle2,
    iconClass: "text-emerald-600",
  },
  warning: {
    box: "border-amber-200 bg-amber-50/80 text-amber-900",
    icon: TriangleAlert,
    iconClass: "text-amber-600",
  },
  error: {
    box: "border-red-200 bg-red-50/80 text-red-900",
    icon: AlertCircle,
    iconClass: "text-brand-red",
  },
};

export function Alert({
  variant = "info",
  title,
  children,
  className,
  action,
}: {
  variant?: AlertVariant;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const style = styles[variant];
  const Icon = style.icon;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-xl border px-4 py-3 text-sm", style.box, className)}
    >
      <Icon className={cn("mt-0.5 size-[18px] shrink-0", style.iconClass)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn("leading-relaxed", title && "mt-0.5 opacity-90")}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}
