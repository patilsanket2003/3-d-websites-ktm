"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  FINISHES,
  FinishId,
  LIGHTING_LOOKS,
  LightingId,
  SYSTEMS,
  SystemModel,
} from "@/data/systems";
import { appStore } from "@/lib/store";
import { AdaptiveDPR, easeDt, isTouchDevice, prefersReducedMotion } from "@/lib/scroll";
import { buildSystemMachine, BuiltMachine, GLB_MODELS } from "@/lib/threeMachines";
import { Headline } from "../ui/Headline";
import { HeatingParagraph } from "../ui/RollingText";
import { Odometer } from "../ui/Odometer";
import { Button } from "../ui/Button";
import "./SystemsShowroom.css";

interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

function createNumeralTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '900 355px "Saira", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const grad = ctx.createLinearGradient(0, 60, 0, 460);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.55, "#d7d4ce");
  grad.addColorStop(1, "#84878e");
  ctx.fillStyle = grad;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function SystemsShowroom() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [labelsReady, setLabelsReady] = useState(false);
  const [projected, setProjected] = useState<ProjectedLabel[]>(() =>
    SYSTEMS.map((s) => ({ id: s.id, x: 0, y: 0, visible: false }))
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [finishId, setFinishId] = useState<FinishId>("orange");
  const [lightingId, setLightingId] = useState<LightingId>("studio");
  const [inCart, setInCart] = useState(false);

  const selectedModel: SystemModel | null =
    SYSTEMS.find((s) => s.id === selectedId) ?? null;

  useEffect(() => {
    const sync = () => {
      if (selectedId) setInCart(appStore.hasItem(selectedId, finishId));
      else setInCart(false);
    };
    sync();
    return appStore.subscribe(sync);
  }, [selectedId, finishId]);

  const simRef = useRef({
    hoveredId: null as string | null,
    selectedId: null as string | null,
    finishId: "orange" as FinishId,
    lightingId: "studio" as LightingId,
    focus: 0,
    dragYaw: 0,
    dragTargetYaw: 0,
    rideStarted: false,
    rideTime: 0,
    instantConfigJump: false,
  });

  useEffect(() => {
    simRef.current.hoveredId = hoveredId;
  }, [hoveredId]);

  useEffect(() => {
    simRef.current.selectedId = selectedId;
  }, [selectedId]);

  useEffect(() => {
    simRef.current.finishId = finishId;
  }, [finishId]);

  useEffect(() => {
    simRef.current.lightingId = lightingId;
  }, [lightingId]);

  const openConfigurator = useCallback(
    (id: string, overrideFinish?: FinishId, instant = false) => {
      const model = SYSTEMS.find((s) => s.id === id);
      simRef.current.rideStarted = true;
      simRef.current.rideTime = 99;
      setLabelsReady(true);
      setSelectedId(id);
      setLightingId("studio");
      const allowed = model?.availableFinishes ?? ["orange"];
      const validFinish =
        overrideFinish && allowed.includes(overrideFinish)
          ? overrideFinish
          : model?.defaultFinish ?? allowed[0];
      setFinishId(validFinish);
      simRef.current.dragTargetYaw = 0;
      simRef.current.dragYaw = 0;
      if (instant) {
        simRef.current.focus = 1;
        simRef.current.instantConfigJump = true;
      }
      document.body.classList.add("scroll-locked", "configurator-open");
    },
    []
  );

  const closeConfigurator = useCallback(() => {
    setSelectedId(null);
    setLightingId("studio");
    simRef.current.dragTargetYaw = 0;
    document.body.classList.remove("scroll-locked", "configurator-open");
  }, []);

  useEffect(() => {
    appStore.registerOpenSystem((sysId, fin) => {
      openConfigurator(sysId, fin, true);
    });
  }, [openConfigurator]);

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConfigurator();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, closeConfigurator]);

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
    renderer.toneMappingExposure = 1.1;
    renderer.localClippingEnabled = true;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b0b0c");
    scene.fog = new THREE.FogExp2("#0b0b0c", 0.025);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);

    const wallUniforms = {
      uLow: { value: new THREE.Color(LIGHTING_LOOKS.studio.wallLow) },
      uMid: { value: new THREE.Color(LIGHTING_LOOKS.studio.wallMid) },
      uHigh: { value: new THREE.Color(LIGHTING_LOOKS.studio.wallHigh) },
      uSpotColor: { value: new THREE.Color(LIGHTING_LOOKS.studio.spotColor) },
      uSpotPos: { value: new THREE.Vector2(0, 0.78) },
      uSpotSize: { value: 0.72 },
    };

    const wallMat = new THREE.ShaderMaterial({
      uniforms: wallUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLow;
        uniform vec3 uMid;
        uniform vec3 uHigh;
        uniform vec3 uSpotColor;
        uniform vec2 uSpotPos;
        uniform float uSpotSize;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          float h = clamp(vUv.y, 0.0, 1.0);
          vec3 sky = mix(uLow, uMid, smoothstep(0.0, 0.48, h));
          sky = mix(sky, uHigh, smoothstep(0.45, 1.0, h));

          vec2 p = vec2((vUv.x - 0.5) * 2.4, h);
          float d = distance(p, uSpotPos);
          float spot = exp(- (d * d) / max(0.08, uSpotSize * uSpotSize));
          sky += uSpotColor * spot * 0.42;

          float slat = sin(vWorldPos.x * 11.5);
          float rib = 0.84 + 0.16 * slat;
          float seam = smoothstep(-0.96, -0.82, slat);
          vec3 col = sky * rib * mix(0.65, 1.0, seam);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(38, 12), wallMat);
    backWall.position.set(0, 5.2, -5.2);
    scene.add(backWall);

    const floorUniforms = {
      uLow: wallUniforms.uLow,
      uMid: wallUniforms.uMid,
      uHigh: wallUniforms.uHigh,
      uSpotColor: wallUniforms.uSpotColor,
      uSpotPos: wallUniforms.uSpotPos,
      uSpotSize: wallUniforms.uSpotSize,
      uWetness: { value: LIGHTING_LOOKS.studio.wetness },
    };

    const floorMat = new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLow;
        uniform vec3 uMid;
        uniform vec3 uHigh;
        uniform vec3 uSpotColor;
        uniform vec2 uSpotPos;
        uniform float uSpotSize;
        uniform float uWetness;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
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
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
          float fresnel = pow(1.0 - clamp(dot(V, vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 2.4);

          float t = max(0.0, (-5.2 - vWorldPos.z) / max(0.05, -R.z));
          float hitY = clamp((vWorldPos.y + R.y * t) / 5.8, 0.0, 1.0);
          float hitX = clamp((vWorldPos.x + R.x * t) / 14.0, -1.2, 1.2);

          vec3 refl = mix(uLow, uMid, smoothstep(0.0, 0.48, hitY));
          refl = mix(refl, uHigh, smoothstep(0.45, 1.0, hitY));
          float d = distance(vec2(hitX, hitY), uSpotPos);
          refl += uSpotColor * exp(-(d * d) / max(0.08, uSpotSize * uSpotSize)) * 0.45;

          float concrete = noise(vWorldPos.xz * 1.4) * 0.5 + noise(vWorldPos.xz * 4.5) * 0.5;
          float sheen = mix(0.35, 1.0, concrete) * uWetness;

          vec3 base = vec3(0.06, 0.065, 0.075);
          vec3 col = mix(base, refl * 1.35, clamp(0.28 + fresnel * 0.65, 0.0, 0.94) * sheen);

          float edge = exp(-length(vWorldPos.xz) * 0.055);
          gl_FragColor = vec4(col * (0.45 + 0.55 * edge), 1.0);
        }
      `,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 26), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 1);
    scene.add(floor);

    const railMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const rails: THREE.Mesh[] = [];
    [-4.8, -1.6, 1.6, 4.8].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 10), railMat);
      rail.position.set(rx, 5.2, -1.5);
      rail.rotation.y = rx * 0.04;
      scene.add(rail);
      rails.push(rail);
    });

    const dustCount = touch ? 120 : 260;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 18;
      dustPos[i * 3 + 1] = 0.2 + Math.random() * 5.0;
      dustPos[i * 3 + 2] = -4.5 + Math.random() * 9.5;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: "#f7f5f2",
      size: 0.036,
      transparent: true,
      opacity: 0.45,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    const slotPositionsX = [-5.4, -2.7, 0.0, 2.7, 5.4];
    const slotPositionsZ = [0.25, -0.35, 0.1, -0.35, 0.25];
    const slotBorders: THREE.LineLoop[] = [];
    const slotBoxMat = new THREE.LineBasicMaterial({
      color: "#d4d0c8",
      transparent: true,
      opacity: 0.45,
    });

    slotPositionsX.forEach((sx, idx) => {
      const pts = [
        new THREE.Vector3(-1.05, 0.012, -0.58),
        new THREE.Vector3(1.05, 0.012, -0.58),
        new THREE.Vector3(1.05, 0.012, 0.58),
        new THREE.Vector3(-1.05, 0.012, 0.58),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const loop = new THREE.LineLoop(geo, slotBoxMat.clone());
      loop.position.set(sx, 0, slotPositionsZ[idx]);
      scene.add(loop);
      slotBorders.push(loop);
    });

    const bikes: BuiltMachine[] = SYSTEMS.map((bike) => {
      const m = buildSystemMachine(bike, bike.defaultFinish);
      scene.add(m.group);
      return m;
    });

    const floorClipAbove = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const floorClipBelow = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

    const numeralTextures: Record<string, THREE.CanvasTexture> = {};
    SYSTEMS.forEach((bike) => {
      numeralTextures[bike.id] = createNumeralTexture(bike.numeral);
    });

    const numeralMat = new THREE.MeshStandardMaterial({
      map: numeralTextures[SYSTEMS[0].id],
      transparent: true,
      alphaTest: 0.08,
      metalness: 0.35,
      roughness: 0.3,
      emissive: new THREE.Color("#ff6600"),
      emissiveIntensity: 0.15,
      clippingPlanes: [floorClipAbove],
    });
    const numeralMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 4.1), numeralMat);
    numeralMesh.position.set(0, -3.5, -2.1);
    scene.add(numeralMesh);

    const numeralReflMat = new THREE.MeshBasicMaterial({
      map: numeralTextures[SYSTEMS[0].id],
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      clippingPlanes: [floorClipBelow],
    });
    const numeralRefl = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 4.1), numeralReflMat);
    numeralRefl.scale.y = -1;
    numeralRefl.position.set(0, 3.5, -2.1);
    scene.add(numeralRefl);

    const ambLight = new THREE.AmbientLight("#8b92a0", 0.85);
    scene.add(ambLight);
    const keyLight = new THREE.DirectionalLight("#fff8f0", 1.55);
    keyLight.position.set(3, 8, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight("#ff7722", 1.15);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    camera.position.set(0, 2.2, 10.6);
    camera.lookAt(0, 1.0, -0.3);
    renderer.render(scene, camera);

    let dragging = false;
    let lastDragX = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (simRef.current.selectedId) {
        dragging = true;
        lastDragX = e.clientX;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastDragX;
      lastDragX = e.clientX;
      const is3D = Boolean(simRef.current.selectedId && GLB_MODELS[simRef.current.selectedId]);
      if (is3D) {
        // Full 360° unlimited orbit for real .glb motorcycles
        simRef.current.dragTargetYaw += dx * 0.011;
      } else {
        simRef.current.dragTargetYaw = Math.max(
          -0.42,
          Math.min(0.42, simRef.current.dragTargetYaw + dx * 0.007)
        );
      }
    };
    const onPointerUp = () => {
      dragging = false;
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });

    const rideObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !simRef.current.rideStarted) {
          simRef.current.rideStarted = true;
          simRef.current.rideTime = reduced ? 99 : 0;
          if (reduced) setLabelsReady(true);
        }
      },
      { rootMargin: "0px 0px -15% 0px" }
    );
    rideObserver.observe(section);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    };
    window.addEventListener("resize", onResize, { passive: true });

    const curWallLow = new THREE.Color(LIGHTING_LOOKS.studio.wallLow);
    const curWallMid = new THREE.Color(LIGHTING_LOOKS.studio.wallMid);
    const curWallHigh = new THREE.Color(LIGHTING_LOOKS.studio.wallHigh);
    const curSpot = new THREE.Color(LIGHTING_LOOKS.studio.spotColor);
    const curKey = new THREE.Color(LIGHTING_LOOKS.studio.keyColor);
    const curFill = new THREE.Color(LIGHTING_LOOKS.studio.fillColor);
    const curRim = new THREE.Color(LIGHTING_LOOKS.studio.rimColor);
    let curNumGlow = 0.14;
    let curBeam = 0;
    let lastSelectedId: string | null = null;
    let lastFinishApplied: FinishId = "orange";

    const SPEED = 13;
    const BRAKING = 1.1;
    const GAP = 0.2;
    const stopTimes = slotPositionsX.map((sx, idx) => {
      const dist = sx + 10.5;
      const baseT = dist / SPEED + BRAKING / 2;
      return Math.max(baseT, 0.8 + idx * GAP + 0.65);
    });

    const distanceLeft = (t: number) => {
      if (t <= 0) return 0;
      if (t < BRAKING) return (SPEED * t * t) / (2 * BRAKING);
      return SPEED * (t - BRAKING / 2);
    };

    const tempVec = new THREE.Vector3();
    let rafId = 0;
    let lastNow = performance.now();
    let labelTick = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (section.classList.contains("asleep") && !simRef.current.selectedId) {
        lastNow = now;
        return;
      }

      const dtMs = now - lastNow;
      const dt = Math.min(dtMs / 1000, 0.05);
      lastNow = now;
      adaptive.tick(dtMs, (r) => renderer.setPixelRatio(r));

      const sim = simRef.current;
      const isUpright = window.innerWidth < window.innerHeight || window.innerWidth < 900;

      if (sim.selectedId !== lastSelectedId) {
        lastSelectedId = sim.selectedId;
        if (sim.selectedId && numeralTextures[sim.selectedId]) {
          numeralMat.map = numeralTextures[sim.selectedId];
          numeralMat.needsUpdate = true;
          numeralReflMat.map = numeralTextures[sim.selectedId];
          numeralReflMat.needsUpdate = true;
        }
        // Reset unselected bikes back to their authentic showroom finishes when returning
        if (!sim.selectedId) {
          bikes.forEach((b, idx) => b.setFinish(SYSTEMS[idx].defaultFinish));
        }
      }

      if (sim.selectedId && sim.finishId !== lastFinishApplied) {
        lastFinishApplied = sim.finishId;
        const chosenIdx = SYSTEMS.findIndex((s) => s.id === sim.selectedId);
        if (chosenIdx >= 0) bikes[chosenIdx].setFinish(sim.finishId);
      } else if (sim.selectedId) {
        const chosenIdx = SYSTEMS.findIndex((s) => s.id === sim.selectedId);
        if (chosenIdx >= 0) bikes[chosenIdx].setFinish(sim.finishId);
      }

      const targetFocus = sim.selectedId ? 1 : 0;
      if (sim.instantConfigJump) {
        sim.focus = targetFocus;
        sim.instantConfigJump = false;
      } else {
        const focusRate = targetFocus > sim.focus ? 3.2 : 4.0;
        sim.focus += (targetFocus - sim.focus) * easeDt(focusRate, dt);
      }

      const look = LIGHTING_LOOKS[sim.lightingId];
      const lEase = easeDt(5.0, dt);
      curWallLow.lerp(new THREE.Color(look.wallLow), lEase);
      curWallMid.lerp(new THREE.Color(look.wallMid), lEase);
      curWallHigh.lerp(new THREE.Color(look.wallHigh), lEase);
      curSpot.lerp(new THREE.Color(look.spotColor), lEase);
      curKey.lerp(new THREE.Color(look.keyColor), lEase);
      curFill.lerp(new THREE.Color(look.fillColor), lEase);
      curRim.lerp(new THREE.Color(look.rimColor), lEase);

      wallUniforms.uLow.value.copy(curWallLow);
      wallUniforms.uMid.value.copy(curWallMid);
      wallUniforms.uHigh.value.copy(curWallHigh);
      wallUniforms.uSpotColor.value.copy(curSpot);
      wallUniforms.uSpotPos.value.lerp(new THREE.Vector2(...look.spotPos), lEase);
      wallUniforms.uSpotSize.value += (look.spotSize - wallUniforms.uSpotSize.value) * lEase;
      floorUniforms.uWetness.value += (look.wetness - floorUniforms.uWetness.value) * lEase;

      keyLight.color.copy(curKey);
      keyLight.intensity += (look.keyIntensity - keyLight.intensity) * lEase;
      keyLight.position.set(look.keyDir[0] * 10, look.keyDir[1] * 10, look.keyDir[2] * 10);
      ambLight.color.copy(curFill);
      rimLight.color.copy(curRim);
      rimLight.position.x = look.rimSide * 6;

      rails.forEach((r) => {
        (r.material as THREE.MeshBasicMaterial).color
          .set("#ffffff")
          .multiplyScalar(0.15 + look.railIntensity * 0.85);
      });

      curNumGlow += (look.numeralGlow - curNumGlow) * lEase;
      curBeam += (look.beamIntensity - curBeam) * lEase;
      numeralMat.emissiveIntensity = curNumGlow * 1.4;

      if (sim.rideStarted && sim.rideTime < 10) {
        sim.rideTime += dt;
        if (sim.rideTime > stopTimes[stopTimes.length - 1] + 0.35) {
          setLabelsReady(true);
        }
      }

      const lineupCamPos = isUpright
        ? new THREE.Vector3(0, 4.3, 14.5)
        : new THREE.Vector3(0, 2.2, 10.6);
      const lineupLook = isUpright
        ? new THREE.Vector3(0, 0.8, 0.2)
        : new THREE.Vector3(0, 1.0, -0.3);

      const cfgCamPos = isUpright
        ? new THREE.Vector3(0, 1.65, 6.2)
        : new THREE.Vector3(-1.15, 1.55, 5.4);
      const cfgLook = isUpright
        ? new THREE.Vector3(0, 0.9, 0)
        : new THREE.Vector3(0.85, 0.95, 0);

      camera.position.lerpVectors(lineupCamPos, cfgCamPos, sim.focus);
      const lookAtPos = new THREE.Vector3().lerpVectors(lineupLook, cfgLook, sim.focus);
      camera.lookAt(lookAtPos);

      sim.dragYaw += (sim.dragTargetYaw - sim.dragYaw) * easeDt(8, dt);

      bikes.forEach((m, idx) => {
        const bike = SYSTEMS[idx];
        const isChosen = sim.selectedId === bike.id;
        const isHovered = sim.hoveredId === bike.id && sim.focus < 0.2;

        const baseSlotX = isUpright
          ? idx < 3
            ? (idx - 1) * 2.4
            : (idx - 3.5) * 2.7
          : slotPositionsX[idx];
        const baseSlotZ = isUpright ? (idx < 3 ? -1.4 : 1.5) : slotPositionsZ[idx];

        let rx = baseSlotX;
        let pitch = 0;
        let blurAmt = 0;

        if (!sim.rideStarted) {
          rx = baseSlotX - 18;
        } else {
          const left = stopTimes[idx] - sim.rideTime;
          if (left > 0) {
            rx = baseSlotX - distanceLeft(left);
            const speedNorm = left < BRAKING ? left / BRAKING : 1;
            blurAmt = speedNorm * 0.014;
            if (left < BRAKING) {
              pitch = -0.055 * Math.sin((left / BRAKING) * Math.PI);
            }
          } else {
            const since = -left;
            if (since < 1.5) {
              pitch = -0.028 * Math.exp(-5 * since) * Math.cos(10 * since);
            }
          }
        }

        const outSide = idx < 2 ? -10 : 10;
        const targetX = isChosen
          ? THREE.MathUtils.lerp(rx, 0, sim.focus)
          : THREE.MathUtils.lerp(rx, rx + outSide, sim.focus);
        const targetZ = isChosen
          ? THREE.MathUtils.lerp(baseSlotZ, 0.2, sim.focus)
          : THREE.MathUtils.lerp(baseSlotZ + (isHovered ? 0.55 : 0), baseSlotZ - 1.5, sim.focus);

        m.group.position.x = targetX;
        m.group.position.z += (targetZ - m.group.position.z) * easeDt(7, dt);
        m.group.visible = isChosen || sim.focus < 0.85;

        const restYaw = isChosen ? sim.dragYaw - 0.1 * sim.focus : -0.1;
        m.group.rotation.y += (restYaw - m.group.rotation.y) * easeDt(8, dt);
        m.bodyPivot.rotation.z = pitch;

        const dimFactor = sim.hoveredId && !isHovered && sim.focus < 0.2 ? 0.28 : 1.0;
        m.setDim(dimFactor);
        m.setMotionBlur(blurAmt);
        m.setLook(look);

        const showBeam = isChosen ? curBeam * sim.focus : 0;
        (m.beamCone.material as THREE.MeshBasicMaterial).opacity = showBeam * 0.24;
        (m.floorPatch.material as THREE.MeshBasicMaterial).opacity = showBeam * 0.36;

        (slotBorders[idx].material as THREE.LineBasicMaterial).opacity = 0.45 * (1 - sim.focus);
      });

      const numHeight = 2.05;
      numeralMesh.position.y = numHeight - (1 - sim.focus) * 4.2;
      numeralMesh.visible = sim.focus > 0.04;
      numeralRefl.position.y = -numeralMesh.position.y;
      numeralRefl.visible = sim.focus > 0.04;

      dustPoints.rotation.y += dt * 0.015;
      renderer.render(scene, camera);

      labelTick++;
      if (sim.focus < 0.5 && labelTick % 2 === 0) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const nextLabels = SYSTEMS.map((bike, idx) => {
          tempVec.copy(bikes[idx].group.position);
          tempVec.y -= 0.12;
          tempVec.project(camera);
          return {
            id: bike.id,
            x: (tempVec.x * 0.5 + 0.5) * w,
            y: (-tempVec.y * 0.5 + 0.5) * h + 38,
            visible: tempVec.z < 1,
          };
        });
        setProjected(nextLabels);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      rideObserver.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      document.body.classList.remove("scroll-locked", "configurator-open");
      renderer.dispose();
    };
  }, []);

  return (
    <section ref={sectionRef} id="systems" data-section className="showroom-section">
      <div className="showroom-pin">
        <canvas
          ref={canvasRef}
          className={`showroom-canvas ${selectedId ? "is-configurator" : ""}`}
        />

        <div className={`showroom-header ${selectedId ? "is-hidden" : ""}`}>
          <Headline text="CHOOSE YOUR KTM" className="showroom-title" />
          <HeatingParagraph text="Select a bike to configure it." className="showroom-sub" />
        </div>

        <div
          className={`showroom-labels ${selectedId || !labelsReady ? "is-hidden" : ""}`}
          aria-hidden={Boolean(selectedId)}
        >
          {SYSTEMS.map((bike, idx) => {
            const pos = projected[idx];
            const dimmed = hoveredId !== null && hoveredId !== bike.id;
            return (
              <button
                key={bike.id}
                type="button"
                className="machine-hotspot"
                style={{
                  left: `${pos?.x ?? 0}px`,
                  top: `${pos?.y ?? 0}px`,
                  opacity: pos?.visible ? (dimmed ? 0.35 : 1) : 0,
                }}
                onMouseEnter={() => setHoveredId(bike.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(bike.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => openConfigurator(bike.id)}
              >
                <span className="machine-hotspot-hitbox" aria-hidden="true" />
                <span className="machine-hotspot-name">{bike.name}</span>
                <span className="machine-hotspot-price">{bike.priceFormatted}</span>
              </button>
            );
          })}
        </div>

        <aside
          className={`config-panel ${selectedModel ? "is-open" : ""}`}
          aria-label="Bike configurator"
          aria-hidden={!selectedModel}
        >
          {selectedModel && (
            <>
              <div>
                <button type="button" className="config-back" onClick={closeConfigurator}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M19 12H5M5 12L11 6M5 12L11 18"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Back to all bikes</span>
                </button>

                <h3 className="config-name">{selectedModel.name}</h3>
                <div className="config-price">
                  <Odometer value={selectedModel.priceFormatted} />
                </div>
              </div>

              <div>
                <div className="config-group-head">
                  <span>Finish</span>
                  <span className="config-group-active">
                    {FINISHES.find((f) => f.id === finishId)?.name}
                    {selectedModel.availableFinishes.length === 1 ? " (Single factory colorway)" : ""}
                  </span>
                </div>
                <div className="config-swatches" role="radiogroup" aria-label="Select finish">
                  {FINISHES.filter((fin) => selectedModel.availableFinishes.includes(fin.id)).map(
                    (fin) => (
                      <button
                        key={fin.id}
                        type="button"
                        role="radio"
                        aria-checked={finishId === fin.id}
                        aria-label={fin.name}
                        className={`config-swatch ${finishId === fin.id ? "is-active" : ""}`}
                        style={{ background: fin.swatchHex }}
                        onClick={() => setFinishId(fin.id)}
                      />
                    )
                  )}
                </div>
              </div>

              <div>
                <div className="config-group-head">
                  <span>Lighting</span>
                </div>
                <div className="config-lights" role="radiogroup" aria-label="Select lighting look">
                  {(["studio", "sunset", "night"] as LightingId[]).map((lId) => (
                    <button
                      key={lId}
                      type="button"
                      role="radio"
                      aria-checked={lightingId === lId}
                      className={`config-light-btn ${lightingId === lId ? "is-active" : ""}`}
                      onClick={() => setLightingId(lId)}
                    >
                      {LIGHTING_LOOKS[lId].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="config-specs">
                {selectedModel.specs.map((spec) => (
                  <div key={spec.label} className="config-spec-row">
                    <span className="config-spec-label">{spec.label}</span>
                    <span className="config-spec-val">{spec.value}</span>
                  </div>
                ))}
              </div>

              <div className="config-footer">
                <Button
                  label={inCart ? "View cart" : "Add to cart"}
                  variant="orange"
                  halo
                  onClick={() => {
                    if (inCart) {
                      appStore.openCart();
                    } else {
                      appStore.addItem(selectedModel.id, finishId);
                    }
                  }}
                />
                <div className="config-drag-hint">
                  {GLB_MODELS[selectedModel.id]
                    ? "Drag 360° to inspect every angle of the 3D model."
                    : "Drag the bike to look around it."}
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
