import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { appStore } from "./store";

let initialized = false;

export function isTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function initScrollSystem() {
  if (typeof window === "undefined" || initialized) return () => {};
  initialized = true;

  gsap.registerPlugin(ScrollTrigger);
  gsap.ticker.lagSmoothing(0);

  const reduced = prefersReducedMotion();
  const touch = isTouchDevice();

  // Compute --bar (mobile browser chrome delta)
  const updateBarHeight = () => {
    const maxH = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const visualH = window.visualViewport?.height ?? window.innerHeight;
    const bar = Math.max(0, Math.round(maxH - visualH));
    document.documentElement.style.setProperty("--bar", `${bar}px`);
  };
  updateBarHeight();
  window.addEventListener("resize", updateBarHeight, { passive: true });

  let lenis: Lenis | null = null;
  let tickerCb: ((time: number) => void) | null = null;

  if (!reduced && !touch) {
    lenis = new Lenis({
      lerp: 0.11,
      smoothWheel: true,
    });

    lenis.on("scroll", () => {
      ScrollTrigger.update();
    });

    tickerCb = (time: number) => {
      lenis?.raf(time * 1000);
    };
    gsap.ticker.add(tickerCb);
  }

  appStore.registerScrollTo((target, duration = 1.35) => {
    if (lenis && !reduced) {
      lenis.scrollTo(target, { duration });
    } else {
      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior: reduced ? "auto" : "smooth" });
      } else {
        const el = document.querySelector(target);
        el?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
      }
    }
  });

  // Sleeping sections observer: pause decorative loops when out of view
  const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove("asleep");
        } else {
          entry.target.classList.add("asleep");
        }
      }
    },
    { rootMargin: "10% 0px" }
  );
  sections.forEach((sec) => observer.observe(sec));

  return () => {
    observer.disconnect();
    window.removeEventListener("resize", updateBarHeight);
    if (tickerCb) gsap.ticker.remove(tickerCb);
    lenis?.destroy();
    initialized = false;
  };
}

/**
 * Adaptive sharpness controller (from pseudocode.md §24):
 * Lowers DPR by 20% if 45+ late frames accumulate; restores if FPS doesn't improve.
 */
export class AdaptiveDPR {
  private ratio: number;
  private floor: number;
  private late = 0;
  private disabled = false;
  private testing = false;
  private testFrames = 0;
  private testSum = 0;
  private prevAvg = 0;
  private prevRatio = 1;
  private recentSum = 0;
  private recentCount = 0;

  constructor(touch: boolean) {
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    this.ratio = Math.min(dpr, touch ? 1.5 : 1.75);
    this.floor = touch ? 1.05 : 0.85;
  }

  getRatio() {
    return this.ratio;
  }

  tick(dtMs: number, onChange: (newRatio: number) => void) {
    if (this.disabled || dtMs > 200) return;

    this.recentSum += dtMs;
    this.recentCount++;

    if (this.testing) {
      this.testSum += dtMs;
      this.testFrames++;
      if (this.testFrames >= 40) {
        const avg = this.testSum / this.testFrames;
        if (avg > this.prevAvg * 0.88) {
          // Pixels weren't the bottleneck — restore sharp DPR and stop trying
          this.ratio = this.prevRatio;
          onChange(this.ratio);
          this.disabled = true;
        }
        this.testing = false;
        this.late = 0;
      }
      return;
    }

    if (dtMs > 24) this.late++;
    else this.late = Math.max(0, this.late - 1);

    if (this.late > 45 && this.ratio > this.floor) {
      this.prevAvg = this.recentCount > 0 ? this.recentSum / this.recentCount : 28;
      this.prevRatio = this.ratio;
      this.ratio = Math.max(this.floor, this.ratio * 0.8);
      onChange(this.ratio);
      this.testing = true;
      this.testFrames = 0;
      this.testSum = 0;
      this.late = 0;
    }
  }
}

export function easeDt(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * Math.min(dt, 0.05));
}

