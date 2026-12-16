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

interface PartSpec {
  id: number;
  name: string;
  anchorUv: [number, number];
  explodeOffset: [number, number, number];
}

const TEARDOWN_PARTS: PartSpec[] = [
  { id: 0, name: "LC8 ENGINE", anchorUv: [0.49, 0.60], explodeOffset: [0, -0.78, 0.65] },
  { id: 1, name: "TRELLIS FRAME", anchorUv: [0.35, 0.48], explodeOffset: [-0.32, 0.68, -0.45] },
  { id: 2, name: "FUEL TANK", anchorUv: [0.52, 0.31], explodeOffset: [0.18, 1.15, 0.12] },
  { id: 3, name: "WP FORKS", anchorUv: [0.74, 0.33], explodeOffset: [1.15, 0.58, 0.30] },
  { id: 4, name: "WHEELS", anchorUv: [0.81, 0.74], explodeOffset: [1.45, -0.45, 0.45] },
  { id: 5, name: "SWINGARM", anchorUv: [0.15, 0.56], explodeOffset: [-1.35, -0.35, -0.30] },
  { id: 6, name: "EXHAUST", anchorUv: [0.28, 0.72], explodeOffset: [-0.85, -0.22, 0.95] },
];

const TEARDOWN_VERT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uRelief;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vDepth;

  void main() {
    vUv = uv;
    float depth = texture2D(uMap, uv).b;
    vDepth = depth;
    vec3 pos = position;
    pos.z += (depth - 0.15) * uRelief;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TEARDOWN_FRAG = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform sampler2D uMap;
  uniform float uPartId;
  uniform float uExplode;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vDepth;

  // Voronoi seeds partition the photorealistic 1390 Super Duke R into 7 mechanical sub-assemblies
  void classifyPart(vec2 p, out float bestId, out float edgeDist) {
    vec2 seeds[13];
    float ids[13];
    seeds[0] = vec2(0.50, 0.60); ids[0] = 0.0; // LC8 ENGINE
    seeds[1] = vec2(0.46, 0.66); ids[1] = 0.0;
    seeds[2] = vec2(0.36, 0.49); ids[2] = 1.0; // TRELLIS FRAME
    seeds[3] = vec2(0.30, 0.44); ids[3] = 1.0;
    seeds[4] = vec2(0.49, 0.29); ids[4] = 2.0; // FUEL TANK
    seeds[5] = vec2(0.59, 0.39); ids[5] = 2.0;
    seeds[6] = vec2(0.74, 0.33); ids[6] = 3.0; // WP FORKS & HEADLIGHT
    seeds[7] = vec2(0.73, 0.50); ids[7] = 3.0;
    seeds[8] = vec2(0.52, 0.13); ids[8] = 3.0;
    seeds[9] = vec2(0.81, 0.75); ids[9] = 4.0; // WHEELS
    seeds[10] = vec2(0.14, 0.69); ids[10] = 5.0; // SWINGARM & TAIL
    seeds[11] = vec2(0.17, 0.34); ids[11] = 5.0;
    seeds[12] = vec2(0.26, 0.72); ids[12] = 6.0; // EXHAUST

    float d1 = 99.0;
    float d2 = 99.0;
    bestId = 0.0;

    for (int i = 0; i < 13; i++) {
      float d = distance(p, seeds[i]);
      if (d < d1) {
        if (ids[i] != bestId) {
          d2 = d1;
        }
        d1 = d;
        bestId = ids[i];
      } else if (ids[i] != bestId && d < d2) {
        d2 = d;
      }
    }
    edgeDist = d2 - d1;
  }

  void main() {
    vec4 tex = texture2D(uPhoto, vUv);
    if (tex.a < 0.26) discard;

    vec2 p = vec2(vUv.x, 1.0 - vUv.y);
    float ownerId;
    float seamDist;
    classifyPart(p, ownerId, seamDist);
    if (abs(ownerId - uPartId) > 0.25) discard;

    vec3 n = normalize(vec3((texture2D(uMap, vUv).rg - 0.5) * 2.0, 0.72));
    vec3 keyDir = normalize(vec3(0.45, 0.8, 0.6));
    float diff = clamp((dot(n, keyDir) + 0.55) / 1.55, 0.0, 1.0);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 H = normalize(keyDir + V);
    float spec = pow(max(dot(n, H), 0.0), 24.0) * 0.28;

    float seamGlow = smoothstep(0.022, 0.0, seamDist) * uExplode * 0.75;
    float rim = (1.0 - smoothstep(0.05, 0.55, vDepth)) * max(0.0, -n.x * 0.6 + 0.5);
    vec3 col = tex.rgb * (0.48 + diff * 0.68) + vec3(spec) + vec3(1.0, 0.42, 0.08) * (rim * 0.22 + seamGlow);

    gl_FragColor = vec4(col, tex.a);
  }
`;

interface AssemblyPart {
  name: string;
  mesh: THREE.Group;
  localAnchor: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  material: THREE.ShaderMaterial;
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
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0.15, 0.4, 5.8);
    camera.lookAt(0, 0.05, 0);

    const root = new THREE.Group();
    scene.add(root);

    const texLoader = new THREE.TextureLoader();
    const onTexReady = () => renderer.render(scene, camera);
    const photoTex = texLoader.load("/bikes/1390-super-duke-r.webp?v=3", onTexReady);
    photoTex.colorSpace = THREE.SRGBColorSpace;
    const mapTex = texLoader.load("/bikes/1390-super-duke-r-map.webp?v=3", onTexReady);
    mapTex.colorSpace = THREE.NoColorSpace;

    const planeH = 3.0;
    const planeW = planeH * (1024 / 853);
    const sharedGeo = new THREE.PlaneGeometry(planeW, planeH, touch ? 96 : 148, touch ? 80 : 124);

    const parts: AssemblyPart[] = TEARDOWN_PARTS.map((spec) => {
      const grp = new THREE.Group();
      root.add(grp);

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uPhoto: { value: photoTex },
          uMap: { value: mapTex },
          uPartId: { value: spec.id },
          uRelief: { value: 0.36 },
          uExplode: { value: 0 },
        },
        vertexShader: TEARDOWN_VERT,
        fragmentShader: TEARDOWN_FRAG,
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(sharedGeo, mat);
      grp.add(mesh);

      return {
        name: spec.name,
        mesh: grp,
        localAnchor: new THREE.Vector3(
          (spec.anchorUv[0] - 0.5) * planeW,
          (0.5 - spec.anchorUv[1]) * planeH,
          0.18
        ),
        explodeOffset: new THREE.Vector3(...spec.explodeOffset),
        material: mat,
      };
    });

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

      root.rotation.y = -0.18 + Math.sin(smoothP * Math.PI * 2) * 0.24;
      root.rotation.x = 0.08 * Math.sin(smoothP * Math.PI);

      const isNarrow = window.innerWidth < 768;
      camera.position.x = isNarrow ? -0.4 + smoothP * 0.8 : 0.1;
      camera.position.z = isNarrow ? 7.2 : 5.8;
      camera.lookAt(0, 0.05, 0);

      parts.forEach((p) => {
        p.mesh.position.copy(p.explodeOffset).multiplyScalar(explodeAmount);
        p.material.uniforms.uExplode.value = explodeAmount;
      });

      renderer.render(scene, camera);

      tick++;
      if (tick % 2 === 0) {
        setExplodePct(Math.round(explodeAmount * 100));
        const showLabels = explodeAmount > 0.22;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const nextCallouts = parts.map((p) => {
          p.mesh.localToWorld(tempVec.copy(p.localAnchor));
          tempVec.project(camera);
          return {
            name: p.name,
            x: (tempVec.x * 0.5 + 0.5) * w,
            y: (-tempVec.y * 0.5 + 0.5) * h,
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
      sharedGeo.dispose();
      photoTex.dispose();
      mapTex.dispose();
      parts.forEach((p) => p.material.dispose());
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
