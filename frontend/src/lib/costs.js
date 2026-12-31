// What a project cost, in the four groups of the cost split, added up from its own entries.
// The builder gets this from /reports/project-cost. The accountant may not open that report
// (it has the profit in it), so for them the same sum is made here.
export function projectCosts({ project, purchases, expenses, attendance }) {
  const sum = (list, pick) => list.reduce((total, row) => total + (pick(row) || 0), 0);
  const landCharges = sum(expenses.filter((e) => e.category === "Land Charges"), (e) => e.amount);
  const cost = {
    landCost: (project.landCost || 0) + landCharges,
    materialCost: sum(purchases, (p) => p.amount),     // a purchase without a rate counts as 0
    labourCost: sum(attendance, (a) => a.wageEarned),  // wages earned, never the payments
    otherCost: sum(expenses, (e) => e.amount) - landCharges
  };
  const totalCost = cost.landCost + cost.materialCost + cost.labourCost + cost.otherCost;
  return { ...cost, totalCost, costPerSqFt: project.totalAreaSqFt ? totalCost / project.totalAreaSqFt : null };
}

// The profit counts only what was spent so far, so until a project is Completed it looks too high.
// These say that wherever the figure is shown: its name for one or more projects (done = its name
// once they are all Completed), and the note under it.
export const stillBuilding = (project) => project.status !== "Completed";
export const profitName = (projects, done = "Profit") => (projects.some(stillBuilding) ? "Profit so far" : done);
export const SO_FAR_NOTE = "sale price − cost so far; it falls as you build";
