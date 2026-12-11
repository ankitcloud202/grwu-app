"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeSlash, GoogleLogo, CircleNotch } from "@phosphor-icons/react";
import styles from "./form.module.css";

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  icon?: ReactNode;
  labelAction?: ReactNode;
  error?: string;
};

export function TextField({ id, label, icon, labelAction, error, className, ...input }: TextFieldProps) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        <span>{label}</span>
        {labelAction}
      </label>
      <div className={styles.control}>
        {icon && <span className={styles.controlIcon}>{icon}</span>}
        <input
          id={id}
          className={`${styles.input} ${className ?? ""}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...input}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

type PasswordFieldProps = Omit<TextFieldProps, "type"> & { after?: ReactNode };

export function PasswordField({ after, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={props.id}>
        <span>{props.label}</span>
        {props.labelAction}
      </label>
      <div className={styles.control}>
        {props.icon && <span className={styles.controlIcon}>{props.icon}</span>}
        <input
          id={props.id}
          name={props.name}
          value={props.value}
          onChange={props.onChange}
          placeholder={props.placeholder}
          autoComplete={props.autoComplete}
          required={props.required}
          type={visible ? "text" : "password"}
          className={`${styles.input} ${styles.inputWithAction}`}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={props.error ? `${props.id}-error` : undefined}
        />
        <button
          type="button"
          className={styles.iconButton}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeSlash size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div>
      {props.error && (
        <p id={`${props.id}-error`} className={styles.error}>
          {props.error}
        </p>
      )}
      {after}
    </div>
  );
}

export function GoogleButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className={styles.secondary} onClick={onClick}>
      <GoogleLogo size={20} weight="bold" aria-hidden="true" />
      {label}
    </button>
  );
}

export function SubmitButton({ busy, disabled, children }: { busy: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="submit" className={styles.primary} disabled={busy || disabled} aria-busy={busy}>
      {busy && <CircleNotch size={20} className={styles.spin} aria-hidden="true" />}
      {children}
    </button>
  );
}
