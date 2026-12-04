// Clay World layout & locked Production Design Bible v2.0 palette (calibrated against Gold References).

export const LAYOUT = 1.15;
export const L = (x, z) => [x * LAYOUT, z * LAYOUT];
export const S = (d) => d * LAYOUT;

export const H = S(8.15); // half-size of the clay table island (generous right flank for Stretch's Trail!)
export const ROLL = 0.85; // rounded Play-Doh cushion edge radius

export const PALETTE = {
  // 60% Earth & Clay Backdrop Neutrals
  clayBg: "#ead7b8",
  clayBgDeep: "#d9c099",
  clayEdge: "#cbb086",
  pathBrown: "#92623d",
  pathBrownDark: "#764d2e",
  skyBlue: "#5b9ad1",
  skyFog: "#f2e2ca",
  cloudWhite: "#fbf6ec",
  sunOrange: "#f28e2b",
  woodTan: "#c28750",
  woodDark: "#7b4e2d",
  creamEye: "#f6f1e4",
  pupilBlack: "#1f1d1b",

  // 30% Locked Character Primaries (calibrated directly against locked Gold Character Sheets)
  squish: "#f0d442", // Bright matte lemon-sunny yellow
  smoosh: "#bc5840", // Warm earthy matte terracotta brick-clay (smoosh_v2b_01_gold_reference.jpg)
  plink: "#3a7bc8", // Deep matte cerulean cobalt clay (plink_v2_01_front.png)
  stretch: "#69ae58", // Fresh matte leaf green

  // 10% Rainbow Hill & Accents (rich, vibrant stop-motion clay pigments matched to GOLD_REFERENCE_panorama.jpg!)
  rainbow: [
    "#e24338", // Vivid Cherry Red (outer)
    "#f28824", // Warm Tangerine Orange
    "#f4ce2c", // Sunny Golden Yellow
    "#57a03e", // Lush Meadow Green
    "#327ad0", // Vibrant Cobalt Blue
    "#7b469c", // Rich Royal Purple (inner)
  ],
  pondBlue: "#3e8ce0",
  pondRipple: "#8ec4f2",
  flowerCoral: "#ef6c64",
  flowerPink: "#f08ea4",
  flowerYellow: "#f8ce42",
  flowerOrange: "#f28a2e",
  goldKnob: "#f2b840",
};

export const LOCATIONS = {
  center: { x: 0, z: S(0.35), label: "Meeting Circle" },
  rainbowHill: { x: 0, z: S(-4.95), label: "Rainbow Hill" },
  squishDome: { x: S(-1.45), z: S(-0.82), label: "Squish's Dome" },
  plinkTeardrop: { x: S(1.45), z: S(-0.82), label: "Plink's Teardrop" },
  smooshSlab: { x: S(-5.25), z: S(0.45), label: "Smoosh's Slab" },
  stretchTower: { x: S(4.55), z: S(2.15), label: "Stretch's Tower" },
  wigglyForest: { x: S(-4.95), z: S(-3.65), label: "Wiggly Forest" },
  squishYard: { x: S(4.75), z: S(-3.65), label: "Squish Yard" },
  bounceField: { x: S(-4.45), z: S(3.75), label: "Bounce Field" },
  smooshFlat: { x: 0, z: S(5.05), label: "Smoosh's Flat" },
  thePond: { x: S(4.35), z: S(4.25), label: "The Pond" },
  stretchTrail: { x: S(5.85), z: S(-0.35), label: "Stretch's Trail" },
};

// Positioned cleanly in open clearings OFF every brown clay road, spoke, stepping stone, and flower!
export const CHARACTER_HOMES = {
  squish: { x: S(-0.98), z: S(2.62) },
  smoosh: { x: S(-2.65), z: S(4.78) },
  plink: { x: S(2.48), z: S(1.02) },
  stretch: { x: S(1.22), z: S(2.68) },
};
