// The layout of a building, worked out as plain data. There is no React in this file, so every rule
// here can be read and checked on its own. The screen is pages/builder/LayoutBuilder.jsx.
//
// Floors that are the same are kept together as one "band":
//
//   [ { from: 0, to: 0, rows: [ 4 shops ] },            the ground floor
//     { from: 1, to: 7, rows: [ 2 flats, 2 flats ] } ]  floors 1 to 7, all the same
//
// The bands are in order and cover every floor. A row is one kind of unit on EACH floor of its band,
// kept as the text that was typed: { count: "2", unitType: "Flat", configuration: "3BHK", areaSqFt: "1400", askingPrice: "" }

export const BOTH = "Commercial + Residential";   // shops or offices below, flats above: a type of project and of building
export const BUILDING_TYPES = ["Residential Block", "Commercial Block", BOTH, "Row Houses"];
export const BUILDING_STATUSES = ["Planned", "Under Construction", "Completed"];
export const UNIT_TYPES = ["Flat", "Shop", "Office", "Row House"];

export const MAX_FLOORS = 200;    // the same limits as the API
const MAX_UNITS = 500;     // in one save
const MAX_PER_FLOOR = 99;         // the place on a floor has 2 digits: A-101 to A-199

// Offered while typing the configuration; any other words are fine too.
export const CONFIGURATIONS = {
  Flat: ["1RK", "1BHK", "2BHK", "3BHK", "4BHK", "Penthouse"],
  "Row House": ["2BHK", "3BHK", "4BHK", "Duplex"],
  Shop: ["Corner shop", "Showroom"],
  Office: ["Cabin", "Open office"]
};

// A usual size to start from, so a new row already makes sense and only needs changing.
const USUAL = {
  Flat: { configuration: "2BHK", areaSqFt: "1000" },
  "Row House": { configuration: "3BHK", areaSqFt: "1200" },
  Shop: { configuration: "", areaSqFt: "300" },
  Office: { configuration: "", areaSqFt: "500" }
};

export function newRow(unitType, count = "1") {
  return { count: String(count), unitType, ...USUAL[unitType], askingPrice: "" };
}

// Changing "Flat" to "Shop" also changes the size, unless a size of one's own was typed.
export function changeKind(row, unitType) {
  const usual = USUAL[row.unitType];
  return {
    ...row, unitType,
    configuration: USUAL[unitType].configuration,
    areaSqFt: row.areaSqFt === usual.areaSqFt || row.areaSqFt === "" ? USUAL[unitType].areaSqFt : row.areaSqFt
  };
}

// ---------- Commercial and residential ----------

// Shops and offices are commercial; flats and row houses are residential.
export const partOf = (unit) => (unit.unitType === "Shop" || unit.unitType === "Office" ? "Commercial" : "Residential");

// The units in their two parts: [{ name: "Commercial", units }, { name: "Residential", units }].
// Empty when they are all of one part, because then there is nothing to compare.
export function splitParts(units) {
  const parts = ["Commercial", "Residential"].map((name) => ({ name, units: units.filter((u) => partOf(u) === name) }));
  return parts.every((p) => p.units.length > 0) ? parts : [];
}

// ---------- Quick starts ----------

// The usual ways a building is laid out. make(floorCount) gives the bands.
const everyFloor = (rows) => (floors) => [{ from: 0, to: floors - 1, rows }];
// One floor for each of `below`, from the ground up, and `above` on all the others. In a low building the
// floors just under `above` are left out, so there is always one floor of it (unless there is only a ground floor).
const stacked = (below, above) => (floors) => {
  const low = below.slice(0, Math.max(1, floors - 1)).map((rows, i) => ({ from: i, to: i, rows }));
  return joinSame(floors > low.length ? [...low, { from: low.length, to: floors - 1, rows: above }] : low);
};
const groundAndAbove = (ground, above) => stacked([ground], above);

export const QUICK_STARTS = {
  "Residential Block": [
    { name: "Same on every floor", text: "Flats from the ground up", make: everyFloor([newRow("Flat", 4)]) },
    { name: "Shops on the ground floor, flats above", text: "Shops facing the road", make: groundAndAbove([newRow("Shop", 4)], [newRow("Flat", 4)]) },
    { name: "Parking on the ground floor, flats above", text: "Nothing to sell on the ground", make: groundAndAbove([], [newRow("Flat", 4)]) }
  ],
  "Commercial Block": [
    { name: "Shops on every floor", text: "A shopping complex", make: everyFloor([newRow("Shop", 6)]) },
    { name: "Shops on the ground floor, offices above", text: "Shops facing the road", make: groundAndAbove([newRow("Shop", 6)], [newRow("Office", 4)]) },
    { name: "Offices on every floor", text: "An office building", make: everyFloor([newRow("Office", 4)]) }
  ],
  [BOTH]: [
    { name: "Shops on the ground floor, flats above", text: "Shops facing the road", make: groundAndAbove([newRow("Shop", 6)], [newRow("Flat", 4)]) },
    { name: "Shops, then offices, then flats", text: "One floor of offices in between", make: stacked([[newRow("Shop", 6)], [newRow("Office", 4)]], [newRow("Flat", 4)]) },
    { name: "Two floors of shops, flats above", text: "A small market with homes on top", make: stacked([[newRow("Shop", 6)], [newRow("Shop", 6)]], [newRow("Flat", 4)]) }
  ]
};

// ---------- Changing the bands ----------

// The bands for a building of this many floors: a taller one repeats its top band, a shorter one is cut.
export function fitFloors(bands, floorCount) {
  const top = floorCount - 1;
  const kept = bands.filter((b) => b.from <= top).map((b) => ({ ...b, to: Math.min(b.to, top) }));
  kept[kept.length - 1].to = top;
  return kept;
}

// Cuts the bands so that floors from..to stand on their own and can be changed without touching the others.
//   floors 1 to 7, split at 4 to 4  ->  1 to 3, 4, 5 to 7
export function splitFloors(bands, from, to) {
  return bands.flatMap((b) => {
    if (b.to < from || b.from > to) return [b];                             // not touched
    const parts = [];
    if (b.from < from) parts.push({ ...b, to: from - 1 });                  // the floors below the cut
    parts.push({ ...b, from: Math.max(from, b.from), to: Math.min(to, b.to) });
    if (b.to > to) parts.push({ ...b, from: to + 1 });                      // the floors above it
    return parts;
  });
}

// Puts these rows on floors from..to. Neighbouring floors that end up the same become one band again.
export function copyToFloors(bands, rows, from, to) {
  return joinSame(splitFloors(bands, from, to).map((b) => (b.from >= from && b.to <= to ? { ...b, rows } : b)));
}

function joinSame(bands) {
  const joined = [];
  for (const band of bands) {
    const below = joined[joined.length - 1];
    if (below && JSON.stringify(below.rows) === JSON.stringify(band.rows)) below.to = band.to;
    else joined.push({ ...band });
  }
  return joined;
}

// Changes the rows of one band. An empty list clears its floors.
export function setBandRows(bands, band, rows) {
  return bands.map((b) => (b.from === band.from ? { ...b, rows } : b));
}

// "Ground floor", "Floor 4" or "Floors 1 to 7"
export function bandName(band) {
  if (band.from !== band.to) return band.from === 0 ? `Ground to floor ${band.to}` : `Floors ${band.from} to ${band.to}`;
  return band.from === 0 ? "Ground floor" : "Floor " + band.from;
}

// ---------- Numbers ----------

// What the unit numbers of a building start with: "Block A" -> "A-", "Tower 2" -> "2-", "Shivam Heights" -> "SH-"
export function prefixFor(buildingName) {
  const name = buildingName.trim().replace(/^(block|tower|wing|building)\s+/i, "");
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const short = words.length === 1 && name.length <= 4 ? name : words.map((w) => w[0]).join("");
  return short.toUpperCase() + "-";
}

// Floor 2, place 3 -> "A-203"; the ground floor's first -> "A-001"; floor 15 -> "A-1502"
export function unitNumber(prefix, floor, place) {
  return prefix + floor + String(place).padStart(2, "0");
}

// What the numbers of an existing building start with, read from its units: "A-203" on floor 2 -> "A-", "RH-07" -> "RH-"
export function prefixOf(building, units) {
  const unit = units[0];
  if (!unit) return building.buildingType === "Row Houses" ? "RH-" : prefixFor(building.buildingName);
  if (unit.floorNumber == null) return unit.unitNumber.replace(/\d+$/, "");
  return unit.unitNumber.replace(new RegExp(unit.floorNumber + "\\d\\d$"), "");
}

// The next free name for a building: "Block A", then "Block B"… and "Row Houses", "Row Houses 2"…
export function nextBuildingName(type, buildings) {
  const taken = buildings.map((b) => b.buildingName.toLowerCase());
  const names = type === "Row Houses"
    ? ["Row Houses", ...Array.from({ length: 50 }, (_, i) => `Row Houses ${i + 2}`)]
    : Array.from({ length: 26 }, (_, i) => "Block " + String.fromCharCode(65 + i));
  return names.find((n) => !taken.includes(n.toLowerCase())) || "";
}

// The first free number after the ones already used: RH-01 to RH-20 are there -> 21
export function nextHouseNumber(prefix, existing) {
  const used = existing
    .filter((u) => u.unitNumber.toLowerCase().startsWith(prefix.toLowerCase()))
    .map((u) => Number(u.unitNumber.slice(prefix.length)))
    .filter(Number.isInteger);
  return used.length ? Math.max(...used) + 1 : 1;
}

// ---------- From the layout to the list of units ----------

// Checks one row. Returns null, or { text, field }: what to fix, and which box to put the cursor in.
function rowProblem(row, where, id) {
  const count = Number(row.count);
  if (!Number.isInteger(count) || count < 1) return { text: `${where}: enter how many.`, field: id + "-count" };
  if (!(Number(row.areaSqFt) > 0)) return { text: `${where}: enter the area of each ${row.unitType.toLowerCase()}.`, field: id + "-area" };
  if (row.askingPrice !== "" && !(Number(row.askingPrice) >= 0)) return { text: `${where}: the asking price must be a number.`, field: id + "-price" };
  return null;
}

const toUnit = (row, number, floorNumber) => ({
  unitNumber: number, unitType: row.unitType, configuration: row.configuration.trim() || null, floorNumber,
  areaSqFt: Number(row.areaSqFt), askingPrice: row.askingPrice === "" ? null : Number(row.askingPrice)
});

const tooMany = (count) => (count > MAX_UNITS
  ? { text: `That makes ${count} units. Save up to ${MAX_UNITS} at a time: split it into two buildings, or add the rest after saving.` } : null);

// All the units of a building with floors, numbered floor by floor: { units, problem }.
// existing = the units already in this building; their numbers are left out, so new flats on floor 2
// go on from A-203 when A-201 and A-202 are there.
export function floorUnits({ bands, prefix, existing = [] }) {
  const used = new Set(existing.map((u) => u.unitNumber.toLowerCase()));
  const units = [];
  for (const band of bands) {
    for (const [i, row] of band.rows.entries()) {
      const problem = rowProblem(row, bandName(band), `f${band.from}-${i}`);
      if (problem) return { units: [], problem };
    }
    for (let floor = band.from; floor <= band.to; floor++) {
      let place = 1;
      for (const row of band.rows) {
        for (let k = 0; k < Number(row.count); k++, place++) {
          while (used.has(unitNumber(prefix, floor, place).toLowerCase())) place++;
          if (place > MAX_PER_FLOOR)
            return { units: [], problem: { text: `${bandName(band)}: a floor can have up to ${MAX_PER_FLOOR} units.`, field: `f${band.from}-0-count` } };
          units.push(toUnit(row, unitNumber(prefix, floor, place), floor));
        }
      }
    }
  }
  return { units, problem: tooMany(units.length) };
}

// Row houses stand side by side, so they have no floor: RH-01, RH-02… from the first number.
export function rowHouseUnits({ rows, prefix, startNumber }) {
  const first = Number(startNumber);
  if (startNumber === "" || !Number.isInteger(first) || first < 0)
    return { units: [], problem: { text: "Enter the number of the first house, for example 1.", field: "startNumber" } };
  for (const [i, row] of rows.entries()) {
    const problem = rowProblem(row, rows.length > 1 ? `Line ${i + 1}` : "Row houses", `h-${i}`);
    if (problem) return { units: [], problem };
  }
  const total = rows.reduce((t, r) => t + Number(r.count), 0);
  if (total > MAX_UNITS) return { units: [], problem: tooMany(total) };

  const digits = Math.max(2, String(first + total - 1).length); // RH-01…RH-20, or RH-001…RH-120
  const units = [];
  let n = first;
  for (const row of rows) {
    for (let k = 0; k < Number(row.count); k++, n++) units.push(toUnit(row, prefix + String(n).padStart(digits, "0"), null));
  }
  return { units, problem: null };
}

// The new numbers that another unit of the project already has (small and capital letters count as the same).
export function clashingNumbers(units, existing) {
  const used = new Set(existing.map((u) => u.unitNumber.toLowerCase()));
  return units.map((u) => u.unitNumber).filter((n) => used.has(n.toLowerCase()));
}

// Adds the units up for the summary: how many of each kind, the total area and the total asking price.
export function summarise(units) {
  const kinds = new Map();
  let area = 0, price = 0;
  for (const u of units) {
    const key = `${u.configuration || ""}|${u.unitType}|${u.areaSqFt}`;
    const kind = kinds.get(key) || { key, unitType: u.unitType, configuration: u.configuration, areaSqFt: u.areaSqFt, count: 0 };
    kind.count++;
    kinds.set(key, kind);
    area += u.areaSqFt;
    price += u.askingPrice || 0;
  }
  return { count: units.length, kinds: [...kinds.values()], areaSqFt: area, askingTotal: price };
}

// The units of a building grouped by floor, ground floor first; row houses (no floor) are one group.
export function groupByFloor(units) {
  const floors = new Map();
  for (const u of units) {
    if (!floors.has(u.floorNumber)) floors.set(u.floorNumber, []);
    floors.get(u.floorNumber).push(u);
  }
  return [...floors.entries()].sort(([a], [b]) => (a ?? -1) - (b ?? -1)).map(([floor, list]) => ({ floor, units: list }));
}
