"use client";

import React, { useEffect, useRef } from "react";
import { appStore } from "@/lib/store";
import { isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import { Headline } from "../ui/Headline";
import { HeatingParagraph } from "../ui/RollingText";
import { Button } from "../ui/Button";
import "./CollabSplit.css";

export function CollabSplit() {
  const leftBgRef = useRef<HTMLDivElement>(null);
  const rightBgRef = useRef<HTMLDivElement>(null);
  const secRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (isTouchDevice() || prefersReducedMotion()) return;
    let raf = 0;

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const sec = secRef.current;
        if (!sec) return;
        const r = sec.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        const progress = (window.innerHeight - r.top) / (window.innerHeight + r.height);
        const shift = (progress - 0.5) * 44;
        if (leftBgRef.current) leftBgRef.current.style.transform = `translate3d(${shift}px, 0, 0)`;
        if (rightBgRef.current) rightBgRef.current.style.transform = `translate3d(${-shift}px, 0, 0)`;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={secRef} id="trade" data-section className="trade-section">
      <div className="trade-side trade-side--left">
        <div ref={leftBgRef} className="trade-grid-bg" aria-hidden="true" />
        <div className="trade-content">
          <Headline text="WANT TO SELL YOUR BIKE?" className="trade-title" />
          <HeatingParagraph
            text="Get an instant valuation and trade in towards your next KTM."
            className="trade-desc"
          />
          <Button
            label="Sell now"
            variant="dark"
            onClick={() => appStore.scrollTo("#contact", 1.3)}
          />
        </div>
      </div>

      <div className="trade-side trade-side--right">
        <div ref={rightBgRef} className="trade-grid-bg" aria-hidden="true" />
        <div className="trade-content">
          <Headline text="LOOKING FOR A BIKE?" className="trade-title" />
          <HeatingParagraph
            text="Browse our full KTM range and find the one that fits your ride."
            className="trade-desc"
          />
          <Button
            label="Find a bike"
            variant="orange"
            onClick={() => appStore.scrollTo("#systems", 1.4)}
          />
        </div>
      </div>
    </section>
  );
}
