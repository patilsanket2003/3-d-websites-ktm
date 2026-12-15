"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { appStore } from "@/lib/store";
import { prefersReducedMotion } from "@/lib/scroll";
import "./SlatsTransition.css";

export function SlatsTransition() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    appStore.registerSlatsTransition((onCovered) => {
      if (prefersReducedMotion() || !containerRef.current) {
        onCovered();
        return;
      }

      const slats = Array.from(containerRef.current.querySelectorAll<HTMLDivElement>(".slat-bar"));
      gsap.killTweensOf(slats);

      const tl = gsap.timeline();
      tl.set(slats, { transformOrigin: "left center", scaleX: 0 })
        .to(slats, {
          scaleX: 1.02,
          duration: 0.34,
          stagger: 0.05,
          ease: "power3.out",
        })
        .add(() => {
          onCovered();
        })
        .set(slats, { transformOrigin: "right center" })
        .to(slats, {
          scaleX: 0,
          duration: 0.36,
          stagger: 0.05,
          ease: "power3.inOut",
        });
    });
  }, []);

  return (
    <div ref={containerRef} className="slats-overlay" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="slat-bar" />
      ))}
    </div>
  );
}

