import type { ReactNode } from "react";

/**
 * The one canonical status/badge pill. Every status chip in the app goes
 * through this component so the class string exists in exactly one place —
 * re-typing it per feature is how badges drift apart.
 */
export type StatusVariant = "accent" | "success" | "warning" | "error" | "neutral";

const VARIANTS: Record<StatusVariant, string> = {
  accent: "bg-brand-stroke/10 text-brand-stroke-dark",
  success: "bg-brand-success/10 text-brand-success",
  warning: "bg-brand-warning/10 text-brand-warning",
  error: "bg-brand-error/10 text-brand-error",
  neutral: "bg-brand-header-bg text-brand-text-secondary",
};

export default function StatusPill({
  children, variant = "neutral", className,
}: { children: ReactNode; variant?: StatusVariant; className?: string }) {
  return (
    <span className={["status-pill", VARIANTS[variant], className ?? ""].join(" ")}>
      {children}
    </span>
  );
}
