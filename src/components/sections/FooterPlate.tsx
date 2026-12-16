"use client";

import React, { useEffect, useRef, useState } from "react";
import { NAV_LINKS } from "@/data/systems";
import { appStore } from "@/lib/store";
import { easeDt, prefersReducedMotion } from "@/lib/scroll";
import { Button } from "../ui/Button";
import "./FooterPlate.css";

export function FooterPlate() {
  const sectionRef = useRef<HTMLElement>(null);
  const headlineMaskRef = useRef<HTMLDivElement>(null);
  const vehicleRef = useRef<HTMLImageElement>(null);
  const roadTrackRef = useRef<HTMLDivElement>(null);

  const [arrived, setArrived] = useState(false);
  const [revving, setRevving] = useState(false);

  const stateRef = useRef({
    started: false,
    arrived: false,
    revving: false,
    roadX: 0,
    roadSpeed: 0,
    wheelieDeg: 0,
    wheelieVel: 0,
  });

  useEffect(() => {
    stateRef.current.revving = revving;
  }, [revving]);

  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec) return;

    const reduced = prefersReducedMotion();
    if (reduced) {
      stateRef.current.started = true;
      stateRef.current.arrived = true;
      setArrived(true);
      if (headlineMaskRef.current) headlineMaskRef.current.style.clipPath = "inset(0 0% 0 0)";
      return;
    }

    let arrivalT = 0;
    let rafId = 0;
    let lastNow = performance.now();

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !stateRef.current.started) {
          stateRef.current.started = true;
          arrivalT = 0;
        }
      },
      { threshold: 0.3 }
    );
    obs.observe(sec);

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      if (sec.classList.contains("asleep")) {
        lastNow = now;
        return;
      }

      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      const st = stateRef.current;
      const vehicle = vehicleRef.current;
      const mask = headlineMaskRef.current;
      const road = roadTrackRef.current;

      if (!st.started) {
        if (vehicle) vehicle.style.transform = "translate3d(-110vw, 0, 0)";
        if (mask) mask.style.clipPath = "inset(0 100% 0 0)";
        return;
      }

      if (!st.arrived) {
        arrivalT += dt;
        const p = Math.min(1, arrivalT / 2.0);
        const eased = 1 - Math.pow(1 - p, 3.2);
        const startOffset = -window.innerWidth * 0.95;
        const tx = startOffset * (1 - eased);

        let dip = 0;
        if (arrivalT > 0.95 && arrivalT < 1.85) {
          const bt = arrivalT - 0.95;
          dip = 3.2 * Math.sin(Math.min(1, bt / 0.45) * Math.PI) * Math.exp(-bt * 1.4);
        }

        if (vehicle) {
          vehicle.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) rotate(${dip.toFixed(
            2
          )}deg)`;
        }
        if (mask) {
          const revealPct = Math.min(100, Math.round(eased * 104));
          mask.style.clipPath = `inset(0 ${100 - revealPct}% 0 0)`;
        }

        if (p >= 1) {
          st.arrived = true;
          setArrived(true);
        }
      } else {
        const targetSpeed = st.revving ? 680 : 0;
        st.roadSpeed += (targetSpeed - st.roadSpeed) * easeDt(st.revving ? 7 : 4, dt);
        st.roadX = (st.roadX - st.roadSpeed * dt) % 78;
        if (road) {
          road.style.transform = `translate3d(${st.roadX.toFixed(1)}px, 0, 0)`;
        }

        const targetWheelie = st.revving ? -14 : 0;
        const springK = st.revving ? 48 : 64;
        const damp = st.revving ? 9 : 7.5;
        const accel = springK * (targetWheelie - st.wheelieDeg) - damp * st.wheelieVel;
        st.wheelieVel += accel * dt;
        st.wheelieDeg += st.wheelieVel * dt;

        if (vehicle) {
          vehicle.style.transform = `translate3d(0, 0, 0) rotate(${st.wheelieDeg.toFixed(2)}deg)`;
        }
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      obs.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <footer ref={sectionRef} id="contact" data-section className="footer-section on-orange">
      <div className="footer-plate">
        <div className="footer-bolt footer-bolt--left" aria-hidden="true" />
        <div className="footer-bolt footer-bolt--right" aria-hidden="true" />

        <div className="footer-top">
          <div>
            <div ref={headlineMaskRef} className="footer-headline-mask">
              <h2 className="footer-headline">
                RIDE THE THRILL.
                <br />
                OWN THE <span className="footer-chrome-word">ROAD.</span>
              </h2>
            </div>

            <p className="footer-sub">Come down to the showroom on MG Road and take one out.</p>

            <Button
              label="Book a test ride"
              variant="light"
              halo
              arrowDirection="up-right"
              onMouseEnter={() => arrived && setRevving(true)}
              onMouseLeave={() => setRevving(false)}
              onFocus={() => arrived && setRevving(true)}
              onBlur={() => setRevving(false)}
              onClick={() => appStore.openCart()}
            />
          </div>

          <div className="footer-vehicle-stage">
            <img
              ref={vehicleRef}
              src="/bikes/rc-390.webp?v=3"
              alt="KTM RC 390"
              className="footer-vehicle-svg"
            />
          </div>
        </div>

        <div className="footer-road" aria-hidden="true">
          <div ref={roadTrackRef} className="footer-road-dashes">
            {Array.from({ length: 34 }).map((_, i) => (
              <div key={i} className="footer-road-dash" />
            ))}
          </div>
        </div>

        <div className="footer-meta-grid">
          <div>
            <div className="footer-col-title">Explore</div>
            <div className="footer-nav-grid">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  className="footer-link"
                  onClick={() => appStore.scrollTo(`#${link.id}`, 1.35)}
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="footer-col-title">Showroom</div>
            <div>KTM Bikeville Showroom</div>
            <div>MG Road, Bengaluru</div>
            <div>KA 560001</div>
          </div>

          <div>
            <div className="footer-col-title">Opening hours</div>
            <div>Mon - Fri 9am - 8pm</div>
            <div>Sat - Sun 10am - 6pm</div>
          </div>

          <div>
            <div className="footer-col-title">Say hello</div>
            <a href="mailto:hello@ktmbikeville.com" style={{ fontWeight: 700, textDecoration: "underline" }}>
              hello@ktmbikeville.com
            </a>
            <div className="footer-socials">
              <a className="footer-social-btn" href="#home" aria-label="Instagram">
                IG
              </a>
              <a className="footer-social-btn" href="#home" aria-label="Facebook">
                FB
              </a>
              <a className="footer-social-btn" href="#home" aria-label="Twitter">
                X
              </a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div>© 2026 KTM Bikeville Showroom Prototype. All rights reserved.</div>
          <button
            type="button"
            className="footer-link"
            onClick={() => appStore.scrollTo(0, 1.6)}
          >
            Back to top ↑
          </button>
        </div>
      </div>
    </footer>
  );
}
