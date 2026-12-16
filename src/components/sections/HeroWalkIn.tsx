"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SYSTEMS } from "@/data/systems";
import { AdaptiveDPR, isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import { buildSystemMachine } from "@/lib/threeMachines";
import { Headline } from "../ui/Headline";
import { HeatingParagraph } from "../ui/RollingText";
import { Odometer } from "../ui/Odometer";
import "./HeroWalkIn.css";

const BEATS = [
  {
    id: 0,
    align: "center" as const,
    kicker: "KTM Bikeville",
    title: "READY TO RACE",
    sub: "Scroll to begin the ride.",
    isHero: true,
  },
  {
    id: 1,
    align: "left" as const,
    kicker: "Engineered in Austria",
    title: "OBSESSIVE ENGINEERING",
    sub: "Every KTM begins with obsessive engineering: race-proven parts, built to outlast the road.",
    isHero: false,
  },
  {
    id: 2,
    align: "right" as const,
    kicker: "Built for Every Terrain",
    title: "DESIGNED FOR HOW YOU RIDE",
    sub: "From city streets to backcountry trails, there's a KTM designed for how you ride.",
    isHero: false,
  },
  {
    id: 3,
    align: "left" as const,
    kicker: "Join the Orange Army",
    title: "JOIN THE ORANGE ARMY",
    sub: "Millions of riders worldwide trust KTM to deliver on the promise: Ready to Race.",
    isHero: false,
  },
];

export function HeroWalkIn() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [activeBeat, setActiveBeat] = useState(0);
  const [showCue, setShowCue] = useState(true);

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
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(adaptive.getRatio());
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#07080b");
    scene.fog = new THREE.FogExp2("#07080b", 0.018);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 90);
    camera.position.set(0, 1.85, 25);

    const floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCamZ: { value: 25 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uCamZ;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec3 col = vec3(0.032, 0.035, 0.044);
          float n = noise(vWorldPos.xz * 0.55);
          float puddle = smoothstep(0.35, 0.85, n);

          float centerGlow = exp(-abs(vWorldPos.x) * 0.28) * exp(-max(0.0, vWorldPos.z + 10.0) * 0.055);
          float laneL = exp(-abs(vWorldPos.x + 3.4) * 3.8);
          float laneR = exp(-abs(vWorldPos.x - 3.4) * 3.8);
          float railOrange = (laneL + laneR) * (0.45 + 0.55 * puddle);

          col += vec3(1.0, 0.4, 0.0) * (centerGlow * 0.65 + railOrange * 0.35);

          float skyRef = smoothstep(-2.0, 26.0, vWorldPos.z) * puddle * 0.16;
          col += vec3(0.14, 0.28, 0.58) * skyRef;

          float dash = step(0.45, fract(vWorldPos.z * 0.22));
          float centerLine = exp(-abs(vWorldPos.x) * 28.0) * dash * 0.12;
          col += vec3(0.9, 0.88, 0.84) * centerLine;

          float distFade = exp(-length(vWorldPos.xz - vec2(0.0, uCamZ)) * 0.022);
          gl_FragColor = vec4(col * (0.45 + 0.55 * distFade), 1.0);
        }
      `,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 80), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 2);
    scene.add(floor);

    const darkArchMat = new THREE.MeshStandardMaterial({
      color: "#15161a",
      metalness: 0.75,
      roughness: 0.3,
    });
    const orangeGlowMat = new THREE.MeshBasicMaterial({ color: "#ff6600" });
    const coolGlowMat = new THREE.MeshBasicMaterial({ color: "#689eff" });

    for (let i = 0; i < 6; i++) {
      const z = 18 - i * 5.2;
      const frame = new THREE.Group();
      frame.position.z = z;

      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.55), darkArchMat);
      leftPillar.position.set(-4.2, 3.1, 0);
      frame.add(leftPillar);

      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.55), darkArchMat);
      rightPillar.position.set(4.2, 3.1, 0);
      frame.add(rightPillar);

      const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.5, 0.6), darkArchMat);
      headerBeam.position.set(0, 6.2, 0);
      frame.add(headerBeam);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(8.1, 0.08, 0.08),
        i >= 3 ? orangeGlowMat : coolGlowMat
      );
      strip.position.set(0, 5.9, 0.25);
      frame.add(strip);

      const sideStripL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.4, 0.06), orangeGlowMat);
      sideStripL.position.set(-3.94, 2.8, 0.24);
      frame.add(sideStripL);

      const sideStripR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.4, 0.06), orangeGlowMat);
      sideStripR.position.set(3.94, 2.8, 0.24);
      frame.add(sideStripR);

      scene.add(frame);
    }

    // Back showroom wall with KTM orange sign
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 14),
      new THREE.MeshStandardMaterial({ color: "#141519", roughness: 0.7, metalness: 0.2 })
    );
    backWall.position.set(0, 5, -14.5);
    scene.add(backWall);

    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 192;
    const sctx = signCanvas.getContext("2d")!;
    sctx.fillStyle = "#ff6600";
    sctx.fillRect(0, 0, 512, 192);
    sctx.fillStyle = "#0b0b0c";
    sctx.font = '900 italic 118px "Saira", sans-serif';
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillText("KTM", 256, 100);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;

    const signPlate = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 2.4, 0.35),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signPlate.position.set(0, 4.1, -14.1);
    scene.add(signPlate);

    // Park 5 3D KTM bikes on glowing pedestals inside the showroom
    const pedPositions: [number, number, number][] = [
      [-3.1, -6.5, -0.55],
      [3.1, -6.5, 2.55],
      [-2.4, -10.2, -0.4],
      [2.4, -10.2, 2.4],
      [0, -11.5, -0.2],
    ];
    pedPositions.forEach(([px, pz, yaw], idx) => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.18, 28), darkArchMat);
      ped.position.set(px, 0.09, pz);
      scene.add(ped);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.024, 8, 36), orangeGlowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, 0.19, pz);
      scene.add(ring);

      const bike = buildSystemMachine(SYSTEMS[idx % SYSTEMS.length]);
      bike.group.position.set(px, 0.18, pz);
      bike.group.rotation.y = yaw;
      bike.group.scale.setScalar(0.92);
      scene.add(bike.group);
    });

    const dustCount = touch ? 110 : 220;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 14;
      dustPos[i * 3 + 1] = 0.4 + Math.random() * 5.2;
      dustPos[i * 3 + 2] = -13 + Math.random() * 40;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: "#ff9d5c",
      size: 0.055,
      transparent: true,
      opacity: 0.55,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    scene.add(new THREE.AmbientLight("#8fa8d6", 0.65));
    const keyLight = new THREE.PointLight("#ff6600", 28, 32);
    keyLight.position.set(0, 4.8, -10);
    scene.add(keyLight);
    const hallLight = new THREE.DirectionalLight("#ffffff", 1.25);
    hallLight.position.set(3, 8, 12);
    scene.add(hallLight);

    camera.lookAt(0, 1.75, 11);
    renderer.render(scene, camera);

    let scrollProgress = reduced ? 0.85 : 0;
    let smoothProgress = scrollProgress;
    let pointerX = 0;
    let pointerY = 0;

    gsap.registerPlugin(ScrollTrigger);
    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        scrollProgress = self.progress;
        const p = self.progress;
        setShowCue(p < 0.14);
        if (p < 0.17) setActiveBeat(0);
        else if (p < 0.45) setActiveBeat(1);
        else if (p < 0.73) setActiveBeat(2);
        else setActiveBeat(3);
      },
    });

    const onPointer = (e: PointerEvent) => {
      if (touch) return;
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    };
    window.addEventListener("resize", onResize, { passive: true });

    let rafId = 0;
    let lastNow = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (section.classList.contains("asleep")) {
        lastNow = now;
        return;
      }

      const dtMs = now - lastNow;
      const dt = Math.min(dtMs / 1000, 0.05);
      lastNow = now;

      adaptive.tick(dtMs, (r) => renderer.setPixelRatio(r));

      smoothProgress += (scrollProgress - smoothProgress) * (touch ? 0.16 : 0.35);

      const camZ = 25 - smoothProgress * 28.5;
      const bobY = touch || reduced ? 0 : Math.sin(smoothProgress * Math.PI * 10) * 0.03;
      camera.position.z = camZ;
      camera.position.x += (pointerX * 0.45 - camera.position.x) * 0.06;
      camera.position.y += (1.85 + bobY - pointerY * 0.18 - camera.position.y) * 0.06;
      camera.lookAt(pointerX * 0.3, 1.75 - pointerY * 0.15, camZ - 14);

      floorMat.uniforms.uTime.value = now * 0.001;
      floorMat.uniforms.uCamZ.value = camZ;
      dust.rotation.y += dt * 0.02;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      st.kill();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, []);

  return (
    <section ref={sectionRef} id="home" data-section className="hero-section">
      <div className="hero-pin">
        <canvas ref={canvasRef} className="hero-canvas" />
        <div className="hero-vignette" aria-hidden="true" />

        {BEATS.map((beat) => {
          const isActive = activeBeat === beat.id;
          return (
            <div
              key={beat.id}
              className={`hero-beat hero-beat--${beat.align} ${isActive ? "is-active" : ""}`}
              aria-hidden={!isActive}
            >
              <div className="hero-kicker">{beat.kicker}</div>
              <Headline
                as={beat.isHero ? "h1" : "h2"}
                text={beat.title}
                active={isActive}
                sweep={beat.isHero}
                className={`hero-title ${beat.isHero ? "" : "hero-title--sub"}`}
              />
              <HeatingParagraph text={beat.sub} active={isActive} className="hero-sub" />
            </div>
          );
        })}

        <div className="hero-bottom">
          <div className="hero-scroll-cue" style={{ opacity: showCue ? 1 : 0 }} aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M6 9L12 15L18 9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div className="hero-metrics">
            <div className="hero-metric">
              <svg className="hero-metric-icon" width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15 8L22 9L17 14L18 21L12 18L6 21L7 14L2 9L9 8L12 2Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              <div>
                <div className="hero-metric-val">
                  <Odometer value="25+" />
                </div>
                <div className="hero-metric-label">Years racing</div>
              </div>
            </div>

            <div className="hero-metric">
              <svg className="hero-metric-icon" width="22" height="22" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 12L16 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div>
                <div className="hero-metric-val">
                  <Odometer value="500+" />
                </div>
                <div className="hero-metric-label">Bikes delivered</div>
              </div>
            </div>

            <div className="hero-metric">
              <svg className="hero-metric-icon" width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M12 21C16 17 19 13.5 19 9.5A7 7 0 1 0 5 9.5C5 13.5 8 17 12 21Z" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="12" cy="9.5" r="2.2" fill="currentColor" />
              </svg>
              <div>
                <div className="hero-metric-val">
                  <Odometer value="50+" />
                </div>
                <div className="hero-metric-label">Cities served</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
