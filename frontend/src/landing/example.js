// The made-up project the whole landing page talks about. Every figure on the page is worked out here
// with the app's own rules (DOCS/06_Rebuild_Plan.md, sections 3 and 4), so they always agree with each other.
//
//   Land cost of the project = (price + charges) × area used ÷ land area
//   Unit cost = its own costs + its share of its building's costs + its share of the project's costs,
//               both shares by size (sq ft)

import { unitNumber } from "../lib/building.js";
import { round2 } from "../lib/format.js";

export const LAND = { landName: "Kalawad Road land", areaSqYd: 4000, price: 43480000, otherCharges: 2500000 };
export const PROJECT = { projectId: 1, projectName: "Shivam Heights", landAreaUsedSqYd: 1400 };

export const landCost = (sqYd) => ((LAND.price + LAND.otherCharges) * sqYd) / LAND.areaSqYd;

// ---------- The two buildings, floor by floor (the first line is the ground floor) ----------

const shop = { unitType: "Shop", configuration: null, areaSqFt: 330, askingPrice: 1500000 };
const flat = (configuration, areaSqFt, askingPrice) => ({ unitType: "Flat", configuration, areaSqFt, askingPrice });
const twoBhk = flat("2BHK", 950, 3400000), threeBhk = flat("3BHK", 1250, 4600000), fourBhk = flat("4BHK", 1900, 6900000);
const bigThreeBhk = flat("3BHK", 1500, 5400000);

export const BLOCKS = [
  {
    buildingId: 1, projectId: 1, buildingName: "Block A", buildingType: "Residential Block", floorCount: 7, floorsBuilt: 7, status: "Completed",
    floors: [[5, shop], [4, twoBhk], [4, twoBhk], [3, threeBhk], [3, threeBhk], [2, fourBhk], [2, fourBhk]],
  },
  {
    buildingId: 2, projectId: 1, buildingName: "Block B", buildingType: "Residential Block", floorCount: 7, floorsBuilt: 3, status: "Under Construction",
    floors: [null, [2, bigThreeBhk], [2, bigThreeBhk], [2, bigThreeBhk], [2, bigThreeBhk], [2, bigThreeBhk], [2, bigThreeBhk]], // null: parking
  },
];

// The units of a block from its floors: "Block A", floor 3, third flat -> A-303
export function unitsOf(block) {
  const prefix = block.buildingName.slice(-1) + "-";
  return block.floors.flatMap((line, floorNumber) => (!line ? [] : Array.from({ length: line[0] }, (_, i) => ({
    ...line[1], unitId: prefix + floorNumber + i, unitNumber: unitNumber(prefix, floorNumber, i + 1), floorNumber, buildingId: block.buildingId,
  }))));
}

const area = (units) => units.reduce((total, u) => total + u.areaSqFt, 0);
export const BLOCK_AREA = Object.fromEntries(BLOCKS.map((b) => [b.buildingId, area(unitsOf(b))]));
export const PROJECT_AREA = BLOCK_AREA[1] + BLOCK_AREA[2];

// ---------- What was spent, and on what ----------

const SPENT = {
  project: { land: landCost(PROJECT.landAreaUsedSqYd), materials: 52514000, labour: 19481000, other: 13552000 },
  1: { materials: 3896000, other: 1948000 },   // Block A alone: its lift, pump and entrance
  2: { materials: 2160000, other: 540000 },    // Block B alone
  units: { "A-302": 150000, "A-203": 60000, "A-001": 35000 }, // materials for one unit alone
};
const all = (costs) => Object.values(costs).reduce((total, amount) => total + amount, 0);

export function unitCost(unit) {
  const ofBlock = unit.areaSqFt / BLOCK_AREA[unit.buildingId], ofProject = unit.areaSqFt / PROJECT_AREA;
  const block = SPENT[unit.buildingId], own = SPENT.units[unit.unitNumber] || 0;
  return {
    own,
    blockShare: round2(all(block) * ofBlock),
    projectShare: round2(all(SPENT.project) * ofProject),
    landCost: round2(SPENT.project.land * ofProject),
    materialCost: round2(SPENT.project.materials * ofProject + block.materials * ofBlock + own),
    labourCost: round2(SPENT.project.labour * ofProject),
    otherCost: round2(SPENT.project.other * ofProject + block.other * ofBlock),
    totalCost: round2(own + all(block) * ofBlock + all(SPENT.project) * ofProject),
  };
}

// ---------- What was sold ----------

const PRICES = { "A-302": 4500000, "A-203": 3350000, "A-001": 1400000 }; // the others sold at their asking price
const SOLD = ["A-001", "A-002", "A-004", "A-101", "A-103", "A-104", "A-203", "A-204", "A-301", "A-302", "A-402", "A-403", "A-502", "A-601"];
const BOOKED = ["A-005", "A-102", "A-201", "A-303", "A-501", "B-101", "B-202"];

export const UNITS = BLOCKS.flatMap(unitsOf).map((unit) => {
  const status = SOLD.includes(unit.unitNumber) ? "Sold" : BOOKED.includes(unit.unitNumber) ? "Booked" : "Available";
  const { totalCost } = unitCost(unit);
  const salePrice = status === "Available" ? null : PRICES[unit.unitNumber] || unit.askingPrice;
  return { ...unit, status, totalCost, salePrice, profit: salePrice === null ? null : round2(salePrice - totalCost) };
});
export const unitCalled = (number) => UNITS.find((u) => u.unitNumber === number);

// The one flat the scroll story follows
export const FLAT = { ...unitCalled("A-302"), ...unitCost(unitCalled("A-302")), received: 3000000 };
