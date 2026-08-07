import { forwardRef, type ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline" | "success" | "accent";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-sm hover:shadow disabled:bg-primary-300",
  secondary:
    "bg-secondary-100 text-secondary-700 hover:bg-secondary-200 active:bg-secondary-300 disabled:opacity-50",
  ghost:
    "text-secondary-600 hover:text-secondary-900 hover:bg-secondary-100 disabled:opacity-50",
  danger:
    "bg-error-600 text-white hover:bg-error-700 active:bg-error-800 shadow-sm disabled:bg-error-300",
  outline:
    "border border-secondary-300 text-secondary-700 bg-white hover:bg-secondary-50 hover:border-secondary-400 disabled:opacity-50",
  success:
    "bg-success-600 text-white hover:bg-success-700 active:bg-success-800 shadow-sm disabled:bg-success-300",
  accent:
    "bg-accent-500 text-white hover:bg-accent-600 active:bg-accent-700 shadow-sm disabled:bg-accent-300",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-lg",
  lg: "h-12 px-6 text-base gap-2 rounded-xl",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", loading, className = "", children, disabled, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 focus-visible:ring-offset-1 focus-visible:ring-offset-white disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {children}
    </button>
  )
);
Button.displayName = "Button";
export default Button;
