"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AdaptiveDPR, isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import { Headline } from "../ui/Headline";
import { HeatingParagraph } from "../ui/RollingText";
import "./EngineeringTeardown.css";

const CAPTIONS = [
  {
    id: 0,
    title: "BUILT FOR THE DIRT",
    sub: "Every KTM is tested where it matters most, off the tarmac.",
  },
  {
    id: 1,
    title: "ENGINEERED TO PUSH LIMITS",
    sub: "Precision suspension and race-bred power, ready for any terrain.",
  },
  {
    id: 2,
    title: "READY WHEN YOU ARE",
    sub: "From the showroom to the trail, in one ride.",
  },
];

interface AssemblyPart {
  name: string;
  mesh: THREE.Object3D;
  restPos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

export function EngineeringTeardown() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [captionIdx, setCaptionIdx] = useState(0);
  const [explodePct, setExplodePct] = useState(0);
  const [callouts, setCallouts] = useState<
    Array<{ name: string; x: number; y: number; visible: boolean }>
  >([]);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    const touch = isTouchDevice();
    const reduced = prefersReducedMotion();
    const adaptive = new AdaptiveDPR(touch);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !touch,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(adaptive.getRatio());
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0.2, 1.3, 6.2);
    camera.lookAt(0, 0.1, 0);

    const root = new THREE.Group();
    scene.add(root);

    const darkMetal = new THREE.MeshStandardMaterial({
      color: "#1a1b20",
      metalness: 0.82,
      roughness: 0.3,
    });
    const orangePaint = new THREE.MeshStandardMaterial({
      color: "#ff6600",
      metalness: 0.45,
      roughness: 0.22,
    });
    const chrome = new THREE.MeshStandardMaterial({
      color: "#e2e5eb",
      metalness: 0.94,
      roughness: 0.14,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: "#121316",
      metalness: 0.12,
      roughness: 0.85,
    });

    const parts: AssemblyPart[] = [];
    const registerPart = (
      name: string,
      mesh: THREE.Object3D,
      rest: [number, number, number],
      explode: [number, number, number]
    ) => {
      mesh.position.set(...rest);
      root.add(mesh);
      parts.push({
        name,
        mesh,
        restPos: new THREE.Vector3(...rest),
        explodeOffset: new THREE.Vector3(...explode),
      });
    };

    // 1. LC8 Engine
    const engineGroup = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.46), darkMetal);
    const cyl1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16), chrome);
    cyl1.position.set(0.12, 0.28, 0);
    cyl1.rotation.z = -0.35;
    const cyl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16), chrome);
    cyl2.position.set(-0.14, 0.28, 0);
    cyl2.rotation.z = 0.35;
    engineGroup.add(block, cyl1, cyl2);
    registerPart("LC8 ENGINE", engineGroup, [-0.05, -0.25, 0], [0, -0.85, 0.55]);

    // 2. Trellis Frame
    const frameGroup = new THREE.Group();
    [
      [0, 0.16, 0.15, 1.0, 0.15],
      [0, 0.16, -0.15, 1.0, 0.15],
      [0.2, 0, 0.15, 0.72, -0.65],
      [0.2, 0, -0.15, 0.72, -0.65],
      [-0.45, 0.2, 0.13, 0.82, 0.4],
      [-0.45, 0.2, -0.13, 0.82, 0.4],
    ].forEach(([x, y, z, len, rot]) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 10), orangePaint);
      tube.position.set(x, y, z);
      tube.rotation.z = rot + Math.PI / 2;
      frameGroup.add(tube);
    });
    registerPart("TRELLIS FRAME", frameGroup, [0, 0.22, 0], [-0.4, 0.85, -0.45]);

    // 3. Sculpted Fuel Tank
    const tankGroup = new THREE.Group();
    const tankBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.48), orangePaint);
    tankBody.rotation.z = -0.18;
    const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16), chrome);
    tankCap.position.set(0.05, 0.19, 0);
    tankGroup.add(tankBody, tankCap);
    registerPart("FUEL TANK", tankGroup, [0.2, 0.54, 0], [0.25, 1.45, 0]);

    // 4. WP Front Forks & Cowl
    const forksGroup = new THREE.Group();
    [-0.12, 0.12].forEach((fz) => {
      const fTube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 1.15, 12), chrome);
      fTube.rotation.z = 0.38;
      fTube.position.z = fz;
      forksGroup.add(fTube);
    });
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.3), orangePaint);
    cowl.position.set(0.22, 0.32, 0);
    cowl.rotation.z = -0.25;
    forksGroup.add(cowl);
    registerPart("WP FORKS", forksGroup, [0.85, 0.18, 0], [1.65, 0.75, 0.2]);

    // 5. Rear & Front Wheels
    const makeWheel = () => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.1, 16, 36), tireMat);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 10, 32), orangePaint);
      const disc = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.24, 24), chrome);
      disc.position.z = 0.08;
      wg.add(tire, rim, disc);
      return wg;
    };
    registerPart("WHEELS", makeWheel(), [1.15, -0.45, 0], [2.15, -0.65, 0.45]);

    // 6. Swingarm + Rear Wheel
    const rearGroup = new THREE.Group();
    const rWheel = makeWheel();
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.28), chrome);
    arm.position.set(0.4, 0.08, 0);
    arm.rotation.z = 0.14;
    rearGroup.add(rWheel, arm);
    registerPart("SWINGARM", rearGroup, [-1.15, -0.45, 0], [-2.1, -0.55, -0.3]);

    // 7. Exhaust System
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.82, 16), chrome);
    exhaust.rotation.z = -1.12;
    registerPart("EXHAUST", exhaust, [-0.82, 0.02, 0.24], [-1.35, -0.15, 1.05]);

    scene.add(new THREE.AmbientLight("#8890a0", 0.95));
    const key = new THREE.DirectionalLight("#ffffff", 1.85);
    key.position.set(4, 7, 5);
    scene.add(key);
    const orangeRim = new THREE.PointLight("#ff6600", 16, 20);
    orangeRim.position.set(-4, 2, -3);
    scene.add(orangeRim);

    renderer.render(scene, camera);

    let scrollP = reduced ? 0.5 : 0;
    let smoothP = scrollP;

    gsap.registerPlugin(ScrollTrigger);
    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        scrollP = self.progress;
        if (scrollP < 0.34) setCaptionIdx(0);
        else if (scrollP < 0.67) setCaptionIdx(1);
        else setCaptionIdx(2);
      },
    });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    };
    window.addEventListener("resize", onResize, { passive: true });

    const tempVec = new THREE.Vector3();
    let rafId = 0;
    let lastNow = performance.now();
    let tick = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (section.classList.contains("asleep")) {
        lastNow = now;
        return;
      }

      const dtMs = now - lastNow;
      lastNow = now;
      adaptive.tick(dtMs, (r) => renderer.setPixelRatio(r));

      smoothP += (scrollP - smoothP) * 0.14;
      const explodeAmount = Math.sin(smoothP * Math.PI);

      root.rotation.y = -0.35 + smoothP * Math.PI * 0.85;
      root.rotation.x = 0.12 * Math.sin(smoothP * Math.PI);

      const isNarrow = window.innerWidth < 768;
      if (isNarrow) {
        camera.position.x = -1.6 + smoothP * 3.2;
        camera.position.z = 7.4;
      } else {
        camera.position.x = 0.15;
        camera.position.z = 6.2;
      }
      camera.lookAt(0, 0.15, 0);

      parts.forEach((p) => {
        p.mesh.position.copy(p.restPos).addScaledVector(p.explodeOffset, explodeAmount);
      });

      renderer.render(scene, camera);

      tick++;
      if (tick % 2 === 0) {
        setExplodePct(Math.round(explodeAmount * 100));
        const showLabels = explodeAmount > 0.25;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const nextCallouts = parts.map((p) => {
          p.mesh.getWorldPosition(tempVec);
          tempVec.project(camera);
          return {
            name: p.name,
            x: (tempVec.x * 0.5 + 0.5) * w,
            y: (-tempVec.y * 0.5 + 0.5) * h - 24,
            visible: showLabels && tempVec.z < 1,
          };
        });
        setCallouts(nextCallouts);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      st.kill();
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, []);

  return (
    <section ref={sectionRef} id="architecture" data-section className="eng-section">
      <div className="eng-pin">
        <canvas ref={canvasRef} className="eng-canvas" />

        <div className="eng-hud" aria-hidden="true">
          {callouts.map((c) => (
            <div
              key={c.name}
              className="eng-callout"
              style={{
                left: `${c.x}px`,
                top: `${c.y}px`,
                opacity: c.visible ? 1 : 0,
              }}
            >
              {c.name}
            </div>
          ))}
        </div>

        <div className="eng-captions">
          {CAPTIONS.map((cap) => {
            const active = captionIdx === cap.id;
            return (
              <div key={cap.id} className={`eng-caption-block ${active ? "is-active" : ""}`}>
                <Headline text={cap.title} active={active} className="eng-title" />
                <HeatingParagraph text={cap.sub} active={active} className="eng-sub" />
              </div>
            );
          })}
        </div>

        <div className="eng-progress-pill" aria-hidden="true">
          <span>Teardown</span>
          <span style={{ color: "var(--orange)" }}>{explodePct}%</span>
        </div>
      </div>
    </section>
  );
}
