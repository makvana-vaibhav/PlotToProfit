import { useState } from "react";
import { Package } from "lucide-react";
import { get } from "../../lib/api.js";
import { getUser } from "../../lib/session.js";
import { num, today } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import PurchaseForm from "../../components/PurchaseForm.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Status from "../../components/Status.jsx";
import TodayList from "./TodayList.jsx";

// S21 Add purchase: material that came to site. The amount works itself out from quantity × rate.
// Today's purchases show beside the form (below it on a phone); the form clears for the next one.
export default function AddPurchase() {
  const user = getUser();
  const [justAdded, setJustAdded] = useState(null);
  const { data: materials, loading, error } = useLoad(() => get("/materials"), []);
  const { data: purchases, error: listError, reload } = useLoad(() => get("/purchases", { from: today(), to: today() }), []);

  if (!materials) return <Status loading={loading} error={error} />;
  // A supervisor can't add materials; only the builder can
  if (materials.length === 0) {
    return (
      <>
        <div className="page-head"><h1>Add purchase</h1></div>
        <div className="card"><EmptyState icon={Package} title="No materials yet" text="Ask the builder to add the materials you buy, such as cement and bricks." /></div>
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Add purchase</h1>
          <span className="sub">{user.projectName}</span>
        </div>
      </div>
      <div className="two-col">
        <div className="card">
          <PurchaseForm projectId={user.projectId} materials={materials} onSaved={(id) => { setJustAdded("p" + id); reload(); }} />
        </div>
        <TodayList title="Bought today" justAdded={justAdded} error={listError} empty="Nothing bought today yet."
          rows={purchases?.map((p) => ({
            key: "p" + p.purchaseId,
            title: `${p.materialName}, ${num(p.quantity)} ${p.measureUnit}`,
            sub: (p.unitNumber || "Whole project") + (p.supplierName ? `, ${p.supplierName}` : ""),
            amount: p.amount
          }))} />
      </div>
    </>
  );
}
