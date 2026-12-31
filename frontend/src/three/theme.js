// The colours of the two looks, used by the 3D scene (the SVG drawings take the same ones from three.css).
//
// "paper": a card-and-glass model on a studio table, in cool white daylight.
// "print": a blueprint (cyanotype), white lines on deep blue.
// In both, a sold unit is cobalt and a booked one is marigold, as everywhere in the app (styles.css).

export const PAPER = {
  table: "#f3f5f9",     // the studio table: the same as the page (--paper), so the picture has no edge
  grid: "#dde4ef",
  board: "#ffffff",     // the base the model stands on
  plot: "#e4e9f1",
  lawn: "#cfdcd3",
  road: "#b9c2d0",
  mark: "#ffffff",      // road marking, kerb, paths
  card: "#ffffff",      // slabs, balconies, roof
  roof: "#e9edf3",
  core: "#d7dde7",      // stairs and lift
  glass: "#3d5578",
  rail: "#cfdcec",      // frosted glass of a balcony
  frame: "#c79a5b",     // bamboo scaffolding
  tree: "#a3bcab",
  trunk: "#7d889b",
  wood: "#9a7550",      // front doors
  tank: "#24324e",
  solar: "#1b2c52",     // solar panels on the roof
  car: "#f7f9fc",
  ink: "#0f1e3d",
  rule: "#55617a",
  plan: "#dfe7fb",      // not built yet: a wash of cobalt
  fresh: "#a9bdf5",     // a unit that was just added in the layout form
  Available: "#f3f5f9",
  Booked: "#fdbf45",
  Sold: "#1f4bd8",
};

export const PRINT = {
  table: "#0d2a5c",     // --print
  grid: "#1c4180",
  board: "#0e2d62",
  plot: "#103168",
  lawn: "#12356d",
  road: "#0c2756",
  mark: "#24498a",
  card: "#11346e",
  roof: "#0f3068",
  core: "#0f3068",
  glass: "#1b4588",
  rail: "#163c7b",
  frame: "#163c7b",
  tree: "#0f3068",
  trunk: "#0f3068",
  wood: "#163c7b",
  tank: "#163c7b",
  solar: "#1b4588",
  car: "#11346e",
  ink: "#eaf1ff",       // --print-ink
  rule: "#8fb0ea",      // the measurement lines
  plan: "#1b4588",
  fresh: "#3a66c4",
  Available: "#11346e",
  Booked: "#b98a35",
  Sold: "#2a5cf0",
};

export const STATUSES = ["Available", "Booked", "Sold"];
export const NOTE = "Drawn from your unit list, for illustration. Not an approved plan.";
