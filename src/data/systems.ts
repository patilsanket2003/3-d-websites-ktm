export type FinishId = "orange" | "stealth" | "white" | "blue";
export type LightingId = "studio" | "sunset" | "night";

export interface SystemSpec {
  label: string;
  value: string;
}

export interface SystemModel {
  id: string;
  name: string;
  numeral: string;
  tagline: string;
  price: number;
  priceFormatted: string;
  power: string;
  torque: string;
  weight: string;
  category: string;
  shapeType: "adventure" | "naked" | "enduro" | "dualsport" | "sport";
  defaultFinish: FinishId;
  availableFinishes: FinishId[];
  specs: SystemSpec[];
}

export interface FinishOption {
  id: FinishId;
  name: string;
  primaryHex: string;
  frameHex: string;
  rimHex: string;
  swatchHex: string;
}

export interface LightingLook {
  id: LightingId;
  name: string;
  wallLow: string;
  wallMid: string;
  wallHigh: string;
  spotColor: string;
  spotPos: [number, number];
  spotSize: number;
  keyColor: string;
  keyDir: [number, number, number];
  keyIntensity: number;
  fillColor: string;
  rimColor: string;
  rimSide: number;
  wetness: number;
  railIntensity: number;
  numeralGlow: number;
  beamIntensity: number;
  shadowLength: number;
}

export const NAV_LINKS = [
  { id: "home", label: "Home" },
  { id: "systems", label: "Bikes" },
  { id: "lab", label: "Riders" },
  { id: "capabilities", label: "Types" },
  { id: "architecture", label: "Engineering" },
  { id: "reels", label: "Blogs" },
  { id: "trade", label: "Trade" },
  { id: "contact", label: "Contact" },
] as const;

export const FINISHES: FinishOption[] = [
  {
    id: "orange",
    name: "Factory orange",
    primaryHex: "#ff6600",
    frameHex: "#ff6600",
    rimHex: "#ff6600",
    swatchHex: "#ff6600",
  },
  {
    id: "stealth",
    name: "Stealth black",
    primaryHex: "#202226",
    frameHex: "#ff6600",
    rimHex: "#26282e",
    swatchHex: "#24262b",
  },
  {
    id: "white",
    name: "Podium white",
    primaryHex: "#f3f0e8",
    frameHex: "#ff6600",
    rimHex: "#ff6600",
    swatchHex: "#f3f0e8",
  },
  {
    id: "blue",
    name: "Factory blue",
    primaryHex: "#1c5ed6",
    frameHex: "#ff6600",
    rimHex: "#ff6600",
    swatchHex: "#1c5ed6",
  },
];

export const LIGHTING_LOOKS: Record<LightingId, LightingLook> = {
  studio: {
    id: "studio",
    name: "Studio",
    wallLow: "#212227",
    wallMid: "#3e4047",
    wallHigh: "#5e6068",
    spotColor: "#ffffff",
    spotPos: [0.0, 0.78],
    spotSize: 0.72,
    keyColor: "#fff9f2",
    keyDir: [0.3, 0.9, 0.5],
    keyIntensity: 1.55,
    fillColor: "#9298a6",
    rimColor: "#ff7722",
    rimSide: 1.0,
    wetness: 0.72,
    railIntensity: 1.0,
    numeralGlow: 0.14,
    beamIntensity: 0.0,
    shadowLength: 0.45,
  },
  sunset: {
    id: "sunset",
    name: "Sunset",
    wallLow: "#34190e",
    wallMid: "#823112",
    wallHigh: "#dc5a1c",
    spotColor: "#ffb060",
    spotPos: [0.72, 0.58],
    spotSize: 0.85,
    keyColor: "#ffdca8",
    keyDir: [0.85, 0.25, 0.45],
    keyIntensity: 1.85,
    fillColor: "#947488",
    rimColor: "#ff6614",
    rimSide: -1.0,
    wetness: 0.88,
    railIntensity: 0.3,
    numeralGlow: 0.42,
    beamIntensity: 0.22,
    shadowLength: 1.25,
  },
  night: {
    id: "night",
    name: "Night",
    wallLow: "#0a0e18",
    wallMid: "#14213d",
    wallHigh: "#1e325c",
    spotColor: "#3b82f6",
    spotPos: [-0.2, 0.85],
    spotSize: 0.65,
    keyColor: "#b8d4ff",
    keyDir: [-0.4, 0.75, 0.6],
    keyIntensity: 1.25,
    fillColor: "#4c6696",
    rimColor: "#38bdf8",
    rimSide: 1.0,
    wetness: 0.96,
    railIntensity: 0.75,
    numeralGlow: 1.0,
    beamIntensity: 1.0,
    shadowLength: 0.7,
  },
};

export const SYSTEMS: SystemModel[] = [
  {
    id: "rc-390",
    name: "RC 390",
    numeral: "RC",
    tagline: "Ready to race. Ready to dominate.",
    price: 330000,
    priceFormatted: "₹3,30,000",
    power: "43 HP",
    torque: "37 Nm",
    weight: "172 kg",
    category: "Street",
    shapeType: "sport",
    defaultFinish: "blue",
    availableFinishes: ["blue", "orange", "stealth"],
    specs: [
      { label: "Engine", value: "373cc, Single-cyl, DOHC" },
      { label: "Power", value: "43 HP @ 9000 rpm" },
      { label: "Torque", value: "37 Nm @ 7000 rpm" },
      { label: "Weight", value: "172 kg (kerb)" },
      { label: "Fuel capacity", value: "13.7 L" },
      { label: "Seat height", value: "824 mm" },
    ],
  },
  {
    id: "390-enduro-r",
    name: "390 Enduro R",
    numeral: "390",
    tagline: "Ready to ride. Ready to dominate.",
    price: 450000,
    priceFormatted: "₹4,50,000",
    power: "44 HP",
    torque: "39 Nm",
    weight: "128 kg",
    category: "Enduro",
    shapeType: "dualsport",
    defaultFinish: "orange",
    availableFinishes: ["orange"],
    specs: [
      { label: "Engine", value: "398.7cc, Single-cyl, DOHC" },
      { label: "Power", value: "44 HP @ 8500 rpm" },
      { label: "Torque", value: "39 Nm @ 6500 rpm" },
      { label: "Weight", value: "128 kg (dry)" },
      { label: "Fuel capacity", value: "9 L" },
      { label: "Seat height", value: "890 mm" },
    ],
  },
  {
    id: "350-exc-f",
    name: "350 EXC-F",
    numeral: "350",
    tagline: "Ready to climb. Ready to conquer.",
    price: 1250000,
    priceFormatted: "₹12,50,000",
    power: "43 HP",
    torque: "44 Nm",
    weight: "111 kg",
    category: "Enduro",
    shapeType: "enduro",
    defaultFinish: "white",
    availableFinishes: ["white", "orange", "blue"],
    specs: [
      { label: "Engine", value: "350cc, Single-cyl, SOHC" },
      { label: "Power", value: "43 HP @ 9000 rpm" },
      { label: "Torque", value: "44 Nm @ 7000 rpm" },
      { label: "Weight", value: "111 kg (dry)" },
      { label: "Fuel capacity", value: "9.5 L" },
      { label: "Seat height", value: "955 mm" },
    ],
  },
  {
    id: "1390-super-duke-r",
    name: "1390 Super Duke R",
    numeral: "1390",
    tagline: "Ready to race. Ready to win.",
    price: 2400000,
    priceFormatted: "₹24,00,000",
    power: "190 HP",
    torque: "145 Nm",
    weight: "197 kg",
    category: "Naked",
    shapeType: "naked",
    defaultFinish: "orange",
    availableFinishes: ["orange", "stealth"],
    specs: [
      { label: "Engine", value: "1350cc, V-Twin, LC8" },
      { label: "Power", value: "190 HP @ 10,000 rpm" },
      { label: "Torque", value: "145 Nm @ 8000 rpm" },
      { label: "Weight", value: "197 kg (kerb)" },
      { label: "Fuel capacity", value: "17.5 L" },
      { label: "Seat height", value: "834 mm" },
    ],
  },
  {
    id: "1290-super-adventure-s",
    name: "1290 Super Adventure S",
    numeral: "1290",
    tagline: "Ready to ride. Ready to explore.",
    price: 2150000,
    priceFormatted: "₹21,50,000",
    power: "160 HP",
    torque: "138 Nm",
    weight: "229 kg",
    category: "Adventure",
    shapeType: "adventure",
    defaultFinish: "stealth",
    availableFinishes: ["stealth", "orange"],
    specs: [
      { label: "Engine", value: "1301cc, V-Twin, LC8" },
      { label: "Power", value: "160 HP @ 9000 rpm" },
      { label: "Torque", value: "138 Nm @ 6500 rpm" },
      { label: "Weight", value: "229 kg (kerb)" },
      { label: "Fuel capacity", value: "23 L" },
      { label: "Seat height", value: "849 mm" },
    ],
  },
];

export interface CapabilityDoor {
  id: string;
  name: string;
  line: string;
  systemIds: string[];
}

export const CAPABILITY_DOORS: CapabilityDoor[] = [
  {
    id: "adventure",
    name: "Adventure",
    line: "Leave the road whenever it suits you.",
    systemIds: ["390-enduro-r", "1290-super-adventure-s"],
  },
  {
    id: "naked",
    name: "Naked",
    line: "No fairing. Nothing between you and the torque.",
    systemIds: ["1390-super-duke-r"],
  },
  {
    id: "enduro",
    name: "Enduro",
    line: "Rocks, roots and mud, and light enough to enjoy them.",
    systemIds: ["350-exc-f", "390-enduro-r"],
  },
  {
    id: "street",
    name: "Street",
    line: "Weekday commute, weekend corners.",
    systemIds: ["rc-390"],
  },
  {
    id: "touring",
    name: "Touring",
    line: "Big tank, tall screen, all day in the saddle.",
    systemIds: ["1290-super-adventure-s"],
  },
];

export interface ShowcaseReel {
  id: string;
  tag: string;
  duration: string;
  title: string;
  place: string;
  story: string;
  systemId: string;
  matchType: "Filmed on" | "Closest match";
  mode: "neural" | "wireframe" | "plasma" | "horizon";
  palette: [string, string, string];
}

export const SHOWCASE_REELS: ShowcaseReel[] = [
  {
    id: "reel-1",
    tag: "Up close",
    duration: "0:17",
    title: "Super Duke, piece by piece",
    place: "atharva_outrider",
    story: "Walking around the 1390 LC8 beast before sunrise. Raw V-Twin thunder on an empty stretch.",
    systemId: "1390-super-duke-r",
    matchType: "Filmed on",
    mode: "wireframe",
    palette: ["#ff6600", "#111216", "#f7f5f2"],
  },
  {
    id: "reel-2",
    tag: "Burnout",
    duration: "0:14",
    title: "Upside down burnout",
    place: "Workshop yard",
    story: "Handstand on the bars while the rear tyre paints twin black rings across the tarmac.",
    systemId: "390-enduro-r",
    matchType: "Closest match",
    mode: "neural",
    palette: ["#ff6600", "#1c5ed6", "#0b0b0c"],
  },
  {
    id: "reel-3",
    tag: "Open road",
    duration: "0:18",
    title: "Grey sky, red helmet",
    place: "atharva_outrider",
    story: "Tucked behind the split LED face through monsoon mist. Pure corner-carving focus.",
    systemId: "rc-390",
    matchType: "Filmed on",
    mode: "plasma",
    palette: ["#ff6600", "#d94e00", "#18181b"],
  },
  {
    id: "reel-4",
    tag: "Wheelie",
    duration: "0:13",
    title: "One wheel will do",
    place: "Country lane",
    story: "It rolls past the fields, lifts the front and leaves it there. The last pass goes right by the lens.",
    systemId: "350-exc-f",
    matchType: "Closest match",
    mode: "horizon",
    palette: ["#ff6600", "#f7f5f2", "#0b0b0c"],
  },
];

export const OFFERS_ITEMS = [
  "FREE DELIVERY ON ORDERS OVER ₹50,000",
  "EASY EMI FROM ₹4,999 A MONTH",
  "100% GENUINE KTM PARTS",
  "NEW: 1390 SUPER DUKE R NOW AVAILABLE",
  "FREE 3 SERVICES ON EVERY NEW BIKE",
];
