import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, id, label, error, hint, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="space-y-1.5">
        {label ? (
          <label htmlFor={inputId} className="block text-sm font-medium text-ink-primary">
            {label}
          </label>
        ) : null}
        <input
          id={inputId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          className={cn(
            "flex h-9 w-full rounded-lg border bg-white px-3 py-1.5 text-sm text-ink-primary",
            "placeholder:text-ink-muted transition-colors",
            "focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100",
            "disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted",
            error ? "border-red-500 focus:border-red-600 focus:ring-red-100" : "border-surface-border",
            className
          )}
          {...props}
        />
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
        {!error && hint ? <p className="text-xs text-ink-muted">{hint}</p> : null}
      </div>
    );
  }
);
Input.displayName = "Input";
