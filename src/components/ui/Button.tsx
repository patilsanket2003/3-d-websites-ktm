"use client";

import React, { useRef, useState } from "react";
import { RollingLabel } from "./RollingText";
import { isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import "./Button.css";

export type ButtonVariant = "orange" | "dark" | "outline" | "light";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  halo?: boolean;
  arrowDirection?: "right" | "up-right" | "left";
}

export function Button({
  label,
  variant = "orange",
  halo = false,
  arrowDirection = "right",
  className = "",
  onClick,
  onMouseEnter,
  onMouseLeave,
  ...rest
}: ButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const wheelRef = useRef<HTMLSpanElement>(null);
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isTouchDevice() || prefersReducedMotion()) return;
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);

    const mx = Math.max(-9, Math.min(9, dx * 0.22));
    const my = Math.max(-9, Math.min(9, dy * 0.22));
    el.style.transform = `translate3d(${mx}px, ${my}px, 0)`;

    if (wheelRef.current) {
      wheelRef.current.style.transform = `translate3d(${mx * 0.32}px, ${my * 0.32}px, 0)`;
    }
  };

  const handlePointerLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (btnRef.current) btnRef.current.style.transform = "";
    if (wheelRef.current) wheelRef.current.style.transform = "";
    onMouseLeave?.(e);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev, { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 650);
    }
    onClick?.(e);
  };

  const arrowPath =
    arrowDirection === "up-right"
      ? "M7 17L17 7M17 7H8M17 7V16"
      : arrowDirection === "left"
      ? "M19 12H5M5 12L11 6M5 12L11 18"
      : "M5 12H19M19 12L13 6M19 12L13 18";

  return (
    <button
      ref={btnRef}
      type="button"
      className={`sig-btn sig-btn--${variant} ${className}`}
      onPointerMove={handlePointerMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={handlePointerLeave}
      onClick={handleClick}
      {...rest}
    >
      {halo && <span className="sig-btn-halo" aria-hidden="true" />}
      <span className="sig-btn-flood" aria-hidden="true" />
      <span className="sig-btn-label">
        <RollingLabel text={label} />
      </span>
      <span ref={wheelRef} className="sig-btn-wheel" aria-hidden="true">
        <span className="sig-btn-arrows">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d={arrowPath} stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d={arrowPath} stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>
      {ripples.map((r) => (
        <span key={r.id} className="sig-btn-ripple" style={{ left: r.x, top: r.y }} />
      ))}
    </button>
  );
}

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  dark?: boolean;
  children: React.ReactNode;
}

export function IconButton({ dark = false, children, className = "", ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-btn ${dark ? "icon-btn--dark" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

