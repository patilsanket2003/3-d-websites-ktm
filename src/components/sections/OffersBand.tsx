"use client";

import React, { useEffect, useRef } from "react";
import { OFFERS_ITEMS } from "@/data/systems";
import { prefersReducedMotion } from "@/lib/scroll";
import "./CapabilitiesDoors.css";

export function OffersBand() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const track = trackRef.current;
    const setEl = setRef.current;
    const wrap = wrapRef.current;
    if (!track || !setEl || !wrap) return;

    let x = 0;
    let speed = 70;
    let direction = 1;
    let lastY = window.scrollY;
    let lastNow = performance.now();
    let rafId = 0;
    let velocity = 0;

    const onScroll = () => {
      const y = window.scrollY;
      velocity = y - lastY;
      lastY = y;
      if (Math.abs(velocity) > 0.5) {
        direction = Math.sign(velocity);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const rect = wrap.getBoundingClientRect();
      if (rect.bottom < -120 || rect.top > window.innerHeight + 120) return;

      const setWidth = setEl.offsetWidth || 1200;
      const targetSpeed = direction * (70 + Math.min(Math.abs(velocity) * 26, 1500));
      speed += (targetSpeed - speed) * 0.08;
      velocity *= 0.88;

      x = (x - speed * dt) % setWidth;
      if (x > 0) x -= setWidth;

      const lean = Math.max(-16, Math.min(16, -velocity * 0.4));
      track.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) skewX(${lean.toFixed(2)}deg)`;
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const renderSet = (keyPrefix: string) => (
    <div ref={keyPrefix === "a" ? setRef : undefined} className="offers-set">
      {OFFERS_ITEMS.map((item, idx) => (
        <React.Fragment key={`${keyPrefix}-${idx}`}>
          <span className="offers-item">{item}</span>
          <span className="offers-bars" aria-hidden="true">
            ////
          </span>
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <div ref={wrapRef} className="offers-band-wrap" aria-hidden="true">
      <div className="offers-band">
        <div ref={trackRef} className="offers-track">
          {renderSet("a")}
          {renderSet("b")}
        </div>
      </div>
    </div>
  );
}

