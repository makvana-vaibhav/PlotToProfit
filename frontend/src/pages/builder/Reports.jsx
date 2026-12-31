import { Link } from "react-router-dom";
import { BarChart3, Download, Printer } from "lucide-react";
import { get } from "../../lib/api.js";
import { profitName, SO_FAR_NOTE } from "../../lib/costs.js";
import { downloadCsv } from "../../lib/csv.js";
import { useFilters } from "../../lib/filters.js";
import { num, plural, showDate, tidy, today } from "../../lib/format.js";
import { isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import CashStatement, { CASH_LINES } from "../../components/CashStatement.jsx";
import { COST_GROUPS } from "../../components/CostSplit.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import PartSplit from "../../components/PartSplit.jsx";
import RankBars from "../../components/RankBars.jsx";
import Status from "../../components/Status.jsx";
import Tabs from "../../components/Tabs.jsx";

// The reports. Each one says:
//   path     - which API to call
//   builderOnly - has the profit in it, so an accountant doesn't get it
//   filters  - which filters it uses: "project" (needProject = one project must be picked), "dates"
//   columns  - label, value(row), and type: "money" (₹ in the heading, added up in the total row),
//              "count" (added up), "date", or plain text. A column with keep: true is never added up.
//   chart    - (optional) shown above the table: the main figure of each row as bars, or a short summary
const REPORTS = [
  {
    key: "project-cost", name: "Project cost", builderOnly: true, path: "/reports/project-cost", filters: ["project"],
    text: "What each project cost, split into land, materials, labour and other, and what it sold for.",
    chart: (rows) => <CostBars rows={rows} />,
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
    key: "unit-cost", name: "Unit cost & profit", builderOnly: true, path: "/reports/unit-cost", filters: ["project"], needProject: true,
    text: "Every unit: its own costs, its share of its building and of the project, its total cost, sale price and profit.",
    chart: (rows, profitHeading) => <PartSplit units={rows} profitLabel={profitHeading} />,
    columns: [
      { label: "Unit", value: (r) => r.unitNumber },
      { label: "Building", value: (r) => r.buildingName },
      { label: "Status", value: (r) => r.status },
      { label: "Area (sq ft)", value: (r) => r.areaSqFt, type: "count" },
      { label: "Land", value: (r) => r.landCost, type: "money" },
      { label: "Materials", value: (r) => r.materialCost, type: "money" },
      { label: "Labour", value: (r) => r.labourCost, type: "money" },
      { label: "Other", value: (r) => r.otherCost, type: "money" },
      { label: "Own costs", value: (r) => r.ownCost, type: "money" },
      { label: "Building share", value: (r) => r.buildingShare, type: "money" },
      { label: "Project share", value: (r) => r.commonShare, type: "money" },
      { label: "Total cost", value: (r) => r.totalCost, type: "money" },
      { label: "Sale price", value: (r) => r.salePrice, type: "money" },
      { label: "Profit", value: (r) => r.profit, type: "money" }
    ]
  },
  {
    key: "materials", name: "Materials bought", path: "/reports/materials", filters: ["project", "dates"],
    text: "How much of each material was bought, at what average rate, and for how much.",
    chart: (rows) => <RankBars rows={rows} name={(r) => r.materialName} value={(r) => r.totalAmount} most={10} />,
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
    chart: (rows) => <RankBars rows={rows} name={(r) => r.fullName} value={(r) => r.balance} most={10} />,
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
    chart: (rows) => <RankBars rows={rows} name={(r) => `${r.unitNumber}, ${r.buyerName}`} value={(r) => r.balance} most={10} />,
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
  },
  {
    // One statement instead of a table: the page draws it with CashStatement
    key: "cash", name: "Cash", path: "/reports/cash", filters: [], statement: true,
    text: "All the money that came in and went out, and the cash that should be in hand now.",
    columns: [{ label: "Line", value: (r) => r.label }, { label: "Amount", value: (r) => r.amount, type: "money" }]
  }
];

// The cash statement as rows, for the CSV file: money that went out is written with a minus
const cashRows = (cash) => [
  ...CASH_LINES.map((l) => ({ label: l.label, amount: l.sign * cash[l.field] })),
  { label: "Cash in hand", amount: cash.cashInHand },
  { label: "Loans still to repay", amount: cash.loanBalance }
];

const isNumber = (c) => c.type === "money" || c.type === "count";
const show = (c, value) => (value == null ? "—" : c.type === "date" ? showDate(value) : isNumber(c) ? num(tidy(value)) : value);

// Reports: pick a report and its filters; print it or export it to CSV (opens in Excel).
// The report and the filters are in the address, so a report can be linked (the dashboard links Buyer dues).
export default function Reports() {
  const mine = REPORTS.filter((r) => isBuilder() || !r.builderOnly);
  const [filters, setFilter] = useFilters({ report: mine[0].key, projectId: "", from: "", to: "" });
  const report = mine.find((r) => r.key === filters.report) || mine[0];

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
    }).then((answer) => ({ key: report.key, cash: answer, rows: report.statement ? cashRows(answer) : answer })) : Promise.resolve(null)),
    [report.key, projectId, filters.from, filters.to, ready]
  );
  const rows = data?.key === report.key ? data.rows : null;
  const noProjects = report.needProject && projects?.length === 0;

  // The profit of a project still being built is only "so far": the heading says it, and the line under the title why
  const profitHeading = profitName((projects || []).filter((p) => !projectId || String(p.projectId) === String(projectId)));
  const heading = (c) => (c.label === "Profit" ? profitHeading : c.label) + (c.type === "money" ? " (₹)" : "");
  const soFar = report.builderOnly && profitHeading !== "Profit";

  const projectName = projects?.find((p) => String(p.projectId) === String(projectId))?.projectName;
  const subtitle = report.statement ? `As on ${showDate(today())}` : [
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

      <Tabs tabs={mine.map((r) => r.name)} value={report.name}
        onChange={(name) => setFilter("report", mine.find((r) => r.name === name).key)} />
      <p className="muted lead-text">
        <span className="no-print">{report.text} </span>{soFar && `Profit so far is ${SO_FAR_NOTE}.`}
      </p>

      {report.filters.length > 0 && <div className="toolbar">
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
      </div>}

      {noProjects ? (
        <div className="card">
          <EmptyState icon={BarChart3} title="No projects yet" text="This report needs a project with units."
            action={<Link to="/builder/projects?add=1" className="btn">Add project</Link>} />
        </div>
      ) : !rows ? <Status loading={(loading || !projects) && !projectsError} error={error || projectsError} /> : report.statement ? (
        <div className="card narrow"><CashStatement cash={data.cash} /></div>
      ) : (
        <>
        {rows.length > 1 && report.chart && <div className="report-chart">{report.chart(rows, profitHeading)}</div>}
        <div className={"table-wrap report-table " + report.key}>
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
                      {j === 0 ? `Total, ${plural(rows.length, "row")}` : isNumber(c) && !c.keep ? num(tidy(rows.reduce((t, r) => t + (c.value(r) || 0), 0))) : ""}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </>
      )}
    </>
  );
}

// The cost of every project as one bar on one scale, split into its four groups
function CostBars({ rows }) {
  const largest = Math.max(...rows.map((r) => r.totalCost), 1);
  return (
    <div className="cost-bars">
      {rows.map((r) => (
        <div key={r.projectId}>
          <span>{r.projectName}</span>
          <div className="bar" style={{ width: `${(r.totalCost / largest) * 100}%` }} aria-hidden="true">
            {COST_GROUPS.filter((g) => r[g.key] > 0).map((g) => <span key={g.key} className={g.className} style={{ flexGrow: r[g.key] }} />)}
          </div>
        </div>
      ))}
      <p className="money-key">{COST_GROUPS.map((g) => <span key={g.key}><i className={"split-key " + g.className} aria-hidden="true" />{g.name}</span>)}</p>
    </div>
  );
}
