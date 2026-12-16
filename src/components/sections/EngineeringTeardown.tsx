"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AdaptiveDPR, isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import { applyBikePbrMaterials } from "@/lib/threeMachines";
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

function classifyGroup(meshName: string): string {
  const n = meshName.toLowerCase();
  if (n.includes("engine") || n.includes("radiator")) return "LC8 ENGINE";
  if (n.includes("main_frame") || n.includes("subframe")) return "TRELLIS FRAME";
  if (n.includes("fuel_tank") || n.includes("tank_") || n.includes("side_shroud")) return "FUEL TANK";
  if (n.includes("fork") || n.includes("headlight") || n.includes("handlebar") || n.includes("grip") || n.includes("mirror") || n.includes("front_fender"))
    return "WP FORKS";
  if (n.includes("front_tyre") || n.includes("front_rim") || n.includes("front_spoke") || n.includes("front_disc") || n.includes("front_axle"))
    return "WHEELS";
  if (n.includes("exhaust")) return "EXHAUST";
  return "SWINGARM";
}

const EXPLODE_VECTORS: Record<string, [number, number, number]> = {
  "LC8 ENGINE": [0, -0.85, 0.55],
  "TRELLIS FRAME": [-0.35, 0.85, -0.45],
  "FUEL TANK": [0.25, 1.45, 0],
  "WP FORKS": [1.55, 0.72, 0.25],
  WHEELS: [2.15, -0.55, 0.45],
  SWINGARM: [-1.85, -0.45, -0.35],
  EXHAUST: [-1.15, -0.25, 1.1],
};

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
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0.2, 1.3, 6.2);
    camera.lookAt(0, 0.1, 0);

    const root = new THREE.Group();
    scene.add(root);

    const parts: AssemblyPart[] = [];
    const subGroups = new Map<string, THREE.Group>();

    Object.entries(EXPLODE_VECTORS).forEach(([name, vec]) => {
      const grp = new THREE.Group();
      root.add(grp);
      subGroups.set(name, grp);
      parts.push({
        name,
        mesh: grp,
        restPos: new THREE.Vector3(0, 0, 0),
        explodeOffset: new THREE.Vector3(...vec),
      });
    });

    // Load the real 92-part 1390 Super Duke R GLB and explode its actual components
    const loader = new GLTFLoader();
    loader.load("/models/1390-super-duke-r.glb?v=3", (gltf) => {
      const modelRoot = gltf.scene;
      modelRoot.rotation.x = -Math.PI / 2;
      modelRoot.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(modelRoot);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const scale = size.x > 0.01 ? 3.2 / size.x : 1;
      applyBikePbrMaterials(modelRoot, "orange");

      const meshes: THREE.Mesh[] = [];
      modelRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshes.push(obj);
      });

      meshes.forEach((m) => {
        const groupName = classifyGroup(m.name);
        const targetGrp = subGroups.get(groupName);
        if (!targetGrp) return;

        let holder = targetGrp.getObjectByName("calibrated-holder") as THREE.Group | undefined;
        if (!holder) {
          holder = new THREE.Group();
          holder.name = "calibrated-holder";
          holder.rotation.x = -Math.PI / 2;
          holder.scale.setScalar(scale);
          holder.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
          targetGrp.add(holder);
        }
        holder.add(m);
      });

      renderer.render(scene, camera);
    });

    scene.add(new THREE.AmbientLight("#b8c0d0", 1.15));
    const key = new THREE.DirectionalLight("#ffffff", 2.25);
    key.position.set(4, 7, 5);
    scene.add(key);
    const frontFill = new THREE.DirectionalLight("#dbe7ff", 1.1);
    frontFill.position.set(0, 3, 6);
    scene.add(frontFill);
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

    const tempBox = new THREE.Box3();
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

      root.rotation.y = -0.38 + smoothP * Math.PI * 0.95;
      root.rotation.x = 0.12 * Math.sin(smoothP * Math.PI);

      const isNarrow = window.innerWidth < 768;
      if (isNarrow) {
        camera.position.x = -1.5 + smoothP * 3.0;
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
          tempBox.setFromObject(p.mesh);
          if (tempBox.isEmpty()) {
            return { name: p.name, x: 0, y: 0, visible: false };
          }
          tempBox.getCenter(tempVec);
          tempVec.project(camera);
          return {
            name: p.name,
            x: (tempVec.x * 0.5 + 0.5) * w,
            y: (-tempVec.y * 0.5 + 0.5) * h - 18,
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
      pmrem.dispose();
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
