import { useState } from "react";
import { get } from "../../lib/api.js";
import { getUser } from "../../lib/session.js";
import { today } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import ExpenseForm from "../../components/ExpenseForm.jsx";
import TodayList from "./TodayList.jsx";

// S22 Add expense: transport, a labour contract, a bill. Tag a unit when it was for that unit alone.
export default function AddExpense() {
  const user = getUser();
  const [justAdded, setJustAdded] = useState(null);
  const { data: expenses, error: listError, reload } = useLoad(() => get("/expenses", { from: today(), to: today() }), []);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Add expense</h1>
          <span className="sub">{user.projectName}</span>
        </div>
      </div>
      <div className="two-col">
        <div className="card">
          <ExpenseForm projectId={user.projectId} onSaved={(id) => { setJustAdded("e" + id); reload(); }} />
        </div>
        <TodayList title="Paid today" justAdded={justAdded} error={listError} empty="Nothing paid today yet."
          rows={expenses?.map((e) => ({
            key: "e" + e.expenseId,
            title: e.description,
            sub: [e.category, e.unitNumber, e.paidTo].filter(Boolean).join(", "),
            amount: e.amount
          }))} />
      </div>
    </>
  );
}
