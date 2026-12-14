import { Link } from "react-router-dom";
import { BarChart3, Download, Printer } from "lucide-react";
import { get } from "../../lib/api.js";
import { downloadCsv } from "../../lib/csv.js";
import { useFilters } from "../../lib/filters.js";
import { num, plural, showDate, today } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import EmptyState from "../../components/EmptyState.jsx";
import Status from "../../components/Status.jsx";
import Tabs from "../../components/Tabs.jsx";

// The five reports (DOCS/04_Build_Plan.md section 5.4). Each one says:
//   path     - which API to call
//   filters  - which filters it uses: "project" (needProject = one project must be picked), "dates"
//   columns  - label, value(row), and type: "money" (₹ in the heading, added up in the total row),
//              "count" (added up), "date", or plain text. A column with keep: true is never added up.
const REPORTS = [
  {
    key: "project-cost", name: "Project cost", path: "/reports/project-cost", filters: ["project"],
    text: "What each project cost, split into land, materials, labour and other, and what it sold for.",
    columns: [
      { label: "Project", value: (r) => r.projectName },
      { label: "Land", value: (r) => r.landCost, type: "money" },
      { label: "Materials", value: (r) => r.materialCost, type: "money" },
      { label: "Labour", value: (r) => r.labourCost, type: "money" },
      { label: "Other", value: (r) => r.otherCost, type: "money" },
      { label: "Total cost", value: (r) => r.totalCost, type: "money" },
      { label: "Per sq ft", value: (r) => r.costPerSqFt, type: "money", keep: true },
      { label: "Sales value", value: (r) => r.salesValue, type: "money" },
      { label: "Received", value: (r) => r.received, type: "money" },
      { label: "Buyer dues", value: (r) => r.buyerDues, type: "money" },
      { label: "Profit", value: (r) => r.profit, type: "money" }
    ]
  },
  {
    key: "unit-cost", name: "Unit cost & profit", path: "/reports/unit-cost", filters: ["project"], needProject: true,
    text: "Every unit: its own costs, its share of the common costs, its total cost, sale price and profit.",
    columns: [
      { label: "Unit", value: (r) => r.unitNumber },
      { label: "Status", value: (r) => r.status },
      { label: "Area (sq ft)", value: (r) => r.areaSqFt, type: "count" },
      { label: "Land", value: (r) => r.landCost, type: "money" },
      { label: "Materials", value: (r) => r.materialCost, type: "money" },
      { label: "Labour", value: (r) => r.labourCost, type: "money" },
      { label: "Other", value: (r) => r.otherCost, type: "money" },
      { label: "Own costs", value: (r) => r.ownCost, type: "money" },
      { label: "Common share", value: (r) => r.commonShare, type: "money" },
      { label: "Total cost", value: (r) => r.totalCost, type: "money" },
      { label: "Sale price", value: (r) => r.salePrice, type: "money" },
      { label: "Profit", value: (r) => r.profit, type: "money" }
    ]
  },
  {
    key: "materials", name: "Materials bought", path: "/reports/materials", filters: ["project", "dates"],
    text: "How much of each material was bought, at what average rate, and for how much.",
    columns: [
      { label: "Material", value: (r) => r.materialName },
      { label: "Measured in", value: (r) => r.measureUnit },
      { label: "Purchases", value: (r) => r.purchaseCount, type: "count" },
      { label: "Quantity", value: (r) => r.totalQuantity, type: "count", keep: true },
      { label: "Average rate", value: (r) => r.averageRate, type: "money", keep: true },
      { label: "Amount", value: (r) => r.totalAmount, type: "money" },
      { label: "First bought", value: (r) => r.firstPurchase, type: "date" },
      { label: "Last bought", value: (r) => r.lastPurchase, type: "date" }
    ]
  },
  {
    key: "worker-dues", name: "Worker dues", path: "/reports/worker-dues", filters: ["dates"],
    text: "Days worked, earned and paid on the dates picked, and what each worker is owed now.",
    columns: [
      { label: "Worker", value: (r) => r.fullName },
      { label: "Skill", value: (r) => r.skill },
      { label: "Present", value: (r) => r.presentDays, type: "count" },
      { label: "Half days", value: (r) => r.halfDays, type: "count" },
      { label: "Absent", value: (r) => r.absentDays, type: "count" },
      { label: "Earned", value: (r) => r.earned, type: "money" },
      { label: "Advances", value: (r) => r.advances, type: "money" },
      { label: "Wages paid", value: (r) => r.wagesPaid, type: "money" },
      { label: "Balance now", value: (r) => r.balance, type: "money" }
    ]
  },
  {
    key: "buyer-dues", name: "Buyer dues", path: "/reports/buyer-dues", filters: ["project"],
    text: "Every sale with what the buyer has paid and still owes.",
    columns: [
      { label: "Unit", value: (r) => r.unitNumber },
      { label: "Project", value: (r) => r.projectName },
      { label: "Buyer", value: (r) => r.buyerName },
      { label: "Mobile", value: (r) => r.buyerPhone },
      { label: "Sale date", value: (r) => r.saleDate, type: "date" },
      { label: "Price", value: (r) => r.salePrice, type: "money" },
      { label: "Received", value: (r) => r.received, type: "money" },
      { label: "Balance", value: (r) => r.balance, type: "money" },
      { label: "Last payment", value: (r) => r.lastPaymentDate, type: "date" }
    ]
  }
];

const isNumber = (c) => c.type === "money" || c.type === "count";
const heading = (c) => c.label + (c.type === "money" ? " (₹)" : "");
const show = (c, value) => (value == null ? "—" : c.type === "date" ? showDate(value) : isNumber(c) ? num(value) : value);

// S17 Reports: pick a report and its filters; print it or export it to CSV (opens in Excel).
// The report and the filters are in the address, so a report can be linked (the dashboard links Buyer dues).
export default function Reports() {
  const [filters, setFilter] = useFilters({ report: "project-cost", projectId: "", from: "", to: "" });
  const report = REPORTS.find((r) => r.key === filters.report) || REPORTS[0];

  const { data: projects, error: projectsError } = useLoad(() => get("/projects"), []);
  // Unit cost needs one project: the one picked, or the first
  const projectId = filters.projectId || (report.needProject ? projects?.[0]?.projectId : "") || "";
  const ready = !report.needProject || projectId;

  // The rows come back with the report they belong to: while another report loads,
  // the old rows must not be drawn under the new report's columns.
  const { data, loading, error } = useLoad(
    () => (ready ? get(report.path, {
      projectId: report.filters.includes("project") ? projectId : "",
      from: report.filters.includes("dates") ? filters.from : "",
      to: report.filters.includes("dates") ? filters.to : ""
    }).then((list) => ({ key: report.key, rows: list })) : Promise.resolve(null)),
    [report.key, projectId, filters.from, filters.to, ready]
  );
  const rows = data?.key === report.key ? data.rows : null;
  const noProjects = report.needProject && projects?.length === 0;

  const projectName = projects?.find((p) => String(p.projectId) === String(projectId))?.projectName;
  const subtitle = [
    report.filters.includes("project") && (projectName || "All projects"),
    report.filters.includes("dates") && (filters.from || filters.to
      ? `${filters.from ? showDate(filters.from) : "the start"} to ${filters.to ? showDate(filters.to) : showDate(today())}`
      : "All dates")
  ].filter(Boolean).join(", ");

  function exportCsv() {
    const name = `${report.key}${projectName ? "-" + projectName.replace(/\W+/g, "-") : ""}-${today()}.csv`;
    downloadCsv(name, rows, report.columns.map((c) => ({ label: heading(c), value: (r) => c.value(r) ?? "" })));
  }

  return (
    <>
      <p className="print-only muted">PlotToProfit, printed {showDate(today())}</p>
      <div className="page-head">
        <div>
          <h1>{report.name}</h1>
          <span className="sub">{subtitle}</span>
        </div>
        <span className="spacer" />
        <button className="btn btn-light no-print" onClick={exportCsv} disabled={!rows?.length}><Download size={16} aria-hidden="true" />Export CSV</button>
        <button className="btn btn-light no-print" onClick={() => window.print()} disabled={!rows?.length}><Printer size={16} aria-hidden="true" />Print</button>
      </div>

      <Tabs tabs={REPORTS.map((r) => r.name)} value={report.name}
        onChange={(name) => setFilter("report", REPORTS.find((r) => r.name === name).key)} />
      <p className="muted no-print" style={{ marginTop: -6 }}>{report.text}</p>

      <div className="toolbar">
        {report.filters.includes("project") && (
          <label>Project
            <select name="projectId" value={projectId} onChange={(e) => setFilter("projectId", e.target.value)}>
              {!report.needProject && <option value="">All projects</option>}
              {projects?.map((p) => <option key={p.projectId} value={p.projectId}>{p.projectName}</option>)}
            </select>
          </label>
        )}
        {report.filters.includes("dates") && (
          <>
            <label>From
              <input type="date" name="from" value={filters.from} max={filters.to || today()} onChange={(e) => setFilter("from", e.target.value)} />
            </label>
            <label>To
              <input type="date" name="to" value={filters.to} min={filters.from || undefined} max={today()} onChange={(e) => setFilter("to", e.target.value)} />
            </label>
          </>
        )}
      </div>

      {noProjects ? (
        <div className="card">
          <EmptyState icon={BarChart3} title="No projects yet" text="This report needs a project with units."
            action={<Link to="/builder/projects?add=1" className="btn">Add project</Link>} />
        </div>
      ) : !rows ? <Status loading={(loading || !projects) && !projectsError} error={error || projectsError} /> : (
        <div className="table-wrap">
          <table>
            <thead><tr>{report.columns.map((c) => <th key={c.label} className={isNumber(c) ? "right" : ""}>{heading(c)}</th>)}</tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={report.columns.length} className="empty">Nothing to show for these filters.</td></tr>}
              {rows.map((r, i) => (
                <tr key={i}>
                  {report.columns.map((c, j) => (
                    <td key={c.label} className={(isNumber(c) ? "right" : c.type === "date" ? "nowrap" : "") + (c.label === "Profit" && c.value(r) < 0 ? " red-text" : "")}>
                      {j === 0 ? <b>{show(c, c.value(r))}</b> : show(c, c.value(r))}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.length > 1 && (
                <tr className="total">
                  {report.columns.map((c, j) => (
                    <td key={c.label} className={isNumber(c) ? "right" : ""}>
                      {j === 0 ? `Total, ${plural(rows.length, "row")}` : isNumber(c) && !c.keep ? num(rows.reduce((t, r) => t + (c.value(r) || 0), 0)) : ""}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
