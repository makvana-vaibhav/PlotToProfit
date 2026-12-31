import Badge from "../components/Badge.jsx";

// The app's list for an apartment project in Gujarat (DOCS/06_Rebuild_Plan.md, M4), at an example moment
const APPROVALS = [
  { name: "NA permission", status: "Approved", text: "For the land, on 26-02-2026" },
  { name: "Development permission", status: "Approved", text: "The plan approval, valid till 17-07-2029" },
  { name: "RERA registration", status: "Approved", text: "Valid till 31-12-2029" },
  { name: "Fire NOC", status: "Approved", text: "Renew it soon", flag: "Expires in 20 days" },
  { name: "Environment clearance", status: "Rejected", text: "Sent back: the rain water plan is missing" },
  { name: "Electricity connection", status: "Applied", text: "Applied on 10-12-2026" },
  { name: "Water and drainage connection", status: "Applied", text: "Applied on 14-12-2026" },
  { name: "Lift licence", status: "Not Applied", text: "Not applied for yet" },
  { name: "BU permission", status: "Not Applied", text: "Not applied for yet" },
];
const count = (status) => APPROVALS.filter((a) => a.status === status).length;

// "Which permissions am I waiting for?"
export default function ApprovalsSection() {
  return (
    <section id="approvals" className="lp-section" aria-labelledby="approvals-title">
      <div className="lp-wrap lp-approvals">
        <div className="lp-side">
          <h2 id="approvals-title">Which permissions am I still waiting for?</h2>
          <p>In this example two are with the office, one was sent back, and one runs out in 20 days.</p>
          <p>The list is filled in when you start a project, with the names used in Gujarat. Each approval keeps its dates, its number and its papers, and what it cost goes with your other expenses.</p>
        </div>
        <div className="lp-panel">
          <div className="lp-panel-head">
            <h3>Government approvals</h3>
            <p><b>{count("Approved")} of {APPROVALS.length}</b> approved</p>
          </div>
          <ul>
            {APPROVALS.map((a) => (
              <li key={a.name}>
                <span><b>{a.name}</b><small>{a.text}</small></span>
                <span className="lp-badges">{a.flag && <Badge text={a.flag} colour="ochre" />}<Badge text={a.status} /></span>
              </li>
            ))}
          </ul>
          <p className="lp-panel-foot"><span>Example</span></p>
        </div>
      </div>
    </section>
  );
}
