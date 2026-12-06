import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Icon, type IconName } from "./Icon";

type Variant = "primary" | "soft" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: IconName;
  busy?: boolean;
}

export function Button({ variant = "primary", icon, busy, children, className = "", disabled, ...rest }: ButtonProps) {
  return (
    <button className={`btn btn--${variant} ${className}`} disabled={disabled || busy} aria-busy={busy} {...rest}>
      {icon && <Icon name={icon} size={20} />}
      <span>{children}</span>
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  dot?: boolean;
}

export function IconButton({ icon, label, dot, className = "", ...rest }: IconButtonProps) {
  return (
    <button className={`ibtn ${className}`} aria-label={label} {...rest}>
      <Icon name={icon} />
      {dot && <span className="ibtn__dot" />}
    </button>
  );
}

export function IconLink({ icon, label, to }: { icon: IconName; label: string; to: string }) {
  return (
    <Link className="ibtn" to={to} aria-label={label}>
      <Icon name={icon} />
    </Link>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  trailing?: ReactNode;
  display?: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, hint, error, trailing, display, className = "", ...rest }, ref) {
  const id = useId();
  return (
    <div className={`field ${error ? "field--error" : ""} ${className}`}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <div className={`field__box ${display ? "field__box--display" : ""}`}>
        {display && (
          <span className="field__display" aria-hidden="true">
            {display}
          </span>
        )}
        <input ref={ref} id={id} className="field__input" aria-invalid={Boolean(error)} aria-describedby={hint || error ? `${id}-note` : undefined} {...rest} />
        {trailing}
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className="field__note">
          {error ?? hint}
        </p>
      )}
    </div>
  );
});

interface SwitchProps {
  checked: boolean;
  onChange(checked: boolean): void;
  label: string;
  hint?: string;
}

export function Switch({ checked, onChange, label, hint }: SwitchProps) {
  return (
    <label className="row-switch">
      <span>
        <span className="row-switch__label">{label}</span>
        {hint && <span className="row-switch__hint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="switch" />
    </label>
  );
}

export function Notice({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "info" }) {
  return (
    <p className={`notice notice--${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}
