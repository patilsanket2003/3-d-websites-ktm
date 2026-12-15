"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { appStore } from "@/lib/store";
import { easeDt, isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import "./Headline.css";

interface HeadlineProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "div" | "span";
  className?: string;
  active?: boolean; // for toggled overlays like Hero beats
  sweep?: boolean;
  onOrange?: boolean;
}

interface WordCharMetric {
  el: HTMLSpanElement;
  narrowW: number;
  evenW: number;
  wideW: number;
  baseWdth: number;
  open: number;
  centerX: number;
  centerY: number;
  lastWrittenWdth: number;
}

export function Headline({
  text,
  as: Tag = "h2",
  className = "",
  active = true,
  sweep = false,
  onOrange = false,
}: HeadlineProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState(() => appStore.isPreloaderDone());
  const [ready, setReady] = useState(false);
  const [isSimpleMode, setIsSimpleMode] = useState(false);

  const words = useMemo(() => text.trim().split(/\s+/), [text]);

  useEffect(() => {
    setIsSimpleMode(isTouchDevice() || prefersReducedMotion());
    return appStore.subscribe(() => {
      setPreloaderDone(appStore.isPreloaderDone());
    });
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setInView(true);
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const isVisible = inView && active && preloaderDone;

  useEffect(() => {
    if (!isVisible) {
      setReady(false);
      return;
    }
    const timer = window.setTimeout(() => setReady(true), 1050);
    return () => window.clearTimeout(timer);
  }, [isVisible]);

  // Interactive Saira variable-width letter engine (desktop only)
  useEffect(() => {
    if (isSimpleMode || !isVisible) return;
    const root = rootRef.current;
    if (!root) return;

    const wordEls = Array.from(root.querySelectorAll<HTMLSpanElement>(".hl-word"));
    if (wordEls.length === 0) return;

    let metricsByWord: WordCharMetric[][] = [];
    let pointerX = -9999;
    let pointerY = -9999;
    let lastScrollTime = 0;
    let rafId = 0;
    let lastTime = performance.now();
    let sweepProgress = -1;
    let nextSweepAt = performance.now() + 1800;
    let anyMoving = false;

    const measure = () => {
      metricsByWord = wordEls.map((wEl, wIdx) => {
        const isLastWord = wIdx === wordEls.length - 1;
        const charEls = Array.from(wEl.querySelectorAll<HTMLSpanElement>(".hl-char"));
        wEl.style.width = "";

        const charMetrics: WordCharMetric[] = charEls.map((el, cIdx) => {
          const restWdth =
            isLastWord && charEls.length > 1
              ? 50 + 75 * Math.pow(cIdx / (charEls.length - 1), 1.5)
              : 62;

          el.style.fontVariationSettings = `"wdth" 50`;
          const narrowW = el.getBoundingClientRect().width;
          el.style.fontVariationSettings = `"wdth" 125`;
          const wideW = el.getBoundingClientRect().width;
          el.style.fontVariationSettings = `"wdth" ${restWdth.toFixed(1)}`;
          const evenW = el.getBoundingClientRect().width;
          const rect = el.getBoundingClientRect();

          return {
            el,
            narrowW,
            evenW,
            wideW,
            baseWdth: restWdth,
            open: 0,
            centerX: rect.left + rect.width * 0.5,
            centerY: rect.top + rect.height * 0.5,
            lastWrittenWdth: restWdth,
          };
        });

        // Lock each word's total width so neighboring elements never shift
        const wordRect = wEl.getBoundingClientRect();
        wEl.style.width = `${wordRect.width.toFixed(2)}px`;
        return charMetrics;
      });
    };

    // Wait a moment for Saira font metrics & entrance settle
    const measureTimer = window.setTimeout(measure, 120);

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      // Re-sample char positions only when pointer moves over the section
      metricsByWord.forEach((word) => {
        word.forEach((m) => {
          const r = m.el.getBoundingClientRect();
          m.centerX = r.left + r.width * 0.5;
          m.centerY = r.top + r.height * 0.5;
        });
      });
    };

    const onScroll = () => {
      lastScrollTime = performance.now();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure, { passive: true });

    const rootRectCached = () => root.getBoundingClientRect();

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (metricsByWord.length === 0) return;
      if (now - lastScrollTime < 120 && !anyMoving) return;

      const rootRect = rootRectCached();
      if (rootRect.bottom < -100 || rootRect.top > window.innerHeight + 100) return;

      if (sweep) {
        if (now > nextSweepAt && sweepProgress < 0) {
          sweepProgress = 0;
        }
        if (sweepProgress >= 0) {
          sweepProgress += dt / 1.15;
          if (sweepProgress > 1.25) {
            sweepProgress = -1;
            nextSweepAt = now + 5200;
          }
        }
      }

      const letterHeight = Math.max(rootRect.height * 0.65, 36);
      const reach = letterHeight * 1.15;
      const sweepX = rootRect.left + sweepProgress * rootRect.width;

      let moving = false;

      for (const word of metricsByWord) {
        for (const m of word) {
          const distCursor = Math.hypot(pointerX - m.centerX, pointerY - m.centerY);
          const a = distCursor < reach ? Math.exp(-Math.pow(distCursor / (reach * 0.55), 2)) : 0;

          let b = 0;
          if (sweepProgress >= 0 && sweepProgress <= 1.15) {
            const distSweep = Math.abs(sweepX - m.centerX);
            b = distSweep < reach ? Math.exp(-Math.pow(distSweep / (reach * 0.5), 2)) * 0.85 : 0;
          }

          const goal = Math.max(a, b);
          const rate = goal > m.open ? 15 : 4.5;
          m.open += (goal - m.open) * easeDt(rate, dt);
          if (m.open < 0.004 && goal === 0) m.open = 0;
          if (m.open > 0.004) moving = true;
        }

        // Balance width expansion against neighbor compression inside the word
        let grow = 0;
        let room = 0;
        for (const m of word) {
          grow += m.open * Math.max(0, m.wideW - m.evenW);
          room += (1 - m.open) * Math.max(0, m.evenW - m.narrowW);
        }

        const give = grow > 0.01 ? Math.min(1, room / grow) : 1;
        const take = room > 0.01 ? Math.min(1, grow / room) : 0;

        for (const m of word) {
          const deltaW =
            m.open * give * (m.wideW - m.evenW) - (1 - m.open) * take * (m.evenW - m.narrowW);
          const span = deltaW >= 0 ? m.wideW - m.evenW : m.evenW - m.narrowW;
          const pct = span > 0.1 ? deltaW / span : 0;
          const wdthRaw =
            pct >= 0
              ? m.baseWdth + pct * (125 - m.baseWdth)
              : m.baseWdth + pct * (m.baseWdth - 50);
          const wdth = Math.round(Math.max(50, Math.min(125, wdthRaw)) * 2) / 2;

          if (Math.abs(wdth - m.lastWrittenWdth) >= 0.5) {
            m.el.style.fontVariationSettings = `"wdth" ${wdth}`;
            m.lastWrittenWdth = wdth;
          }

          if (m.open > 0.16) {
            m.el.style.color = onOrange ? "var(--white)" : "var(--orange)";
          } else {
            m.el.style.color = "";
          }
        }
      }

      anyMoving = moving;
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      window.clearTimeout(measureTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, [isSimpleMode, isVisible, onOrange, sweep]);

  let charCounter = 0;

  return (
    <Tag
      ref={rootRef as React.RefObject<never>}
      className={`hl-root ${isVisible ? "is-visible" : ""} ${ready ? "is-ready" : ""} ${
        onOrange ? "on-orange" : ""
      } ${className}`}
      aria-label={text}
    >
      {words.map((word, wIdx) => {
        if (isSimpleMode) {
          return (
            <span
              key={wIdx}
              className="hl-word"
              style={{ "--enter-delay": `${wIdx * 55}ms` } as React.CSSProperties}
            >
              <span className="hl-simple-word">{word}</span>
            </span>
          );
        }

        const isLast = wIdx === words.length - 1;
        const chars = Array.from(word);

        return (
          <span key={wIdx} className="hl-word" aria-hidden="true">
            {chars.map((ch, cIdx) => {
              const delay = charCounter * 26;
              charCounter++;
              const restWdth =
                isLast && chars.length > 1
                  ? 50 + 75 * Math.pow(cIdx / (chars.length - 1), 1.5)
                  : 62;
              return (
                <span
                  key={cIdx}
                  className="hl-char"
                  style={
                    {
                      "--enter-delay": `${delay}ms`,
                      fontVariationSettings: `"wdth" ${restWdth.toFixed(1)}`,
                    } as React.CSSProperties
                  }
                >
                  {ch}
                </span>
              );
            })}
          </span>
        );
      })}
    </Tag>
  );
}

