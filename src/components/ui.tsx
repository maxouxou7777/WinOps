import { Check, Loader2, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { forwardRef } from "react";
import { cn, riskLabel } from "../lib/format";
import type { Risk } from "../lib/types";

/* -------------------------------------------------------------------------- */
/* Boutons                                                                    */
/* -------------------------------------------------------------------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "subtle" | "danger" | "danger-outline";
type ButtonSize = "sm" | "md";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded font-medium whitespace-nowrap select-none transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-bg disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-[#2563EB] text-white border border-[#3B82F6]/50 hover:bg-[#1D4FD7] active:bg-[#1E40AF]",
  secondary: "bg-surface text-text border border-border hover:border-border-strong hover:bg-raised",
  ghost: "bg-transparent text-muted border border-transparent hover:text-text hover:bg-raised",
  subtle: "bg-raised text-text border border-border hover:border-border-strong",
  danger: "bg-[#DC2626] text-white border border-[#EF4444]/50 hover:bg-[#B91C1C] active:bg-[#991B1B]",
  "danger-outline": "bg-transparent text-[#F87171] border border-danger/35 hover:bg-danger/10 hover:border-danger/60",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-xs",
  md: "h-8 px-3 text-[13px]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 size={14} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = "ghost", size = "sm", className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        BUTTON_BASE,
        BUTTON_VARIANTS[variant],
        size === "sm" ? "h-7 w-7" : "h-8 w-8",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* -------------------------------------------------------------------------- */
/* Badges                                                                     */
/* -------------------------------------------------------------------------- */

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "accent" | "muted";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "border-border bg-raised text-muted",
  success: "border-success/30 bg-success/10 text-[#4ADE80]",
  warning: "border-warning/30 bg-warning/10 text-[#FBBF24]",
  danger: "border-danger/30 bg-danger/10 text-[#F87171]",
  accent: "border-accent/30 bg-accent/10 text-[#93C5FD]",
  muted: "border-border bg-transparent text-muted",
};

export function Badge({
  tone = "neutral",
  dot = false,
  mono = false,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  mono?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-[20px] items-center gap-1.5 rounded-sm border px-1.5 text-[10.5px] font-medium uppercase leading-none tracking-[0.04em] whitespace-nowrap",
        mono && "font-mono tracking-[0.02em]",
        BADGE_TONES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

const RISK_TONE: Record<Risk, BadgeTone> = {
  safe: "success",
  moderate: "warning",
  destructive: "danger",
};

export function RiskBadge({ risk, className }: { risk: Risk | string; className?: string }) {
  const known = (risk === "safe" || risk === "moderate" || risk === "destructive" ? risk : "moderate") as Risk;
  return (
    <Badge tone={RISK_TONE[known]} dot mono className={className}>
      {riskLabel(known)}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Panneaux                                                                   */
/* -------------------------------------------------------------------------- */

export interface PanelProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function Panel({ className, children, ...rest }: PanelProps) {
  return (
    <section className={cn("rounded-md border border-border bg-surface", className)} {...rest}>
      {children}
    </section>
  );
}

export function PanelHeader({
  icon: Icon,
  title,
  meta,
  actions,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex h-10 items-center justify-between gap-3 border-b border-border px-3.5", className)}>
      <div className="flex min-w-0 items-center gap-2">
        {Icon && <Icon size={14} className="shrink-0 text-muted" strokeWidth={1.75} />}
        <h2 className="truncate text-[12.5px] font-medium text-text">{title}</h2>
        {meta && <span className="truncate text-[11px] text-muted">{meta}</span>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Contrôles                                                                  */
/* -------------------------------------------------------------------------- */

export function Switch({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border p-[2px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-40",
        checked ? "border-accent/60 bg-accent/25" : "border-border-strong bg-inset hover:border-muted",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "block h-3 w-3 rounded-full transition-transform",
          checked ? "translate-x-[14px] bg-accent" : "translate-x-0 bg-faint",
        )}
      />
    </button>
  );
}

export function CheckboxIndicator({
  checked,
  indeterminate = false,
  className,
}: {
  checked: boolean;
  indeterminate?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border transition-colors",
        checked || indeterminate
          ? "border-accent bg-accent text-white"
          : "border-border-strong bg-inset text-transparent",
        className,
      )}
    >
      {indeterminate && !checked ? (
        <span className="h-[2px] w-2 rounded-full bg-white" />
      ) : (
        <Check size={11} strokeWidth={3} className={checked ? "opacity-100" : "opacity-0"} />
      )}
    </span>
  );
}

export function Checkbox({
  checked,
  onChange,
  disabled = false,
  label,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex h-4 w-4 items-center justify-center rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
    >
      <CheckboxIndicator checked={checked} />
    </button>
  );
}

export const inputClass =
  "h-8 w-full rounded border border-border bg-inset px-2.5 text-[13px] text-text placeholder:text-faint transition-colors hover:border-border-strong focus:border-accent/70 focus:outline-none focus:ring-1 focus:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-50";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(inputClass, className)} {...rest} />;
});

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  className,
}: {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("inline-flex items-center gap-0.5 rounded border border-border bg-inset p-0.5", className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
              size === "sm" ? "h-6 px-2 text-[11.5px]" : "h-7 px-2.5 text-xs",
              active
                ? "border-border-strong bg-raised text-text"
                : "border-transparent text-muted hover:text-text",
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={cn("font-mono text-[10.5px]", active ? "text-muted" : "text-faint")}>
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Feedback                                                                   */
/* -------------------------------------------------------------------------- */

export function Spinner({ size = 14, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={cn("animate-spin", className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-sm bg-[#1B1F25]", className)} />;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      {Icon && <Icon size={20} strokeWidth={1.5} className="mb-2.5 text-faint" />}
      <div className="text-[13px] font-medium text-text">{title}</div>
      {description && <p className="mt-1 max-w-[360px] text-xs leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ProgressBar({
  value,
  tone = "accent",
  className,
}: {
  value: number;
  tone?: "accent" | "success" | "warning" | "danger";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const toneClass = {
    accent: "bg-accent",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
  }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-[#22252B]", className)}>
      <div className={cn("h-full rounded-full", toneClass)} style={{ width: `${clamped}%` }} />
    </div>
  );
}
