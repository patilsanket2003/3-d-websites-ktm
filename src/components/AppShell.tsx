"use client";

import React, { useEffect } from "react";
import { initScrollSystem } from "@/lib/scroll";
import { Preloader } from "./Preloader";
import { Header } from "./Header";
import { SlatsTransition } from "./ui/SlatsTransition";
import { CartDrawer } from "./CartDrawer";
import { HeroWalkIn } from "./sections/HeroWalkIn";
import { SystemsShowroom } from "./sections/SystemsShowroom";
import { GalleryCorridor } from "./sections/GalleryCorridor";
import { OffersBand } from "./sections/OffersBand";
import { CapabilitiesDoors } from "./sections/CapabilitiesDoors";
import { EngineeringTeardown } from "./sections/EngineeringTeardown";
import { ShowcaseWheel } from "./sections/ShowcaseWheel";
import { CollabSplit } from "./sections/CollabSplit";
import { FooterPlate } from "./sections/FooterPlate";

export function AppShell() {
  useEffect(() => {
    const cleanup = initScrollSystem();
    return cleanup;
  }, []);

  return (
    <>
      <Preloader />
      <Header />
      <SlatsTransition />
      <CartDrawer />

      <main id="main-content">
        <HeroWalkIn />
        <SystemsShowroom />
        <GalleryCorridor />
        <OffersBand />
        <CapabilitiesDoors />
        <EngineeringTeardown />
        <ShowcaseWheel />
        <CollabSplit />
      </main>

      <FooterPlate />
    </>
  );
}

