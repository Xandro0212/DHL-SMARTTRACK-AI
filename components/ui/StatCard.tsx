import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  yellow: "bg-brand-yellow/25 text-amber-800",
  red: "bg-red-50 text-brand-red",
  green: "bg-emerald-50 text-emerald-700",
  blue: "bg-blue-50 text-blue-700",
  violet: "bg-violet-50 text-violet-700",
  neutral: "bg-neutral-100 text-neutral-700",
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  href,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: LucideIcon;
  tone?: keyof typeof tones;
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className={cn("flex size-11 items-center justify-center rounded-xl", tones[tone])}>
          <Icon className="size-5" aria-hidden="true" />
        </div>
        {href ? (
          <ArrowUpRight
            className="size-4 text-neutral-300 transition group-hover:text-brand-red"
            aria-hidden="true"
          />
        ) : null}
      </div>
      <p className="mt-5 text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tracking-tight text-ink tabular-nums">{value}</p>
      {hint ? <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">{hint}</p> : null}
    </>
  );

  const classes = cn(
    "group rounded-2xl border border-line/80 bg-white p-5 shadow-card transition",
    href && "hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-card",
    className,
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {body}
      </Link>
    );
  }

  return <div className={classes}>{body}</div>;
}
