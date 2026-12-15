"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { NAV_LINKS, SYSTEMS } from "@/data/systems";
import { appStore } from "@/lib/store";
import { Button } from "./ui/Button";
import "./Header.css";

export function Header() {
  const [activeId, setActiveId] = useState<string>("home");
  const [compact, setCompact] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const navRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const activePillRef = useRef<HTMLDivElement>(null);
  const hoverPillRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const sectionTopsRef = useRef<Array<{ id: string; top: number }>>([]);
  const closeTimerRef = useRef<number>(0);
  const lastScrollYRef = useRef(0);
  const menuClickLockUntilRef = useRef(0);

  useEffect(() => {
    setCartCount(appStore.getItems().length);
    return appStore.subscribe(() => {
      setCartCount(appStore.getItems().length);
    });
  }, []);

  const measureLayout = useCallback(() => {
    sectionTopsRef.current = NAV_LINKS.map((link) => {
      const el = document.getElementById(link.id);
      const top = el ? el.getBoundingClientRect().top + window.scrollY : 0;
      return { id: link.id, top };
    });
  }, []);

  const updateActivePill = useCallback((id: string) => {
    const pill = activePillRef.current;
    const btn = linkRefs.current[id];
    const nav = navRef.current;
    if (!pill || !btn || !nav) return;

    pill.style.left = `${btn.offsetLeft}px`;
    pill.style.width = `${btn.offsetWidth}px`;
  }, []);

  useEffect(() => {
    measureLayout();
    const t1 = window.setTimeout(measureLayout, 600);
    const t2 = window.setTimeout(measureLayout, 1500);
    const ro = new ResizeObserver(measureLayout);
    ro.observe(document.body);
    window.addEventListener("resize", measureLayout, { passive: true });
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
      window.removeEventListener("resize", measureLayout);
    };
  }, [measureLayout]);

  useEffect(() => {
    updateActivePill(activeId);
  }, [activeId, updateActivePill]);

  useEffect(() => {
    let raf = 0;

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.max(0, Math.min(1, y / maxScroll));

        if (progressRef.current) {
          progressRef.current.style.transform = `scaleX(${pct})`;
        }

        setCompact(y > 24);

        const goingDown = y > lastScrollYRef.current + 3;
        const goingUp = y < lastScrollYRef.current - 3;
        lastScrollYRef.current = y;

        const now = performance.now();
        if (now > menuClickLockUntilRef.current && !dropdownOpen && !mobileOpen) {
          if (goingDown && y > 320) setHidden(true);
          else if (goingUp || y <= 320) setHidden(false);
        }

        const triggerLine = y + window.innerHeight * 0.45;
        let current: string = NAV_LINKS[0].id;
        if (y + window.innerHeight >= document.documentElement.scrollHeight - 24) {
          current = NAV_LINKS[NAV_LINKS.length - 1].id;
        } else {
          for (const sec of sectionTopsRef.current) {
            if (sec.top <= triggerLine) current = sec.id;
          }
        }
        setActiveId(current);
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [dropdownOpen, mobileOpen]);

  const navigateTo = (id: string) => {
    menuClickLockUntilRef.current = performance.now() + 1700;
    setHidden(false);
    setMobileOpen(false);
    setDropdownOpen(false);
    document.body.classList.remove("scroll-locked");
    appStore.scrollTo(`#${id}`, 1.35);
  };

  const handleLinkHover = (id: string) => {
    const hover = hoverPillRef.current;
    const btn = linkRefs.current[id];
    if (!hover || !btn) return;
    hover.style.left = `${btn.offsetLeft}px`;
    hover.style.width = `${btn.offsetWidth}px`;
    hover.style.opacity = "1";
  };

  const handleNavLeave = () => {
    if (hoverPillRef.current) hoverPillRef.current.style.opacity = "0";
  };

  const openDropdown = () => {
    window.clearTimeout(closeTimerRef.current);
    setDropdownOpen(true);
  };

  const scheduleCloseDropdown = () => {
    window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setDropdownOpen(false), 160);
  };

  const toggleMobile = () => {
    const next = !mobileOpen;
    setMobileOpen(next);
    if (next) document.body.classList.add("scroll-locked");
    else document.body.classList.remove("scroll-locked");
  };

  return (
    <>
      <header className={`site-header ${compact ? "is-compact" : ""} ${hidden ? "is-hidden" : ""}`}>
        <div className="header-pill" onMouseLeave={scheduleCloseDropdown}>
          <a
            href="#home"
            className="header-logo"
            onClick={(e) => {
              e.preventDefault();
              navigateTo("home");
            }}
          >
            <span className="header-logo-mark">KTM</span>
            <span className="header-logo-sub">BIKEVILLE</span>
          </a>

          <nav ref={navRef} className="header-nav" aria-label="Primary navigation" onMouseLeave={handleNavLeave}>
            <div ref={activePillRef} className="nav-active-pill" aria-hidden="true" />
            <div ref={hoverPillRef} className="nav-hover-pill" aria-hidden="true" style={{ opacity: 0 }} />

            {NAV_LINKS.map((link) => {
              const isBikes = link.id === "systems";
              return (
                <button
                  key={link.id}
                  ref={(el) => {
                    linkRefs.current[link.id] = el;
                  }}
                  type="button"
                  className={`header-link ${activeId === link.id ? "is-active" : ""}`}
                  onMouseEnter={() => {
                    handleLinkHover(link.id);
                    if (isBikes) openDropdown();
                    else scheduleCloseDropdown();
                  }}
                  onClick={() => navigateTo(link.id)}
                >
                  {link.label}
                  {isBikes && (
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="header-cart-btn"
              aria-label={`Open garage cart (${cartCount} bikes)`}
              onClick={() => appStore.openCart()}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M6 6H21L19.5 14.5H8L6 6ZM6 6L5 3H2M9.5 19.5A1.25 1.25 0 1 1 7 19.5A1.25 1.25 0 0 1 9.5 19.5ZM19 19.5A1.25 1.25 0 1 1 16.5 19.5A1.25 1.25 0 0 1 19 19.5Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {cartCount > 0 && (
                <span key={cartCount} className="header-cart-badge">
                  {cartCount}
                </span>
              )}
            </button>

            <div className="header-cta-desktop">
              <Button label="Test ride" variant="orange" onClick={() => navigateTo("contact")} />
            </div>

            <button
              type="button"
              className="header-menu-toggle"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={toggleMobile}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                {mobileOpen ? (
                  <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                ) : (
                  <path d="M4 7H20M4 12H20M4 17H20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                )}
              </svg>
            </button>
          </div>

          <div className="header-progress" aria-hidden="true">
            <div ref={progressRef} className="header-progress-fill" />
          </div>
        </div>

        {/* Bikes quick-jump dropdown */}
        <div
          className={`systems-dropdown ${dropdownOpen ? "is-open" : ""}`}
          onMouseEnter={openDropdown}
          onMouseLeave={scheduleCloseDropdown}
        >
          <div className="systems-dropdown-grid">
            {SYSTEMS.map((bike) => (
              <button
                key={bike.id}
                type="button"
                className="systems-drop-card"
                onClick={() => {
                  setDropdownOpen(false);
                  appStore.openSystemFromAnywhere(bike.id);
                }}
              >
                <span className="systems-drop-num">{bike.numeral}</span>
                <div>
                  <div className="systems-drop-name">{bike.name}</div>
                  <div className="systems-drop-price">{bike.priceFormatted}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Mobile Full-Screen Sheet */}
      <div className={`mobile-sheet ${mobileOpen ? "is-open" : ""}`} aria-hidden={!mobileOpen}>
        <nav className="mobile-sheet-links" aria-label="Mobile navigation">
          {NAV_LINKS.map((link, idx) => (
            <button key={link.id} type="button" className="mobile-sheet-link" onClick={() => navigateTo(link.id)}>
              <span className="mobile-sheet-idx">0{idx + 1}</span>
              <span>{link.label}</span>
            </button>
          ))}
        </nav>

        <div>
          <Button label="Book a test ride" variant="orange" halo onClick={() => navigateTo("contact")} />
        </div>
      </div>
    </>
  );
}
