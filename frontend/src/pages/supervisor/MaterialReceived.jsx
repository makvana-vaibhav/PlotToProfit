import { useState } from "react";
import { Package } from "lucide-react";
import { get } from "../../lib/api.js";
import { num, plural, today } from "../../lib/format.js";
import { getUser } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { costFor } from "../../components/CostFor.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import PurchaseForm from "../../components/PurchaseForm.jsx";
import Status from "../../components/Status.jsx";

// Material received: what came to site, how much and from whom. There is no rate here; the office
// fills it in from the bill. What was entered today shows beside the form (below it on a phone),
// and the form clears for the next lorry.
export default function MaterialReceived() {
  const user = getUser();
  const [justAdded, setJustAdded] = useState(null);
  const { data: materials, loading, error } = useLoad(() => get("/materials"), []);
  const { data: received, error: listError, reload } = useLoad(() => get("/purchases", { from: today(), to: today() }), []);

  if (!materials) return <Status loading={loading} error={error} />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Material received</h1>
          <span className="sub">{user.projectName}</span>
        </div>
      </div>
      {materials.length === 0 ? (
        <div className="card"><EmptyState icon={Package} title="No materials yet" text="Ask the builder to add the materials you receive, such as cement and bricks." /></div>
      ) : (
        <div className="two-col">
          <div className="card">
            <PurchaseForm noRate projectId={user.projectId} materials={materials} onSaved={(id) => { setJustAdded(id); reload(); }} />
          </div>
          <div className="card">
            <h3>Entered today {received?.length > 0 && <span className="muted small">{plural(received.length, "entry", "entries")}</span>}</h3>
            {!received ? <Status loading={!listError} error={listError} />
              : received.length === 0 ? <p className="muted">Nothing entered yet today.</p>
              : received.map((p) => (
                <div key={p.purchaseId} className={"list-item" + (p.purchaseId === justAdded ? " just-added" : "")}>
                  <div><b>{p.materialName}</b><div className="muted small">{costFor(p)}{p.supplierName ? `, from ${p.supplierName}` : ""}</div></div>
                  <b className="num">{num(p.quantity)} {p.measureUnit}</b>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
