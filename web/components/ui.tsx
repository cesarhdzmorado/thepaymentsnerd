import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
} from "react";

type MaybeClass = string | false | null | undefined;

function cx(...classes: MaybeClass[]) {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariantMap: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] font-mono",
  secondary:
    "border border-[var(--border-strong)] bg-transparent text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] font-mono",
  ghost:
    "border border-[var(--border)] bg-transparent text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)] font-mono",
  danger:
    "bg-[var(--error)] text-white hover:opacity-90",
};

const buttonSizeMap: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-6 py-3 text-sm",
  lg: "px-8 py-3.5 text-base",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  return cx(
    // Sharp corners + Swiss-neutral tracking.
    "inline-flex items-center justify-center gap-2 rounded-[3px] font-semibold",
    "transition-colors duration-150",
    "focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
    "disabled:cursor-not-allowed disabled:opacity-50",
    buttonVariantMap[variant],
    buttonSizeMap[size],
    className
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <a className={buttonClasses({ variant, size, className })} {...props} />
  );
}

function inputClasses({ className }: { className?: string } = {}) {
  return cx(
    // Swiss input — sharp corners, ink border, paper fill.
    "w-full rounded-[3px] border border-[var(--border-input)] bg-[var(--bg)] px-3.5 py-3.5",
    "font-mono text-[16px] leading-none text-[var(--text)]",
    "placeholder:text-[var(--muted)]",
    "outline-none",
    "transition-colors duration-150",
    "focus:border-[var(--focus)]",
    "disabled:opacity-50 disabled:cursor-not-allowed",
    className
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={inputClasses({ className })} {...props} />;
}

export function cardClasses({
  strong,
  className,
}: {
  strong?: boolean;
  className?: string;
} = {}) {
  return cx(strong ? "card-surface-strong" : "card-surface", className);
}

export function Card({
  strong,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { strong?: boolean }) {
  return <div className={cardClasses({ strong, className })} {...props} />;
}

