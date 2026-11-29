import { clsx } from "clsx";
import { Loader2, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// ─── Button ───────────────────────────────────────────────────
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "success";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const base = "inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95";

  const variants = {
    primary: "bg-primary hover:bg-primaryHover text-white shadow-glow",
    secondary: "bg-surface hover:bg-card text-slate-200 border border-border",
    danger: "bg-danger hover:bg-red-600 text-white",
    ghost: "hover:bg-surface text-slate-400 hover:text-white",
    success: "bg-success hover:bg-green-600 text-white",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2.5 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button
      className={clsx(base, variants[variant], sizes[size], fullWidth && "w-full", className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : children}
    </button>
  );
}

// ─── Input ────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export function Input({ label, error, hint, leftIcon, rightIcon, className, ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-sm font-medium text-slate-300">{label}</label>}
      <div className="relative">
        {leftIcon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">{leftIcon}</div>
        )}
        <input
          className={clsx(
            "w-full bg-surface border border-border rounded-xl px-4 py-3 text-sm text-white placeholder-muted",
            "focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all",
            leftIcon && "pl-10",
            rightIcon && "pr-10",
            error && "border-danger focus:border-danger focus:ring-danger",
            className
          )}
          {...props}
        />
        {rightIcon && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">{rightIcon}</div>
        )}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

// ─── Card ─────────────────────────────────────────────────────
interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  hover?: boolean;
}

export function Card({ children, className, onClick, hover }: CardProps) {
  return (
    <div
      className={clsx(
        "bg-card rounded-2xl border border-border p-4",
        hover && "hover:border-primary/40 hover:bg-card/80 transition-all cursor-pointer",
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

// ─── Modal ────────────────────────────────────────────────────
interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
}

export function Modal({ title, onClose, children, size = "md" }: ModalProps) {
  const sizes = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-lg" };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className={clsx("w-full bg-card rounded-2xl border border-border shadow-card", sizes[size])}
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 50, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center justify-between p-5 border-b border-border">
            <h3 className="font-semibold text-white">{title}</h3>
            <button onClick={onClose} className="text-muted hover:text-white transition-colors p-1">
              <X size={18} />
            </button>
          </div>
          <div className="p-5">{children}</div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Badge ────────────────────────────────────────────────────
interface BadgeProps {
  children: React.ReactNode;
  variant?: "success" | "warning" | "danger" | "info" | "default";
  size?: "sm" | "md";
}

export function Badge({ children, variant = "default", size = "sm" }: BadgeProps) {
  const variants = {
    success: "bg-success/10 text-success border-success/20",
    warning: "bg-warning/10 text-warning border-warning/20",
    danger: "bg-danger/10 text-danger border-danger/20",
    info: "bg-primary/10 text-primary border-primary/20",
    default: "bg-surface text-muted border-border",
  };

  const sizes = { sm: "text-xs px-2 py-0.5", md: "text-sm px-3 py-1" };

  return (
    <span className={clsx("inline-flex items-center rounded-full border font-medium", variants[variant], sizes[size])}>
      {children}
    </span>
  );
}

// ─── Spinner ──────────────────────────────────────────────────
export function Spinner({ size = 20 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin text-primary" />;
}

// ─── Empty State ──────────────────────────────────────────────
interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="text-muted mb-4 opacity-40">{icon}</div>
      <h3 className="font-semibold text-slate-300 mb-1">{title}</h3>
      {description && <p className="text-sm text-muted mb-4">{description}</p>}
      {action}
    </div>
  );
}

// ─── Alert ────────────────────────────────────────────────────
interface AlertProps {
  message: string;
  variant?: "success" | "error" | "warning" | "info";
}

export function Alert({ message, variant = "info" }: AlertProps) {
  const variants = {
    success: "bg-success/10 border-success/20 text-success",
    error: "bg-danger/10 border-danger/20 text-danger",
    warning: "bg-warning/10 border-warning/20 text-warning",
    info: "bg-primary/10 border-primary/20 text-primary",
  };

  return (
    <div className={clsx("rounded-xl border px-4 py-3 text-sm font-medium", variants[variant])}>
      {message}
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={clsx("animate-pulse bg-surface rounded-xl", className)} />
  );
}

// ─── Divider ─────────────────────────────────────────────────
export function Divider({ label }: { label?: string }) {
  if (!label) return <div className="border-t border-border my-4" />;
  return (
    <div className="flex items-center gap-3 my-4">
      <div className="flex-1 border-t border-border" />
      <span className="text-xs text-muted">{label}</span>
      <div className="flex-1 border-t border-border" />
    </div>
  );
}

// ─── Progress Bar ─────────────────────────────────────────────
interface ProgressBarProps {
  value: number;
  max: number;
  color?: string;
  showLabel?: boolean;
  label?: string;
}

export function ProgressBar({ value, max, color = "bg-primary", showLabel, label }: ProgressBarProps) {
  const percent = Math.min((value / max) * 100, 100);
  const barColor = percent >= 100 ? "bg-danger" : percent >= 80 ? "bg-warning" : color;

  return (
    <div className="w-full">
      {(showLabel || label) && (
        <div className="flex justify-between text-xs text-muted mb-1.5">
          <span>{label || `${percent.toFixed(0)}%`}</span>
          <span>{percent.toFixed(0)}%</span>
        </div>
      )}
      <div className="w-full h-2 bg-surface rounded-full overflow-hidden">
        <motion.div
          className={clsx("h-full rounded-full", barColor)}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

// ─── Stat Card ────────────────────────────────────────────────
interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  color?: "success" | "danger" | "warning" | "primary" | "default";
}

export function StatCard({ label, value, sub, icon, color = "default" }: StatCardProps) {
  const colors = {
    success: "text-success",
    danger: "text-danger",
    warning: "text-warning",
    primary: "text-primary",
    default: "text-white",
  };

  return (
    <Card className="flex items-start gap-3">
      {icon && (
        <div className={clsx("mt-0.5", colors[color])}>{icon}</div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted mb-0.5">{label}</p>
        <p className={clsx("font-bold text-lg leading-tight", colors[color])}>{value}</p>
        {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
      </div>
    </Card>
  );
}