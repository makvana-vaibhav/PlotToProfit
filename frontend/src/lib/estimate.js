import { round2, toIsoDate } from "./format.js";

// Quotations: the estimate a builder makes before a project starts.
// The saved totals come from the database (dbo.fnQuotationTotals); this file does the same sums
// in the browser, so the quotation form can show the result while the builder types.
//
//   Construction cost = Material + Labour + Contractor lines
//   Other expenses    = Other lines
//   Contingency       = (Construction + Other) x contingency % / 100
//   Total investment  = Land + Construction + Other + Contingency
//   Expected revenue  = every unit group: how many x expected price of each
//   Expected profit   = Revenue - Investment (below 0 is a loss)
//   Each unit's cost  = Investment x its area / the area of all planned units (like the real unit cost)

// The kinds of estimated cost, in the order they are shown, with a sensible measuring unit.
export const COST_CATEGORIES = [
  { key: "Material", label: "Material", plural: "Materials", hint: "Cement, steel, bricks, sand, tiles…", unit: "Bag" },
  { key: "Labour", label: "Labour", plural: "Labour", hint: "Masons, helpers, carpenters…", unit: "Man-day" },
  { key: "Contractor", label: "Contractor", plural: "Contractor charges", hint: "RCC, plumbing, electrical contracts…", unit: "Job" },
  { key: "Other", label: "Other", plural: "Other expenses", hint: "Approvals, legal, electricity connection, marketing…", unit: "" }
];

export const UNIT_TYPES = ["Row House", "Flat", "Shop"];

// The groups of the money bar on the quotation page (colours in styles.css, "Cost split bar").
export const ESTIMATE_GROUPS = [
  { key: "landPrice", name: "Land", className: "land" },
  { key: "constructionCost", name: "Construction", className: "est-construction" },
  { key: "otherCost", name: "Other expenses", className: "other" },
  { key: "contingency", name: "Contingency", className: "est-contingency" }
];

const number = (value) => Number(value) || 0;

// Quantity x rate, to the paisa (the database rounds the same way).
// An empty quantity means 1, e.g. a contract for a fixed price (it is saved as 1).
export const lineAmount = (line) => {
  const quantity = line.quantity === "" || line.quantity === null || line.quantity === undefined ? 1 : number(line.quantity);
  return round2(quantity * number(line.rate));
};

// The first and last unit number of a group, padded like the database pads them:
// at least two digits, or as many as the last number has. "A-", 1, 9 units -> A-01 and A-09.
export function unitRange(group) {
  const from = Math.max(0, Math.floor(number(group.fromNumber)));
  const count = Math.max(0, Math.floor(number(group.unitCount)));
  if (count === 0) return null;
  const last = from + count - 1;
  const width = Math.max(2, String(last).length);
  const name = (n) => (group.prefix || "").trim() + String(n).padStart(width, "0");
  return { first: name(from), last: name(last) };
}

// "A-01 to A-09", or just "S-01" for one unit.
export function rangeText(first, last) {
  if (!first) return "";
  return first === last ? first : `${first} to ${last}`;
}

// Every total of a quotation form (or of a saved quotation's lines), plus the estimate for
// each unit group. form: { landPrice, contingencyPercent, units: [...], items: [...] }.
export function estimate(form) {
  const byCategory = (key) => round2(form.items.filter((l) => l.category === key).reduce((t, l) => t + lineAmount(l), 0));
  const materialCost = byCategory("Material");
  const labourCost = byCategory("Labour");
  const contractorCost = byCategory("Contractor");
  const otherCost = byCategory("Other");
  const constructionCost = round2(materialCost + labourCost + contractorCost);
  const contingency = round2((constructionCost + otherCost) * number(form.contingencyPercent) / 100);
  const landPrice = number(form.landPrice);
  const totalInvestment = round2(landPrice + constructionCost + otherCost + contingency);

  const groups = form.units.map((g) => ({
    count: Math.max(0, Math.floor(number(g.unitCount))),
    area: number(g.areaSqFt),
    price: number(g.salePrice)
  }));
  const unitCount = groups.reduce((t, g) => t + g.count, 0);
  const totalAreaSqFt = round2(groups.reduce((t, g) => t + g.count * g.area, 0));
  const expectedRevenue = round2(groups.reduce((t, g) => t + g.count * g.price, 0));
  const expectedProfit = round2(expectedRevenue - totalInvestment);

  // Each unit's share of the whole investment, by its size
  const units = groups.map((g) => {
    const estimatedCost = totalAreaSqFt > 0 ? round2(totalInvestment * g.area / totalAreaSqFt) : 0;
    return { estimatedCost, estimatedProfit: round2(g.price - estimatedCost) };
  });

  return {
    landPrice, materialCost, labourCost, contractorCost, otherCost, constructionCost, contingency,
    totalInvestment, unitCount, totalAreaSqFt, expectedRevenue, expectedProfit, units
  };
}

// The day a quotation was last saved, in India's calendar (the API sends UTC times).
export const preparedOn = (q) => toIsoDate(new Date(q.updatedAt || q.createdAt));

// "Q-0007": the number printed on a quotation.
export const quotationNumber = (id) => "Q-" + String(id).padStart(4, "0");

// Profit as a share of the investment, e.g. "46.8%". Empty when nothing is invested yet.
export function returnOnInvestment(profit, investment) {
  if (!investment) return "";
  return (Math.round((profit / investment) * 1000) / 10).toLocaleString("en-IN") + "%";
}
