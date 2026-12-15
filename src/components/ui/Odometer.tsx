"use client";

import React from "react";

interface OdometerProps {
  value: string;
  className?: string;
}

/**
 * Spinning 0-9 digit drums for counters, telemetry, and prices.
 */
export function Odometer({ value, className = "" }: OdometerProps) {
  const chars = Array.from(value);

  return (
    <span
      className={`odometer ${className}`}
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        fontVariantNumeric: "tabular-nums",
      }}
      aria-label={value}
    >
      {chars.map((ch, i) => {
        const digit = Number(ch);
        const isDigit = ch >= "0" && ch <= "9" && !Number.isNaN(digit);
        if (!isDigit) {
          return (
            <span key={i} aria-hidden="true" style={{ display: "inline-block" }}>
              {ch}
            </span>
          );
        }

        return (
          <span
            key={i}
            aria-hidden="true"
            style={{
              display: "inline-block",
              height: "1.05em",
              overflow: "hidden",
              lineHeight: "1.05em",
              verticalAlign: "bottom",
            }}
          >
            <span
              style={{
                display: "flex",
                flexDirection: "column",
                transform: `translateY(${-digit * 10}%)`,
                transition: `transform 0.72s cubic-bezier(0.16, 1, 0.3, 1) ${i * 22}ms`,
              }}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n} style={{ height: "1.05em", lineHeight: "1.05em" }}>
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

