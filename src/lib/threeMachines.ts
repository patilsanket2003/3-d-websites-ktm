import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FINISHES, FinishId, LightingLook, SystemModel } from "@/data/systems";
import bikeMetaRaw from "../../public/bikes/metadata.json";

interface BikeMetaEntry {
  width: number;
  height: number;
  aspect: number;
  rearTyre: [number, number];
  frontTyre: [number, number];
  headlight: [number, number];
  hasMask: boolean;
}

const BIKE_META = bikeMetaRaw as unknown as Record<string, BikeMetaEntry>;

/** True 3D .glb overrides (keep empty unless a high-detail studio CAD mesh is added). */
export const GLB_MODELS: Record<string, string> = {};

export interface BuiltMachine {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  isTrue3D: boolean;
  primaryMaterials: THREE.MeshStandardMaterial[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  animatedParts: THREE.Object3D[];
  beamCone: THREE.Mesh;
  floorPatch: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  setFinish: (finishId: FinishId) => void;
  setDim: (factor: number) => void;
  setMotionBlur: (amount: number) => void;
  setLook: (look: LightingLook) => void;
  spinWheels?: (deltaRadians: number) => void;
}

const textureLoader = typeof window !== "undefined" ? new THREE.TextureLoader() : null;
const textureCache = new Map<string, THREE.Texture>();
const gltfLoader = typeof window !== "undefined" ? new GLTFLoader() : null;

function getTexture(url: string, srgb = false): THREE.Texture {
  const key = `${url}::${srgb ? "srgb" : "lin"}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  if (!textureLoader) return new THREE.Texture();
  const tex = textureLoader.load(url);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  textureCache.set(key, tex);
  return tex;
}

let softPatchTexture: THREE.CanvasTexture | null = null;

/** Generates a radial falloff alpha texture so floor light pools feather softly instead of forming a hard oval. */
function getSoftPatchTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (softPatchTexture) return softPatchTexture;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const r = size / 2;
    const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
    grad.addColorStop(0.32, "rgba(255, 255, 255, 0.55)");
    grad.addColorStop(0.68, "rgba(255, 255, 255, 0.14)");
    grad.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  softPatchTexture = tex;
  return tex;
}

/** Creates the volumetric downward-angled headlight cone and feathered floor light pool for a showroom machine. */
function createHeadlightStage(
  hlX: number,
  hlY: number,
  patchX: number,
  patchZ = 0
): { beamCone: THREE.Mesh; floorPatch: THREE.Mesh } {
  const beamGeo = new THREE.ConeGeometry(0.85, 3.2, 32, 1, true);
  beamGeo.translate(0, -1.6, 0);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color("#a8ceff") },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        if (uOpacity <= 0.002) discard;
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        // Feather cone edges softly to zero so there are no sharp polygon borders
        float edgeFade = pow(abs(dot(n, v)), 2.2);
        // Smooth longitudinal attenuation from lens (vUv.y=1) out into darkness (vUv.y=0)
        float alongFade = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float alpha = edgeFade * alongFade * uOpacity * 1.35;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  Object.defineProperty(beamMat, "opacity", {
    get() {
      return beamMat.uniforms.uOpacity.value;
    },
    set(val: number) {
      beamMat.uniforms.uOpacity.value = val;
    },
  });
  const beamCone = new THREE.Mesh(beamGeo, beamMat);
  beamCone.position.set(hlX, hlY, 0.08);
  beamCone.rotation.z = -0.26;

  const patchGeo = new THREE.PlaneGeometry(2.6, 2.6);
  patchGeo.rotateX(-Math.PI / 2);
  const patchMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#88bfff"),
    map: getSoftPatchTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const floorPatch = new THREE.Mesh(patchGeo, patchMat);
  floorPatch.position.set(patchX, 0.015, patchZ);
  floorPatch.scale.set(1.45, 1, 0.72);

  return { beamCone, floorPatch };
}

/**
 * Classifies a named mesh inside a bike .glb and applies realistic PBR materials.
 */
export function applyBikePbrMaterials(
  root: THREE.Object3D,
  initialFinish: FinishId = "orange"
) {
  const fin = FINISHES.find((f) => f.id === initialFinish) ?? FINISHES[0];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(fin.primaryHex),
    metalness: 0.28,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.45,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(fin.frameHex),
    metalness: 0.45,
    roughness: 0.28,
    envMapIntensity: 1.2,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#141518"),
    metalness: 0.04,
    roughness: 0.88,
  });

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#23252c"),
    metalness: 0.78,
    roughness: 0.34,
    envMapIntensity: 1.25,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#d5d9e2"),
    metalness: 0.94,
    roughness: 0.15,
    envMapIntensity: 1.7,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#b8b2a6"),
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.5,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ffffff"),
    emissive: new THREE.Color("#fff5e6"),
    emissiveIntensity: 1.6,
    roughness: 0.1,
    metalness: 0.1,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ff2200"),
    emissive: new THREE.Color("#ff1a00"),
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#1b1c20"),
    metalness: 0.02,
    roughness: 0.92,
  });

  const rearWheelParts: THREE.Object3D[] = [];
  const frontWheelParts: THREE.Object3D[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;

    const geo = obj.geometry as THREE.BufferGeometry;
    if (!geo.attributes.normal) {
      geo.computeVertexNormals();
    }
    obj.castShadow = true;
    obj.receiveShadow = true;

    const name = obj.name.toLowerCase();

    if (name.includes("rear_tyre") || name.includes("rear_rim") || name.includes("rear_spoke") || name.includes("rear_disc") || name.includes("rear_axle")) {
      rearWheelParts.push(obj);
    } else if (name.includes("front_tyre") || name.includes("front_rim") || name.includes("front_spoke") || name.includes("front_disc") || name.includes("front_axle")) {
      frontWheelParts.push(obj);
    }

    if (name.includes("headlight_lens")) {
      obj.material = headlightMat;
    } else if (name.includes("tail_light")) {
      obj.material = taillightMat;
    } else if (name.includes("tyre") || name.includes("grip")) {
      obj.material = rubberMat;
    } else if (name.includes("seat") || name.includes("graphic")) {
      obj.material = seatMat;
    } else if (name.includes("main_frame") || name.includes("subframe")) {
      obj.material = frameMat;
    } else if (
      name.includes("fuel_tank") ||
      name.includes("tank_side") ||
      name.includes("side_shroud") ||
      name.includes("rear_tail") ||
      name.includes("headlight_cowl") ||
      name.includes("front_fender")
    ) {
      obj.material = paintMat;
    } else if (name.includes("exhaust")) {
      obj.material = titaniumMat;
    } else if (
      name.includes("disc") ||
      name.includes("spoke") ||
      name.includes("fork_lower") ||
      name.includes("axle") ||
      name.includes("shock")
    ) {
      obj.material = chromeMat;
    } else {
      obj.material = darkAlloyMat;
    }
  });

  return {
    paintMat,
    frameMat,
    headlightMat,
    taillightMat,
    darkAlloyMat,
    chromeMat,
    titaniumMat,
    rubberMat,
    rearWheelParts,
    frontWheelParts,
  };
}

/**
 * Loads a true 3D .glb motorcycle, converts Z-up -> Y-up, normalizes to a 2.0-unit wheelbase
 * grounded at y = 0, and sets up dynamic finishes + Night headlight cone + floor shadow.
 */
function buildGlbMachine(
  model: SystemModel,
  glbUrl: string,
  initialFinish?: FinishId
): BuiltMachine {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const chosenFinish = initialFinish ?? model.defaultFinish ?? "orange";

  // Volumetric headlight cone (Night mode) and soft floor pool
  const { beamCone, floorPatch } = createHeadlightStage(1.05, 1.38, 2.25, 0);
  bodyPivot.add(beamCone);
  group.add(floorPatch);

  // Soft contact floor shadow under the 3D bike
  const shadowGeo = new THREE.CircleGeometry(1.35, 36);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.set(-0.05, 0.008, 0);
  shadowDisc.scale.set(1.3, 1, 0.52);
  group.add(shadowDisc);

  let pbrHandles: ReturnType<typeof applyBikePbrMaterials> | null = null;
  let pendingFinish = chosenFinish;
  let pendingDim = 1.0;

  if (gltfLoader) {
    gltfLoader.load(
      glbUrl,
      (gltf) => {
        const modelRoot = gltf.scene;
        // Convert Z-up Blender glTF into Three.js Y-up facing +X
        modelRoot.rotation.x = -Math.PI / 2;
        modelRoot.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(modelRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Normalize overall length so wheelbase sits cleanly around 2.0 units (~3.0m total)
        const targetLength = 2.95;
        const scale = size.x > 0.01 ? targetLength / size.x : 0.95;
        modelRoot.scale.setScalar(scale);
        modelRoot.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        pbrHandles = applyBikePbrMaterials(modelRoot, pendingFinish);
        pbrHandles.headlightMat.emissiveIntensity = pendingDim > 0.6 ? 1.8 : 0.35;
        bodyPivot.add(modelRoot);
      },
      undefined,
      (err) => {
        console.warn(`Failed to load GLB ${glbUrl}:`, err);
      }
    );
  }

  return {
    group,
    bodyPivot,
    isTrue3D: true,
    primaryMaterials: [],
    emissiveMaterials: [],
    animatedParts: [],
    beamCone,
    floorPatch,
    shadowDisc,
    setFinish(nextId: FinishId) {
      pendingFinish = nextId;
      if (!pbrHandles) return;
      const f = FINISHES.find((item) => item.id === nextId) ?? FINISHES[0];
      pbrHandles.paintMat.color.set(f.primaryHex);
      pbrHandles.frameMat.color.set(f.frameHex);
    },
    setDim(factor: number) {
      pendingDim = factor;
      if (!pbrHandles) return;
      pbrHandles.headlightMat.emissiveIntensity = factor > 0.6 ? 1.8 : 0.35;
      const shade = 0.35 + factor * 0.65;
      pbrHandles.paintMat.envMapIntensity = 1.45 * shade;
      pbrHandles.chromeMat.envMapIntensity = 1.7 * shade;
    },
    setMotionBlur() {
      // Real 3D bike moves cleanly without 2D sprite blur
    },
    setLook(look: LightingLook) {
      if (pbrHandles) {
        pbrHandles.headlightMat.emissiveIntensity = 1.2 + look.beamIntensity * 1.6;
      }
      shadowDisc.position.x = -0.05 - look.shadowLength * 0.28;
      shadowDisc.scale.x = 1.2 + look.shadowLength * 0.32;
    },
  };
}

const BIKE_VERT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uRelief;

  varying vec2 vUv;
  varying float vDepth;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    float depth = texture2D(uMap, uv).b;
    vDepth = depth;

    vec3 displaced = position;
    displaced.z += (depth - 0.42) * uRelief;
    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BIKE_FRAG = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform sampler2D uMap;
  uniform sampler2D uMask;
  uniform float uHasMask;
  uniform vec3 uFinishPrimary;
  uniform vec3 uFinishTrim;
  uniform float uFinishAmount;
  uniform float uDim;
  uniform float uBlur;
  uniform float uTime;

  uniform vec3 uKeyColor;
  uniform vec3 uKeyDir;
  uniform float uKeyIntensity;
  uniform vec3 uFillColor;
  uniform vec3 uRimColor;
  uniform float uRimSide;
  uniform float uHeadlightOn;
  uniform vec2 uHeadlightUv;

  varying vec2 vUv;
  varying float vDepth;
  varying vec3 vWorldPos;

  vec3 repaintColor(vec3 col, vec2 uv) {
    if (uFinishAmount <= 0.005) return col;

    float cmax = max(max(col.r, col.g), col.b);
    float cmin = min(min(col.r, col.g), col.b);
    float sat = cmax > 0.001 ? (cmax - cmin) / cmax : 0.0;

    float isRedDom = smoothstep(0.02, 0.14, col.r - col.g);
    float isOrangeHue = smoothstep(0.0, 0.12, col.g - col.b * 0.85) * smoothstep(0.85, 0.35, col.g / max(col.r, 0.001));
    float isOrange = isRedDom * isOrangeHue * smoothstep(0.32, 0.58, sat) * smoothstep(0.12, 0.28, cmax);

    float shade = pow(clamp(cmax, 0.0, 1.0), 1.18);
    float specWhite = smoothstep(0.95, 0.995, cmin);
    vec3 paintedOrange = mix(uFinishPrimary * shade * 1.12, col, specWhite * 0.25);

    if (uHasMask > 0.5) {
      vec3 m = texture2D(uMask, uv).rgb;
      float panelMask = m.r;
      float panelShade = m.g;
      float trimMask = m.b;

      vec3 pCol = mix(uFinishPrimary * pow(max(panelShade, 0.14), 1.05) * 1.12, col, specWhite * 0.25);
      vec3 tCol = mix(uFinishTrim * pow(max(cmax, 0.14), 1.1) * 1.08, col, specWhite * 0.25);

      vec3 outCol = mix(col, pCol, panelMask * uFinishAmount);
      outCol = mix(outCol, tCol, trimMask * uFinishAmount);
      return outCol;
    }

    return mix(col, paintedOrange, isOrange * uFinishAmount);
  }

  void main() {
    vec4 tex = texture2D(uPhoto, vUv);

    if (uBlur > 0.002) {
      vec4 acc = vec4(0.0);
      for (int i = -5; i <= 5; i++) {
        float fi = float(i) / 5.0;
        vec2 suv = clamp(vUv + vec2(fi * uBlur, 0.0), 0.002, 0.998);
        acc += texture2D(uPhoto, suv);
      }
      tex = acc / 11.0;
    }

    if (tex.a < 0.26) discard;

    vec3 baseCol = repaintColor(tex.rgb, vUv);
    float albedoLuma = dot(baseCol, vec3(0.299, 0.587, 0.114));
    // Protect black rubber tyres, seats, and dark alloys from coloured rim/bounce spill
    float nonDark = smoothstep(0.06, 0.24, albedoLuma);

    vec3 mapSample = texture2D(uMap, vUv).rgb;
    vec3 normal = normalize(vec3((mapSample.rg - 0.5) * 2.0, 0.72));

    float ndl = dot(normal, normalize(uKeyDir));
    float wrapKey = clamp((ndl + 0.45) / 1.45, 0.0, 1.0);
    float bounce = clamp(-normal.y * 0.5 + 0.5, 0.0, 1.0) * 0.24;

    vec3 rawLighting =
      uFillColor * 0.52 +
      vec3(0.95, 0.78, 0.62) * bounce * 0.18 * nonDark +
      uKeyColor * wrapKey * uKeyIntensity * 0.62;
    vec3 neutralLuma = vec3(dot(rawLighting, vec3(0.299, 0.587, 0.114)));
    vec3 lighting = max(vec3(0.26), mix(neutralLuma, rawLighting, 0.62));

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 H = normalize(normalize(uKeyDir) + V);
    float spec = pow(max(dot(normal, H), 0.0), 22.0) * 0.24 * uKeyIntensity;

    float stripPos = fract(uTime * 0.14) * 2.2 - 0.6;
    float strip = exp(-pow((vUv.x + normal.x * 0.18 - stripPos) * 5.2, 2.0)) * 0.14;

    float upperBody = smoothstep(0.36, 0.58, vUv.y);
    float rim = (1.0 - smoothstep(0.05, 0.55, vDepth)) * max(0.0, normal.x * uRimSide + 0.45) * upperBody;
    vec3 rimGlow = uRimColor * rim * 0.16 * nonDark;

    float hlUvY = 1.0 - uHeadlightUv.y;
    float hlDist = distance(vUv, vec2(uHeadlightUv.x, hlUvY));
    float hlFlare = exp(-(hlDist * hlDist) / 0.0028) * uHeadlightOn * 1.15;

    float specAtten = 0.35 + 0.65 * nonDark;
    vec3 finalCol = baseCol * lighting + vec3((spec + strip) * specAtten) + rimGlow + vec3(1.0, 0.95, 0.88) * hlFlare;
    finalCol = finalCol / (1.0 + finalCol * 0.14);
    finalCol *= mix(0.42, 1.0, uDim);

    gl_FragColor = vec4(finalCol, tex.a);
  }
`;

const MIRROR_FRAG = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform sampler2D uMask;
  uniform float uHasMask;
  uniform vec3 uFinishPrimary;
  uniform vec3 uFinishTrim;
  uniform float uFinishAmount;
  uniform float uDim;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    float distFromBottom = clamp(1.0 - vUv.y, 0.0, 1.0);
    float ripple = sin(vUv.y * 90.0 + uTime * 2.0) * 0.004 * distFromBottom;
    vec2 ruv = clamp(vec2(vUv.x + ripple, vUv.y), 0.002, 0.998);

    vec4 tex = texture2D(uPhoto, ruv);
    if (tex.a < 0.26) discard;

    vec3 col = tex.rgb;
    if (uFinishAmount > 0.01) {
      float cmax = max(max(col.r, col.g), col.b);
      float cmin = min(min(col.r, col.g), col.b);
      float sat = cmax > 0.001 ? (cmax - cmin) / cmax : 0.0;
      if (uHasMask > 0.5) {
        vec3 m = texture2D(uMask, ruv).rgb;
        col = mix(col, uFinishPrimary * m.g, m.r * uFinishAmount);
        col = mix(col, uFinishTrim * cmax, m.b * uFinishAmount);
      } else if (col.r > col.g * 1.25 && sat > 0.35) {
        col = mix(col, uFinishPrimary * cmax, uFinishAmount);
      }
    }

    float fade = smoothstep(0.62, 0.0, distFromBottom) * 0.38;
    gl_FragColor = vec4(col * mix(0.35, 1.0, uDim), tex.a * fade);
  }
`;

const SHADOW_FRAG = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform float uDim;
  varying vec2 vUv;

  void main() {
    float a = texture2D(uPhoto, vUv).a;
    if (a < 0.26) discard;
    float fade = smoothstep(0.0, 0.95, 1.0 - vUv.y);
    gl_FragColor = vec4(0.0, 0.0, 0.0, a * 0.42 * (0.4 + 0.6 * fade) * uDim);
  }
`;

/**
 * Builds either a true 3D .glb KTM bike (when present in GLB_MODELS) or
 * the depth-displaced, custom-shader-lit 3D photo cutout.
 */
export function buildSystemMachine(
  model: SystemModel,
  initialFinish?: FinishId
): BuiltMachine {
  const glbUrl = GLB_MODELS[model.id];
  if (glbUrl) {
    return buildGlbMachine(model, glbUrl, initialFinish);
  }

  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const meta = BIKE_META[model.id] ?? {
    width: 1024,
    height: 860,
    aspect: 1.19,
    rearTyre: [0.16, 0.88] as [number, number],
    frontTyre: [0.83, 0.99] as [number, number],
    headlight: [0.68, 0.2] as [number, number],
    hasMask: false,
  };

  const wbNorm = Math.max(0.4, meta.frontTyre[0] - meta.rearTyre[0]);
  const planeW = 2.0 / wbNorm;
  const planeH = planeW / meta.aspect;

  const photoTex = getTexture(`/bikes/${model.id}.webp?v=6`, true);
  const mapTex = getTexture(`/bikes/${model.id}-map.webp?v=6`, false);
  const maskTex = meta.hasMask
    ? getTexture(`/bikes/${model.id}-mask.webp?v=6`, false)
    : photoTex;

  const chosenFinish = initialFinish ?? model.defaultFinish ?? "orange";
  const finObj = FINISHES.find((f) => f.id === chosenFinish) ?? FINISHES[0];
  const isDefaultFinish = chosenFinish === model.defaultFinish;

  const uniforms = {
    uPhoto: { value: photoTex },
    uMap: { value: mapTex },
    uMask: { value: maskTex },
    uHasMask: { value: meta.hasMask ? 1.0 : 0.0 },
    uRelief: { value: 0.20 },
    uRestCam: { value: new THREE.Vector3(0, 1.5, 6.5) },
    uFinishPrimary: { value: new THREE.Color(finObj.primaryHex) },
    uFinishTrim: { value: new THREE.Color(finObj.frameHex) },
    uFinishAmount: { value: isDefaultFinish ? 0.0 : 1.0 },
    uDim: { value: 1.0 },
    uBlur: { value: 0.0 },
    uTime: { value: 0.0 },
    uKeyColor: { value: new THREE.Color("#fff9f2") },
    uKeyDir: { value: new THREE.Vector3(0.3, 0.9, 0.5) },
    uKeyIntensity: { value: 1.55 },
    uFillColor: { value: new THREE.Color("#9298a6") },
    uRimColor: { value: new THREE.Color("#ff7722") },
    uRimSide: { value: 1.0 },
    uHeadlightOn: { value: 0.25 },
    uHeadlightUv: { value: new THREE.Vector2(...meta.headlight) },
  };

  const planeGeo = new THREE.PlaneGeometry(planeW, planeH, 156, 120);
  const bikeMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: BIKE_VERT,
    fragmentShader: BIKE_FRAG,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const bikeMesh = new THREE.Mesh(planeGeo, bikeMat);
  const contactY = meta.frontTyre[1] * 0.72 + meta.rearTyre[1] * 0.28;
  const groundAnchorY = planeH * 0.5 - (1.0 - contactY) * planeH;
  bikeMesh.position.set(0, groundAnchorY, 0);
  bodyPivot.add(bikeMesh);

  const mirrorMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: MIRROR_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mirrorMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), mirrorMat);
  mirrorMesh.scale.y = -1;
  mirrorMesh.position.set(0, -groundAnchorY + 0.02, 0.02);
  group.add(mirrorMesh);

  const shadowMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: SHADOW_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH * 0.65), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(-0.22, 0.008, -planeH * 0.25);
  group.add(shadowMesh);

  const hlWorldX = (meta.headlight[0] - 0.5) * planeW;
  const hlWorldY = (1.0 - meta.headlight[1]) * planeH - (1.0 - meta.frontTyre[1]) * planeH;

  const { beamCone, floorPatch } = createHeadlightStage(
    hlWorldX,
    Math.max(0.6, hlWorldY),
    planeW * 0.65,
    0.15
  );
  bodyPivot.add(beamCone);
  group.add(floorPatch);

  return {
    group,
    bodyPivot,
    isTrue3D: false,
    primaryMaterials: [],
    emissiveMaterials: [],
    animatedParts: [],
    beamCone,
    floorPatch,
    shadowDisc: shadowMesh,
    setFinish(nextId: FinishId) {
      const f = FINISHES.find((item) => item.id === nextId) ?? FINISHES[0];
      uniforms.uFinishPrimary.value.set(f.primaryHex);
      uniforms.uFinishTrim.value.set(f.frameHex);
      uniforms.uFinishAmount.value = nextId === model.defaultFinish ? 0.0 : 1.0;
    },
    setDim(factor: number) {
      uniforms.uDim.value = factor;
      uniforms.uHeadlightOn.value = factor > 0.7 ? 0.35 : 0.05;
    },
    setMotionBlur(amount: number) {
      uniforms.uBlur.value = amount;
    },
    setLook(look: LightingLook) {
      uniforms.uKeyColor.value.set(look.keyColor);
      uniforms.uKeyDir.value.set(...look.keyDir);
      uniforms.uKeyIntensity.value = look.keyIntensity;
      uniforms.uFillColor.value.set(look.fillColor);
      uniforms.uRimColor.value.set(look.rimColor);
      uniforms.uRimSide.value = look.rimSide;
      uniforms.uHeadlightOn.value = Math.max(0.2, look.beamIntensity);
      uniforms.uTime.value = performance.now() * 0.001;
      shadowMesh.position.x = -0.15 - look.shadowLength * 0.35;
      shadowMesh.scale.x = 0.85 + look.shadowLength * 0.35;
    },
  };
}
