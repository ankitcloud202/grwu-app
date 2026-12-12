"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import styles from "./dropdown.module.css";

/*
  A small menu button: shows the current choice; a click opens the choices above it (the box it
  sits in is docked at the bottom of the screen). Keys: arrows move, Enter or Space picks,
  Escape closes. A click outside closes it.
*/

export type Choice<T> = { value: T; label: string; hint?: string };

type Props<T> = {
  /** What the choice is about, for screen readers, for example "How tough". */
  label: string;
  icon?: ReactNode;
  value: T;
  choices: Choice<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Menu width in pixels, when the choices carry hints. */
  menuWidth?: number;
};

export function Dropdown<T extends string | number>({ label, icon, value, choices, onChange, disabled, menuWidth }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const current = choices.find((c) => c.value === value) ?? choices[0];

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // Focus follows the highlighted choice while the menu is open.
  useEffect(() => {
    if (open) items.current[active]?.focus({ preventScroll: true });
  }, [open, active]);

  function show() {
    setActive(Math.max(0, choices.findIndex((c) => c.value === value)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function pick(i: number) {
    onChange(choices[i].value);
    close();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        show();
      }
      return;
    }
    const last = choices.length - 1;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a >= last ? 0 : a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? last : a - 1));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : last);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div className={styles.root} ref={root} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className={styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        title={label}
        onClick={() => (open ? setOpen(false) : show())}
        disabled={disabled}
      >
        {icon}
        <span className={styles.value}>{current.label}</span>
        <CaretDown size={14} weight="bold" className={styles.caret} aria-hidden="true" />
      </button>
      {open && (
        <ul className={styles.menu} role="listbox" aria-label={label} style={menuWidth ? { width: menuWidth } : undefined}>
          {choices.map((c, i) => (
            <li
              key={String(c.value)}
              ref={(el) => {
                items.current[i] = el;
              }}
              role="option"
              aria-selected={c.value === value}
              tabIndex={-1}
              className={styles.option}
              data-active={i === active || undefined}
              onClick={() => pick(i)}
              onPointerEnter={() => setActive(i)}
            >
              <span className={styles.text}>
                <span className={styles.name}>{c.label}</span>
                {c.hint && <span className={styles.hint}>{c.hint}</span>}
              </span>
              {c.value === value && <Check size={16} weight="bold" className={styles.tick} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
