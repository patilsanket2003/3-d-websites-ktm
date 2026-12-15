"use client";

import React, { useEffect, useRef, useState } from "react";
import { SHOWCASE_REELS, ShowcaseReel, SYSTEMS } from "@/data/systems";
import { appStore } from "@/lib/store";
import { easeDt, isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import { Headline } from "../ui/Headline";
import { HeatingParagraph } from "../ui/RollingText";
import { Button, IconButton } from "../ui/Button";
import "./ShowcaseWheel.css";

function ReelProceduralCanvas({
  reel,
  active,
  paused = false,
}: {
  reel: ShowcaseReel;
  active: boolean;
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 260;
    const h = 440;
    canvas.width = w;
    canvas.height = h;

    let t = Math.random() * 10;
    let rafId = 0;

    const drawFrame = () => {
      const [c1, c2, c3] = reel.palette;
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, c2);
      grad.addColorStop(1, c3);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Asphalt track & motion lines
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.beginPath();
      ctx.moveTo(w * 0.15, h);
      ctx.lineTo(w * 0.45, h * 0.35);
      ctx.lineTo(w * 0.55, h * 0.35);
      ctx.lineTo(w * 0.85, h);
      ctx.fill();

      if (reel.mode === "wireframe") {
        // Speed tunnel + split headlight glow
        ctx.strokeStyle = c1;
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const z = (i / 8 + t * 0.18) % 1;
          const size = 24 + Math.pow(z, 1.8) * 230;
          ctx.globalAlpha = 0.25 + z * 0.75;
          ctx.strokeRect(w / 2 - size / 2, h * 0.44 - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
      } else if (reel.mode === "neural") {
        // Burnout tire smoke rings
        for (let r = 20; r < 145; r += 24) {
          ctx.strokeStyle = r % 48 === 20 ? c1 : "rgba(247,245,242,0.22)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(
            w * 0.5 + Math.sin(t * 2 + r) * 8,
            h * 0.48,
            r + Math.cos(t * 1.4) * 5,
            0,
            Math.PI * 2
          );
          ctx.stroke();
        }
      } else if (reel.mode === "plasma") {
        // Headlight beams slicing rain
        ctx.strokeStyle = c1;
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 14; i++) {
          const x = ((i * 29 + t * 80) % (w + 60)) - 30;
          const y = ((i * 53 + t * 240) % (h + 40)) - 20;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 10, y + 26);
          ctx.stroke();
        }
        ctx.fillStyle = "#f7f5f2";
        ctx.beginPath();
        ctx.arc(w / 2 - 22, h * 0.45, 10, 0, Math.PI * 2);
        ctx.arc(w / 2 + 22, h * 0.45, 10, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Wheelie angle horizon waves
        for (let l = 0; l < 5; l++) {
          ctx.strokeStyle = l % 2 === 0 ? c1 : "rgba(247,245,242,0.5)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 6) {
            const y =
              h * 0.46 +
              Math.sin(x * 0.035 + t * (2 + l * 0.3)) * (20 + l * 8) * Math.sin((x / w) * Math.PI);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
    };

    drawFrame();

    if (!active || paused || prefersReducedMotion()) return;

    const loop = () => {
      rafId = requestAnimationFrame(loop);
      t += 0.018;
      drawFrame();
    };
    rafId = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(rafId);
  }, [reel, active, paused]);

  return <canvas ref={canvasRef} className="reel-card-canvas" />;
}

export function ShowcaseWheel() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const cards = [...SHOWCASE_REELS, ...SHOWCASE_REELS, ...SHOWCASE_REELS];
  const [centerIndex, setCenterIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [driftPct, setDriftPct] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [viewerPaused, setViewerPaused] = useState(false);
  const [viewerProgress, setViewerProgress] = useState(0);
  const [pullOffsetY, setPullOffsetY] = useState(0);

  const wheelState = useRef({
    pos: 0,
    goal: 0,
    dragging: false,
    startX: 0,
    lastX: 0,
    vel: 0,
    dragDist: 0,
    hovering: false,
    restUntil: 0,
    paused: false,
    settling: false,
  });

  useEffect(() => {
    wheelState.current.paused = isPaused;
  }, [isPaused]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const touch = isTouchDevice();
    const reduced = prefersReducedMotion();
    const N = cards.length;
    let rafId = 0;
    let lastNow = performance.now();
    let driftAccum = 0;
    let lastNearest = -1;
    let lastUiSync = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      if (section.classList.contains("asleep")) {
        lastNow = now;
        return;
      }

      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      const st = wheelState.current;

      if (!st.dragging && !reduced) {
        if (st.settling) {
          st.pos += (st.goal - st.pos) * easeDt(7, dt);
          if (Math.abs(st.goal - st.pos) < 0.004) {
            st.pos = ((st.goal % N) + N) % N;
            st.settling = false;
            st.restUntil = now + 2500;
          }
        } else if (!st.paused && !st.hovering && now > st.restUntil && viewerIndex === null) {
          st.pos = (st.pos + 0.13 * dt) % N;
          driftAccum = (driftAccum + 0.13 * dt) % 1;
          if (now - lastUiSync > 90) {
            lastUiSync = now;
            setDriftPct(driftAccum);
          }
        }
      }

      const cardW = touch ? 215 : Math.min(252, Math.max(200, window.innerWidth * 0.18));
      const nearest = ((Math.round(st.pos) % N) + N) % N;
      if (nearest !== lastNearest) {
        lastNearest = nearest;
        setCenterIndex(nearest);
      }

      cards.forEach((_, idx) => {
        const el = cardRefs.current[idx];
        if (!el) return;

        let o = idx - st.pos;
        while (o > N / 2) o -= N;
        while (o < -N / 2) o += N;

        const absO = Math.abs(o);
        if (absO > 4.6) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          return;
        }

        const x = Math.sign(o) * 1.12 * Math.pow(absO, 1.055) * cardW;
        const depth = -0.4 * Math.pow(absO, 1.4) * 260;
        const turn = Math.sign(o) * Math.min(absO * 9, 45);
        const scale = Math.max(0.74, 1 - absO * 0.06);

        el.style.opacity = `${Math.max(0, 1 - absO * 0.18)}`;
        el.style.pointerEvents = "auto";
        el.style.zIndex = `${Math.round(20 - absO * 3)}`;
        el.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${depth.toFixed(
          1
        )}px) rotateY(${(-turn).toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      });
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [cards.length, viewerIndex]);

  const stepWheel = (dir: number) => {
    const st = wheelState.current;
    st.goal = Math.round(st.pos) + dir;
    st.settling = true;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const st = wheelState.current;
    st.dragging = true;
    st.settling = false;
    st.startX = e.clientX;
    st.lastX = e.clientX;
    st.vel = 0;
    st.dragDist = 0;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const st = wheelState.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    st.lastX = e.clientX;
    st.dragDist += Math.abs(dx);
    st.vel = dx;
    st.pos -= dx / 240;
  };

  const onPointerUp = () => {
    const st = wheelState.current;
    if (!st.dragging) return;
    st.dragging = false;
    const flick = -st.vel * 0.04;
    st.goal = Math.round(st.pos + flick);
    st.settling = true;
  };

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (viewerIndex !== null) {
      if (!dlg.open) dlg.showModal();
      document.body.classList.add("scroll-locked");
      setViewerProgress(0);
      setViewerPaused(false);
    } else {
      if (dlg.open) dlg.close();
      document.body.classList.remove("scroll-locked");
    }
  }, [viewerIndex]);

  useEffect(() => {
    if (viewerIndex === null || viewerPaused) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = (now - last) / 1000;
      last = now;
      setViewerProgress((p) => {
        const next = p + dt / 7.5;
        if (next >= 1) {
          setViewerIndex((prev) =>
            prev === null ? null : (prev + 1) % SHOWCASE_REELS.length
          );
          return 0;
        }
        return next;
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [viewerIndex, viewerPaused]);

  useEffect(() => {
    if (viewerIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setViewerIndex(null);
      } else if (e.key === "ArrowRight") {
        setViewerIndex((i) => ((i ?? 0) + 1) % SHOWCASE_REELS.length);
        setViewerProgress(0);
      } else if (e.key === "ArrowLeft") {
        setViewerIndex((i) => ((i ?? 0) - 1 + SHOWCASE_REELS.length) % SHOWCASE_REELS.length);
        setViewerProgress(0);
      } else if (e.key === " ") {
        e.preventDefault();
        setViewerPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerIndex]);

  const viewerGesture = useRef({
    downY: 0,
    downX: 0,
    downAt: 0,
    active: false,
    holding: false,
    holdTimer: 0,
  });

  const activeReel = viewerIndex !== null ? SHOWCASE_REELS[viewerIndex] : null;
  const activeBike = activeReel
    ? SYSTEMS.find((s) => s.id === activeReel.systemId) ?? SYSTEMS[0]
    : null;

  return (
    <section ref={sectionRef} id="reels" data-section className="reels-section">
      <div className="reels-head">
        <div>
          <Headline text="RIDER BLOGS" className="reels-title" />
        </div>

        <HeatingParagraph
          text="Wheelies, burnouts and long empty roads, from KTM riders. Tap a reel to watch it with the sound on."
          className="reels-sub"
        />

        <div className="reels-controls">
          <IconButton aria-label="Previous reel" onClick={() => stepWheel(-1)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M15 6L9 12L15 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </IconButton>

          <div className="reels-pause-wrap">
            <svg className="reels-pause-ring" viewBox="0 0 54 54" aria-hidden="true">
              <circle
                cx="27"
                cy="27"
                r="24"
                fill="none"
                stroke="rgba(11,11,12,0.12)"
                strokeWidth="2.5"
              />
              <circle
                cx="27"
                cy="27"
                r="24"
                fill="none"
                stroke="#ff6600"
                strokeWidth="2.5"
                strokeDasharray="150.8"
                strokeDashoffset={150.8 * (1 - driftPct)}
              />
            </svg>
            <IconButton
              aria-label={isPaused ? "Resume wheel" : "Pause wheel"}
              onClick={() => setIsPaused((p) => !p)}
            >
              {isPaused ? (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5V19L19 12L8 5Z" />
                </svg>
              ) : (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              )}
            </IconButton>
          </div>

          <IconButton aria-label="Next reel" onClick={() => stepWheel(1)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M9 6L15 12L9 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </IconButton>
        </div>
      </div>

      <div
        ref={stageRef}
        className="reels-stage"
        onMouseEnter={() => {
          wheelState.current.hovering = true;
        }}
        onMouseLeave={() => {
          wheelState.current.hovering = false;
          onPointerUp();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        {cards.map((reel, idx) => {
          const dist = Math.min(
            Math.abs(idx - centerIndex),
            cards.length - Math.abs(idx - centerIndex)
          );
          const isCenter = idx === centerIndex;
          const shouldAnimate = dist <= 1;

          return (
            <div
              key={`${reel.id}-${idx}`}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              className={`reel-card ${isCenter ? "is-center" : ""}`}
              role="button"
              tabIndex={isCenter ? 0 : -1}
              aria-label={`Open reel: ${reel.title}`}
              onClick={() => {
                if (wheelState.current.dragDist > 8) return;
                setViewerIndex(idx % SHOWCASE_REELS.length);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setViewerIndex(idx % SHOWCASE_REELS.length);
                }
              }}
            >
              <ReelProceduralCanvas reel={reel} active={shouldAnimate} paused={isPaused} />

              <div className="reel-play-badge" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5V19L19 12L8 5Z" />
                </svg>
              </div>

              <div className="reel-card-overlay">
                <div className="reel-card-top">
                  <span className="reel-tag">{reel.tag}</span>
                  <span className="reel-tag">{reel.duration}</span>
                </div>
                <div>
                  <div className="reel-card-title">{reel.title}</div>
                  <div className="reel-card-place">{reel.place}</div>
                  {isCenter && (
                    <div className="reel-card-bar">
                      <div className="reel-card-bar-fill" style={{ width: `${driftPct * 100}%` }} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <dialog ref={dialogRef} className="reel-dialog" aria-label="Reel viewer">
        {activeReel && activeBike && (
          <>
            <div
              className="reel-viewer-frame"
              style={{
                transform: `translateY(${pullOffsetY}px) scale(${Math.max(
                  0.85,
                  1 - pullOffsetY / 700
                )})`,
              }}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                const g = viewerGesture.current;
                g.active = true;
                g.downX = e.clientX;
                g.downY = e.clientY;
                g.downAt = performance.now();
                g.holding = false;
                g.holdTimer = window.setTimeout(() => {
                  g.holding = true;
                  setViewerPaused(true);
                }, 220);
              }}
              onPointerMove={(e) => {
                const g = viewerGesture.current;
                if (!g.active) return;
                const dy = e.clientY - g.downY;
                const dx = e.clientX - g.downX;
                if (Math.hypot(dx, dy) > 10) {
                  window.clearTimeout(g.holdTimer);
                }
                if (dy > 0 && dy > Math.abs(dx)) {
                  setPullOffsetY(dy);
                }
              }}
              onPointerUp={(e) => {
                const g = viewerGesture.current;
                if (!g.active) return;
                g.active = false;
                window.clearTimeout(g.holdTimer);

                const dy = e.clientY - g.downY;
                const dx = e.clientX - g.downX;
                setPullOffsetY(0);

                if (g.holding) {
                  setViewerPaused(false);
                  return;
                }
                if (dy > 110) {
                  setViewerIndex(null);
                  return;
                }
                if (Math.abs(dx) > 45) {
                  setViewerIndex((i) =>
                    dx < 0
                      ? ((i ?? 0) + 1) % SHOWCASE_REELS.length
                      : ((i ?? 0) - 1 + SHOWCASE_REELS.length) % SHOWCASE_REELS.length
                  );
                  setViewerProgress(0);
                  return;
                }

                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const relX = (e.clientX - rect.left) / rect.width;
                if (relX < 0.3) {
                  setViewerIndex(
                    (i) => ((i ?? 0) - 1 + SHOWCASE_REELS.length) % SHOWCASE_REELS.length
                  );
                  setViewerProgress(0);
                } else if (relX > 0.7) {
                  setViewerIndex((i) => ((i ?? 0) + 1) % SHOWCASE_REELS.length);
                  setViewerProgress(0);
                } else {
                  setViewerPaused((p) => !p);
                }
              }}
            >
              <div className="reel-viewer-canvas">
                <ReelProceduralCanvas reel={activeReel} active paused={viewerPaused} />
              </div>

              <div className="reel-viewer-ui">
                <div>
                  <div className="reel-progress-row">
                    {SHOWCASE_REELS.map((r, i) => (
                      <div key={r.id} className="reel-progress-seg">
                        <div
                          className="reel-progress-seg-fill"
                          style={{
                            width:
                              i < (viewerIndex ?? 0)
                                ? "100%"
                                : i === viewerIndex
                                ? `${viewerProgress * 100}%`
                                : "0%",
                          }}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="reel-viewer-topbar">
                    <div className="reel-viewer-author">
                      <div className="reel-viewer-avatar">KB</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>KTM Bikeville</div>
                        <div style={{ fontSize: 11, opacity: 0.75 }}>{activeReel.place}</div>
                      </div>
                    </div>

                    <div className="reel-viewer-actions">
                      <button
                        type="button"
                        className="reel-viewer-icon"
                        aria-label={viewerPaused ? "Play" : "Pause"}
                        onClick={() => setViewerPaused((p) => !p)}
                      >
                        {viewerPaused ? "▶" : "❚❚"}
                      </button>
                      <button
                        type="button"
                        className="reel-viewer-icon"
                        aria-label="Close reel viewer"
                        onClick={() => setViewerIndex(null)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </div>

                <div className="reel-viewer-bottom">
                  <div className="reel-viewer-title">{activeReel.title}</div>
                  <p className="reel-viewer-story">{activeReel.story}</p>

                  <div className="reel-viewer-card">
                    <div>
                      <div style={{ fontSize: 11, opacity: 0.65 }}>{activeReel.matchType}</div>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>{activeBike.name}</div>
                      <div style={{ fontSize: 13, color: "var(--orange)" }}>
                        {activeBike.priceFormatted}
                      </div>
                    </div>
                    <Button
                      label="See it"
                      variant="orange"
                      onClick={() => {
                        const targetId = activeBike.id;
                        setViewerIndex(null);
                        appStore.openSystemFromAnywhere(targetId);
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="reel-viewer-hint">
              Arrow keys to skip. Space to pause. Esc to close.
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
