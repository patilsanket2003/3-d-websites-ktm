"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SYSTEMS } from "@/data/systems";
import { appStore } from "@/lib/store";
import { AdaptiveDPR, isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import { buildSystemMachine, BuiltMachine } from "@/lib/threeMachines";
import { Odometer } from "../ui/Odometer";
import "./GalleryCorridor.css";

interface CorridorSample {
  s: number;
  x: number;
  z: number;
  heading: number;
}

const ROOMS = [
  { id: "dirt", label: "Dirt", startS: -2, targetS: 2 },
  { id: "track", label: "Track", startS: 17, targetS: 21 },
  { id: "street", label: "Street", startS: 37, targetS: 41 },
  { id: "trust", label: "Trust", startS: 57, targetS: 68 },
];

const PLAQUES = [
  { s: 5, side: -1, title: "Superman", caption: "Hands off, feet off, nothing but sky" },
  { s: 13, side: -1, title: "Pine run", caption: "Loose dirt and no line to follow" },
  { s: 23, side: -1, title: "Flat out", caption: "Through the smoke, still on the gas" },
  { s: 33, side: 1, title: "Full tuck", caption: "The view most riders get" },
  { s: 44, side: -1, title: "Wheelie", caption: "Power the moment you ask for it" },
  { s: 53, side: 1, title: "Stoppie", caption: "All the weight on one wheel" },
];

const PLINTH_PLACEMENTS = [
  { sysIdx: 2, s: 11, side: 2.35 },
  { sysIdx: 3, s: 20, side: -2.35 },
  { sysIdx: 0, s: 31, side: 2.35 },
  { sysIdx: 1, s: 43, side: -2.35 },
  { sysIdx: 4, s: 55, side: 2.35 },
];

function createWallMuralTexture(includeTrustPromises = true): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#f4f1eb";
  ctx.fillRect(0, 0, 2048, 512);

  // Room 1 (Dirt): layers of orange mountains with contour lines
  ctx.fillStyle = "rgba(255, 102, 0, 0.22)";
  ctx.beginPath();
  ctx.moveTo(0, 512);
  for (let x = 0; x <= 560; x += 20) {
    ctx.lineTo(x, 310 + Math.sin(x * 0.02) * 55 + Math.cos(x * 0.05) * 20);
  }
  ctx.lineTo(560, 512);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 102, 0, 0.38)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    for (let x = 0; x <= 560; x += 18) {
      const y = 210 + i * 42 + Math.sin(x * 0.018 + i) * 32;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Room 2 (Track): sweeping racing stripes in orange and ink
  ctx.fillStyle = "#ff6600";
  ctx.beginPath();
  ctx.moveTo(540, 240);
  ctx.lineTo(1060, 180);
  ctx.lineTo(1060, 260);
  ctx.lineTo(540, 320);
  ctx.fill();

  ctx.fillStyle = "#151517";
  ctx.beginPath();
  ctx.moveTo(540, 336);
  ctx.lineTo(1060, 276);
  ctx.lineTo(1060, 308);
  ctx.lineTo(540, 368);
  ctx.fill();

  // Room 3 (Street): city skyline at sunset
  ctx.fillStyle = "rgba(255, 102, 0, 0.85)";
  ctx.beginPath();
  ctx.arc(1340, 230, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#22242a";
  for (let x = 1040; x < 1540; x += 38) {
    const h = 90 + ((x * 37) % 155);
    ctx.fillRect(x, 512 - h, 32, h);
  }

  // Room 4 (Trust): solid KTM orange with dealership promises on left wall only
  ctx.fillStyle = "#ff6600";
  ctx.fillRect(1560, 0, 488, 512);

  if (includeTrustPromises) {
    ctx.fillStyle = "#0b0b0c";
    ctx.font = '900 28px "Saira", sans-serif';
    ctx.fillText("ONLY GENUINE KTM PARTS", 1595, 190);
    ctx.fillText("CERTIFIED TECHNICIANS", 1595, 250);
    ctx.fillText("DELIVERY ACROSS INDIA", 1595, 310);
    ctx.fillText("EASY EMI OPTIONS", 1595, 370);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTextBannerTexture(
  title: string,
  subtitle: string,
  bg = "#111216",
  fg = "#f7f5f2",
  accent = "#ff6600"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 640);

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(512, 40);
  ctx.lineTo(512, 240);
  ctx.lineTo(0, 320);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath();
  ctx.arc(330, 340, 140, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = fg;
  ctx.font = '900 56px "Saira", sans-serif';
  ctx.fillText(title.toUpperCase(), 38, 490);

  ctx.fillStyle = "rgba(247,245,242,0.75)";
  ctx.font = '500 22px "Saira", sans-serif';
  ctx.fillText(subtitle, 38, 542);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSignTexture(line1: string, line2: string, bg: string, fg: string, accent: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 384);

  ctx.font = '900 108px "Saira", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = accent;
  ctx.fillText(line1, 520, 134);
  ctx.fillText(line2, 520, 260);

  ctx.fillStyle = fg;
  ctx.fillText(line1, 512, 126);
  ctx.fillText(line2, 512, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function GalleryCorridor() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [activeRoom, setActiveRoom] = useState("dirt");
  const [atEndWall, setAtEndWall] = useState(false);
  const [plinthScreen, setPlinthScreen] = useState<
    Array<{ id: string; name: string; x: number; y: number; visible: boolean }>
  >([]);

  const jumpToRoomRef = useRef<(targetS: number) => void>(() => {});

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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f4f1eb");
    scene.fog = new THREE.Fog("#f4f1eb", 22, 62);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 70);

    const S_START = -8;
    const S_END = 72;
    const STEP = 0.1;
    const samples: CorridorSample[] = [];
    let cx = 0;
    let cz = 0;
    let heldHeading = 0;

    for (let s = S_START; s <= S_END + 0.001; s += STEP) {
      const h = s <= 60 ? 0.85 * Math.sin((2 * Math.PI * s) / 48) : heldHeading;
      if (s <= 60) heldHeading = h;
      samples.push({ s, x: cx, z: cz, heading: h });
      cx += Math.sin(h) * STEP;
      cz -= Math.cos(h) * STEP;
    }

    const atCurve = (s: number, side: number) => {
      const idx = Math.max(0, Math.min(samples.length - 1, Math.round((s - S_START) / STEP)));
      const p = samples[idx];
      const rx = Math.cos(p.heading);
      const rz = Math.sin(p.heading);
      return {
        x: p.x + rx * side,
        z: p.z + rz * side,
        heading: p.heading,
      };
    };

    const rawLookOffsets = samples.map((p) => {
      let weightSum = 0;
      let sideBias = 0;
      for (const pl of PLAQUES) {
        const dist = pl.s - p.s;
        if (dist > 0 && dist < 8) {
          const w = Math.exp(-Math.pow((dist - 3) / 2.2, 2));
          sideBias += pl.side * w;
          weightSum += w;
        }
      }
      const normBias = weightSum > 0.01 ? sideBias / weightSum : 0;
      const endFade = p.s > 58 ? Math.max(0, 1 - (p.s - 58) / 8) : 1;
      return {
        sideShift: -normBias * 0.45 * endFade,
        yawOffset: normBias * 0.14 * endFade,
      };
    });

    const smoothCamera = rawLookOffsets.map((_, i) => {
      let sShift = 0;
      let yOff = 0;
      let wTotal = 0;
      for (let j = Math.max(0, i - 18); j <= Math.min(rawLookOffsets.length - 1, i + 18); j++) {
        const w = Math.exp(-Math.pow((j - i) / 9, 2));
        sShift += rawLookOffsets[j].sideShift * w;
        yOff += rawLookOffsets[j].yawOffset * w;
        wTotal += w;
      }
      return {
        sideShift: sShift / wTotal,
        yawOffset: yOff / wTotal,
      };
    });

    const leftWallMat = new THREE.MeshBasicMaterial({
      map: createWallMuralTexture(true),
      side: THREE.DoubleSide,
    });
    const rightWallMat = new THREE.MeshBasicMaterial({
      map: createWallMuralTexture(false),
      side: THREE.DoubleSide,
    });

    const buildRibbon = (sideOffset: number, yBot: number, yTop: number, mat: THREE.Material) => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const stride = 4;
      let count = 0;

      for (let i = 0; i < samples.length; i += stride) {
        const pt = atCurve(samples[i].s, sideOffset);
        const u = (samples[i].s - S_START) / (S_END - S_START);
        positions.push(pt.x, yBot, pt.z, pt.x, yTop, pt.z);
        uvs.push(u, 0, u, 1);
        if (count > 0) {
          const a = (count - 1) * 2;
          const b = a + 1;
          const c = count * 2;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
        count++;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      scene.add(new THREE.Mesh(geo, mat));
    };

    buildRibbon(-4.0, 0, 3.75, leftWallMat);
    buildRibbon(4.0, 0, 3.75, rightWallMat);

    const floorPositions: number[] = [];
    const floorIndices: number[] = [];
    const roadPositions: number[] = [];
    const roadUvs: number[] = [];
    const roadIndices: number[] = [];
    const ceilPositions: number[] = [];
    const ceilIndices: number[] = [];

    let rc = 0;
    for (let i = 0; i < samples.length; i += 4) {
      const L = atCurve(samples[i].s, -4.05);
      const R = atCurve(samples[i].s, 4.05);
      floorPositions.push(L.x, 0, L.z, R.x, 0, R.z);

      const RL = atCurve(samples[i].s, -1.55);
      const RR = atCurve(samples[i].s, 1.55);
      const u = (samples[i].s - S_START) / 4;
      roadPositions.push(RL.x, 0.01, RL.z, RR.x, 0.01, RR.z);
      roadUvs.push(0, u, 1, u);

      const CL = atCurve(samples[i].s, -4.05);
      const CR = atCurve(samples[i].s, 4.05);
      ceilPositions.push(CL.x, 3.75, CL.z, CR.x, 3.75, CR.z);

      if (rc > 0) {
        const a = (rc - 1) * 2;
        const b = a + 1;
        const c = rc * 2;
        const d = c + 1;
        floorIndices.push(a, c, b, b, c, d);
        roadIndices.push(a, c, b, b, c, d);
        ceilIndices.push(a, b, c, b, d, c);
      }
      rc++;
    }

    const floorGeo = new THREE.BufferGeometry();
    floorGeo.setAttribute("position", new THREE.Float32BufferAttribute(floorPositions, 3));
    floorGeo.setIndex(floorIndices);
    scene.add(
      new THREE.Mesh(
        floorGeo,
        new THREE.MeshBasicMaterial({ color: "#e5e0d8", side: THREE.DoubleSide })
      )
    );

    const roadCanvas = document.createElement("canvas");
    roadCanvas.width = 256;
    roadCanvas.height = 256;
    const rctx = roadCanvas.getContext("2d")!;
    rctx.fillStyle = "#1d1e22";
    rctx.fillRect(0, 0, 256, 256);
    rctx.fillStyle = "#f7f5f2";
    rctx.fillRect(8, 0, 6, 256);
    rctx.fillRect(242, 0, 6, 256);
    rctx.fillRect(124, 24, 8, 108);
    const roadTex = new THREE.CanvasTexture(roadCanvas);
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.colorSpace = THREE.SRGBColorSpace;

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute("uv", new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    scene.add(
      new THREE.Mesh(roadGeo, new THREE.MeshBasicMaterial({ map: roadTex, side: THREE.DoubleSide }))
    );

    const ceilGeo = new THREE.BufferGeometry();
    ceilGeo.setAttribute("position", new THREE.Float32BufferAttribute(ceilPositions, 3));
    ceilGeo.setIndex(ceilIndices);
    scene.add(
      new THREE.Mesh(
        ceilGeo,
        new THREE.MeshBasicMaterial({ color: "#faf8f4", side: THREE.DoubleSide })
      )
    );

    const bendSignTex = createSignTexture(
      "RIDDEN BY",
      "PASSION",
      "#f4f1eb",
      "#111216",
      "#ff6600"
    );
    const bendPos = atCurve(8, 3.85);
    const bendSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 2.7),
      new THREE.MeshBasicMaterial({ map: bendSignTex })
    );
    bendSign.position.set(bendPos.x, 1.85, bendPos.z);
    bendSign.rotation.y = -bendPos.heading - Math.PI / 2;
    scene.add(bendSign);

    const endPos = atCurve(71.8, 0);
    const endWall = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 4.0),
      new THREE.MeshBasicMaterial({ color: "#ff6600", side: THREE.DoubleSide })
    );
    endWall.position.set(endPos.x, 1.9, endPos.z);
    endWall.rotation.y = -endPos.heading;
    scene.add(endWall);

    const endSignTex = createSignTexture(
      "POWERED BY",
      "TRUST",
      "#ff6600",
      "#f7f5f2",
      "#111216"
    );
    const endSignPos = atCurve(71.65, 0);
    const endSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.2),
      new THREE.MeshBasicMaterial({ map: endSignTex })
    );
    endSign.position.set(endSignPos.x, 2.0, endSignPos.z);
    endSign.rotation.y = -endSignPos.heading;
    scene.add(endSign);

    PLAQUES.forEach((pl) => {
      const p = atCurve(pl.s, pl.side * 3.88);
      const tex = createTextBannerTexture(pl.title, pl.caption);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.15, 0.08),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      frame.position.set(p.x, 1.85, p.z);
      frame.rotation.y = -p.heading + (pl.side > 0 ? -Math.PI / 2 : Math.PI / 2);
      scene.add(frame);
    });

    const plinthMeshes: Array<{
      sysId: string;
      name: string;
      machine: BuiltMachine;
      basePos: THREE.Vector3;
    }> = [];

    const plinthTopMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.25 });
    const plinthRingMat = new THREE.MeshBasicMaterial({ color: "#ff6600" });

    PLINTH_PLACEMENTS.forEach((placement) => {
      const bike = SYSTEMS[placement.sysIdx];
      const pos = atCurve(placement.s, placement.side);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.32, 0.24, 32), plinthTopMat);
      plinth.position.set(pos.x, 0.12, pos.z);
      scene.add(plinth);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.025, 8, 36), plinthRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(pos.x, 0.24, pos.z);
      scene.add(ring);

      const m = buildSystemMachine(bike, bike.defaultFinish);
      m.group.position.set(pos.x, 0.24, pos.z);
      m.group.scale.setScalar(0.95);
      scene.add(m.group);

      plinthMeshes.push({
        sysId: bike.id,
        name: bike.name,
        machine: m,
        basePos: new THREE.Vector3(pos.x, 0.24, pos.z),
      });
    });

    scene.add(new THREE.AmbientLight("#ffffff", 1.1));
    const dirLight = new THREE.DirectionalLight("#fff6eb", 1.25);
    dirLight.position.set(5, 10, 6);
    scene.add(dirLight);

    const initEye = atCurve(0, 0);
    const initAhead = atCurve(5.5, 0);
    camera.position.set(initEye.x, 1.62, initEye.z);
    camera.lookAt(initAhead.x, 1.52, initAhead.z);
    renderer.render(scene, camera);

    let targetS = reduced ? 65 : 0;
    let walkedS = targetS;
    let velocityS = 0;

    gsap.registerPlugin(ScrollTrigger);
    const st = ScrollTrigger.create({
      trigger: section,
      start: "top 65%",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const walkProgress = Math.min(1, self.progress / 0.9);
        targetS = 0 + walkProgress * 66.5;
      },
    });

    jumpToRoomRef.current = (desiredS: number) => {
      const secRect = section.getBoundingClientRect();
      const secTop = secRect.top + window.scrollY;
      const travel = section.offsetHeight - window.innerHeight;
      const frac = Math.max(0, Math.min(0.9, (desiredS / 66.5) * 0.9));
      appStore.scrollTo(secTop + travel * frac, 1.8);
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    };
    window.addEventListener("resize", onResize, { passive: true });

    let pointerX = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (touch) return;
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const tempVec = new THREE.Vector3();
    let rafId = 0;
    let lastNow = performance.now();
    let tickCount = 0;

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

      const stiffness = 7.5;
      const damping = 2 * Math.sqrt(stiffness);
      const accel = stiffness * (targetS - walkedS) - damping * velocityS;
      velocityS = Math.max(-15, Math.min(15, velocityS + accel * dt));
      walkedS = Math.max(-4, Math.min(68, walkedS + velocityS * dt));

      const idx = Math.max(0, Math.min(samples.length - 1, Math.round((walkedS - S_START) / STEP)));
      const camMeta = smoothCamera[idx];
      const eye = atCurve(walkedS, camMeta.sideShift);
      const ahead = atCurve(Math.min(S_END, walkedS + 5.5), 0);

      camera.position.set(eye.x, 1.62, eye.z);
      camera.lookAt(
        ahead.x + Math.cos(eye.heading) * (camMeta.yawOffset * 4 + pointerX * 0.4),
        1.52,
        ahead.z + Math.sin(eye.heading) * (camMeta.yawOffset * 4 + pointerX * 0.4)
      );

      let curRoom = ROOMS[0].id;
      for (const rm of ROOMS) {
        if (walkedS >= rm.startS - 2.5) curRoom = rm.id;
      }
      setActiveRoom(curRoom);
      setAtEndWall(walkedS > 59.5);

      plinthMeshes.forEach((pm) => {
        const dx = camera.position.x - pm.basePos.x;
        const dz = camera.position.z - pm.basePos.z;
        const targetAngle = Math.atan2(dx, dz);
        pm.machine.group.rotation.y += (targetAngle - pm.machine.group.rotation.y) * 0.08;
      });

      renderer.render(scene, camera);

      tickCount++;
      if (tickCount % 2 === 0) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        let closestDist = Infinity;
        let closestId = "";
        const rawBtns = plinthMeshes.map((pm) => {
          const dist = pm.basePos.distanceTo(camera.position);
          tempVec.copy(pm.basePos);
          tempVec.y += 0.05;
          tempVec.project(camera);
          const inView =
            tempVec.z < 1 &&
            tempVec.z > -1 &&
            dist < 13.5 &&
            dist > 2.0 &&
            Math.abs(tempVec.x) < 0.78 &&
            Math.abs(tempVec.y) < 0.85;
          if (inView && dist < closestDist) {
            closestDist = dist;
            closestId = pm.sysId;
          }
          return {
            id: pm.sysId,
            name: pm.name,
            x: (tempVec.x * 0.5 + 0.5) * w,
            y: (-tempVec.y * 0.5 + 0.5) * h + 28,
            visible: inView,
          };
        });
        setPlinthScreen(
          rawBtns.map((b) => ({
            ...b,
            visible: b.visible && b.id === closestId,
          }))
        );
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      st.kill();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      renderer.dispose();
    };
  }, []);

  return (
    <section ref={sectionRef} id="lab" data-section className="gallery-section">
      <div className="gallery-pin">
        <canvas ref={canvasRef} className="gallery-canvas" />

        <div className="gallery-plinth-labels">
          {plinthScreen.map((item) =>
            item.visible ? (
              <button
                key={item.id}
                type="button"
                className="gallery-plinth-btn"
                style={{ left: `${item.x}px`, top: `${item.y}px` }}
                onClick={() => appStore.openSystemFromAnywhere(item.id)}
              >
                <span className="gallery-plinth-name">{item.name}</span>
                <span className="gallery-plinth-cta">Configure</span>
              </button>
            ) : null
          )}
        </div>

        <div className={`gallery-end-card ${atEndWall ? "is-visible" : ""}`}>
          <div className="gallery-end-rating">
            <Odometer value="4.8★" />
            <span style={{ fontSize: 13, color: "var(--white)", fontWeight: 600 }}>
              Customer rating
            </span>
          </div>
          <p className="gallery-end-copy">
            From your first test ride to years of after-sales service, Bikeville stands behind
            every KTM we sell, with a dealership network you can rely on.
          </p>
        </div>

        <div className="gallery-rooms" role="tablist" aria-label="Gallery rooms">
          {ROOMS.map((rm) => (
            <button
              key={rm.id}
              type="button"
              role="tab"
              aria-selected={activeRoom === rm.id}
              className={`gallery-room-plate ${activeRoom === rm.id ? "is-active" : ""}`}
              onClick={() => jumpToRoomRef.current(rm.targetS)}
            >
              <span>{rm.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
