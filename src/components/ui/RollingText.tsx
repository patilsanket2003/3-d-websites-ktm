"use client";

import React, { useEffect, useRef, useState } from "react";
import { appStore } from "@/lib/store";
import { isTouchDevice, prefersReducedMotion } from "@/lib/scroll";

interface HeatingParagraphProps {
  text: string;
  className?: string;
  active?: boolean;
}

export function HeatingParagraph({ text, className = "", active = true }: HeatingParagraphProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [inView, setInView] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState(() => appStore.isPreloaderDone());
  const [simple, setSimple] = useState(false);

  useEffect(() => {
    setSimple(isTouchDevice() || prefersReducedMotion());
    return appStore.subscribe(() => setPreloaderDone(appStore.isPreloaderDone()));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const visible = inView && active && preloaderDone;
  const words = text.split(/\s+/);

  if (simple) {
    return (
      <p
        ref={ref}
        className={`heat-para ${className}`}
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(14px)",
          transition: "opacity 0.55s ease, transform 0.65s var(--ease-out)",
        }}
      >
        {text}
      </p>
    );
  }

  return (
    <p ref={ref} className={`heat-para ${className}`} aria-label={text}>
      {words.map((word, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          style={{
            display: "inline-block",
            marginRight: "0.28em",
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0) skewX(0deg)" : "translateY(12px) skewX(-12deg)",
            color: visible ? "inherit" : "var(--hot)",
            transition: `opacity 0.45s ease ${idx * 24}ms, transform 0.6s var(--ease-out) ${
              idx * 24
            }ms, color 0.75s ease ${idx * 24 + 120}ms`,
          }}
        >
          {word}
        </span>
      ))}
    </p>
  );
}

export function RollingLabel({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`roll-label ${className}`} aria-label={text}>
      {Array.from(text).map((ch, idx) => (
        <span
          key={idx}
          className="roll-char"
          aria-hidden="true"
          style={{ "--char-i": idx } as React.CSSProperties}
        >
          <span className="roll-char-track">
            <span>{ch === " " ? "\u00A0" : ch}</span>
            <span>{ch === " " ? "\u00A0" : ch}</span>
          </span>
        </span>
      ))}
    </span>
  );
}

