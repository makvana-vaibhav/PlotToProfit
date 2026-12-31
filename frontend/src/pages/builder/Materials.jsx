import { useState } from "react";
import { Link } from "react-router-dom";
import { Boxes, CircleAlert, Plus, Search, Trash2 } from "lucide-react";
import { del, get, post, put } from "../../lib/api.js";
import { useFilters } from "../../lib/filters.js";
import { plural } from "../../lib/format.js";
import { inArea, isBuilder } from "../../lib/session.js";
import { useLoad } from "../../lib/useLoad.js";
import { clickableRow } from "../../lib/rows.js";
import { useToast } from "../../components/Toast.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Field from "../../components/Field.jsx";
import Modal from "../../components/Modal.jsx";
import Status from "../../components/Status.jsx";

// Common ways a material is counted, offered while typing (any other word is fine too).
const MEASURES = ["Bag", "Kg", "Tonne", "Brass", "Truck", "Piece", "Box", "Litre", "Sq Ft", "Running Ft", "Cu Ft"];

// Materials: the list a purchase picks from, and how each one is measured.
// Only the builder changes the list; the accountant can look at it.
export default function Materials() {
  const [filters, setFilter] = useFilters({ search: "" });
  const [editing, setEditing] = useState(null); // a material, or {} to add a new one
  const { data, loading, error, reload } = useLoad(() => get("/materials"), []);

  if (!data) return <Status loading={loading} error={error} />;
  const builder = isBuilder();
  const words = filters.search.trim().toLowerCase();
  const rows = data.filter((m) => !words || m.materialName.toLowerCase().includes(words));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Materials</h1>
          <span className="sub">{plural(data.length, "material")}</span>
        </div>
        <span className="spacer" />
        {builder && <button className="btn" onClick={() => setEditing({})}><Plus size={16} aria-hidden="true" />Add material</button>}
      </div>

      {data.length === 0 ? (
        <div className="card">
          <EmptyState icon={Boxes} title="No materials yet" text={builder ? "Add cement, bricks, sand and the rest, each with how it is counted." : "The builder adds the materials."}
            action={builder && <button className="btn" onClick={() => setEditing({})}><Plus size={16} aria-hidden="true" />Add material</button>} />
        </div>
      ) : (
        <>
          <div className="toolbar">
            <label className="search">Search
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} placeholder="Material…" autoComplete="off" />
            </label>
          </div>
          <div className="table-wrap" style={{ maxWidth: 760 }}>
            <table className="stack">
              <thead><tr><th>Material</th><th>Measured in</th><th className="right">Purchases</th><th><span className="visually-hidden">See its purchases</span></th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan="4" className="empty">No material matches. Clear the search.</td></tr>}
                {rows.map((m) => (
                  <tr key={m.materialId} {...(builder ? { ...clickableRow(() => setEditing(m)), tabIndex: -1 } : {})}>
                    <td className="t-main">{builder
                      ? <button type="button" className="row-link" onClick={(ev) => { ev.stopPropagation(); setEditing(m); }}><span className="visually-hidden">Edit </span>{m.materialName}</button>
                      : <b>{m.materialName}</b>}</td>
                    <td>{m.measureUnit}</td>
                    <td className="right t-hide">{m.purchaseCount}</td>
                    <td className="right t-amount no-sign">
                      {m.purchaseCount > 0 && <Link className="btn-link" to={inArea("/purchases?materialId=" + m.materialId)} onClick={(e) => e.stopPropagation()}>Purchases</Link>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {editing && (
        <Modal title={editing.materialId ? "Edit material" : "Add material"} onClose={() => setEditing(null)}>
          <MaterialForm material={editing.materialId ? editing : null} onCancel={() => setEditing(null)}
            onSaved={() => { setEditing(null); reload(); }} />
        </Modal>
      )}
    </>
  );
}

function MaterialForm({ material, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({ materialName: material?.materialName || "", measureUnit: material?.measureUnit || "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (material) await put("/materials/" + material.materialId, form);
      else await post("/materials", form);
      toast(`${form.materialName} saved.`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${material.materialName}?`)) return;
    try {
      await del("/materials/" + material.materialId);
      toast(`${material.materialName} deleted.`);
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Material" required>
        <input name="materialName" value={form.materialName} onChange={set("materialName")} maxLength={100} required autoComplete="off" placeholder="e.g. Cement (OPC 53)…" />
      </Field>
      <Field label="Measured in" required hint="How it is counted on the bill">
        <input name="measureUnit" list="measures" value={form.measureUnit} onChange={set("measureUnit")} maxLength={15} required autoComplete="off" placeholder="e.g. Bag…" />
        <datalist id="measures">{MEASURES.map((m) => <option key={m} value={m} />)}</datalist>
      </Field>
      {error && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{error}</div>}
      <div className="form-actions">
        {material && material.purchaseCount === 0 && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save material"}</button>
      </div>
    </form>
  );
}
