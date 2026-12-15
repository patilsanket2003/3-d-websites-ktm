"use client";

import React, { useEffect, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { appStore } from "@/lib/store";
import { prefersReducedMotion } from "@/lib/scroll";
import "./Preloader.css";

export function Preloader() {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      appStore.setPreloaderDone();
      setGone(true);
      return;
    }

    document.body.classList.add("scroll-locked");

    const finish = () => {
      setLeaving(true);
      document.body.classList.remove("scroll-locked");
      appStore.setPreloaderDone();
      ScrollTrigger.refresh();
      window.setTimeout(() => setGone(true), 560);
    };

    const timer = window.setTimeout(finish, 1250);
    const hardCap = window.setTimeout(finish, 2400);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hardCap);
      document.body.classList.remove("scroll-locked");
    };
  }, []);

  if (gone) return null;

  return (
    <div className={`preloader ${leaving ? "is-leaving" : ""}`} aria-hidden="true">
      <div className="preloader-core">
        <div className="preloader-badge">
          <span className="preloader-block">KTM</span>
          <span className="preloader-text">BIKEVILLE</span>
        </div>
        <div className="preloader-bar">
          <div className="preloader-fill" />
        </div>
      </div>
    </div>
  );
}
