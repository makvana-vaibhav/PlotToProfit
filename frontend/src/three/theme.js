// The colours of the two looks, used by the 3D scene and by the SVG drawings.
//
// "paper": an architect's card model on a drafting table, in the warm paper colours of the app.
// "print": a blueprint (cyanotype), white lines on Prussian blue.
// The unit colours are the ones of the unit wall in styles.css.

export const PAPER = {
  table: "#e8e3d9",     // the drafting table behind the model
  grid: "#d9d2c5",
  board: "#f4f1ea",     // the thick card the model stands on
  plot: "#efece3",
  road: "#cfc9bd",
  mark: "#fbf9f3",      // road marking, kerb, paths
  card: "#fffdf7",      // slabs, balconies, roof
  core: "#ece6da",      // stairs and lift
  glass: "#aab8c0",
  frame: "#8f7a5c",     // bamboo scaffolding
  tree: "#b7c0a0",
  trunk: "#a08a6c",
  tank: "#4a5160",
  ink: "#1f2633",
  plan: "#bcd0e8",      // not built yet: a wash of blueprint blue
  fresh: "#e3a084",     // a unit that was just added in the layout form
  Available: "#fbf8f0",
  Booked: "#e8b04b",
  Sold: "#a44a2a",
};

export const PRINT = {
  table: "#133a63",
  grid: "#21507f",
  board: "#16406c",
  plot: "#184572",
  road: "#143b64",
  mark: "#2c5c8d",
  card: "#1c4b7b",
  core: "#1a4673",
  glass: "#356a9c",
  frame: "#1c4b7b",
  tree: "#1b4a78",
  trunk: "#1b4a78",
  tank: "#1b4a78",
  ink: "#eef5fc",
  plan: "#255a8c",
  fresh: "#4f86b8",
  Available: "#1c4b7b",
  Booked: "#977a3c",
  Sold: "#8f4a38",
};

export const STATUSES = ["Available", "Booked", "Sold"];
export const NOTE = "Drawn from your unit list, for illustration. Not an approved plan.";
