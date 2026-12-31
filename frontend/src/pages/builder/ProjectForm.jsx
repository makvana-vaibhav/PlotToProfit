import { useState } from "react";
import { Link } from "react-router-dom";
import { LandPlot, Trash2 } from "lucide-react";
import { del, get, post, put } from "../../lib/api.js";
import { BOTH } from "../../lib/building.js";
import { money, percent, round2, sqyd } from "../../lib/format.js";
import { useLoad } from "../../lib/useLoad.js";
import { useToast } from "../../components/Toast.jsx";
import AreaBar from "../../components/AreaBar.jsx";
import Choice from "../../components/Choice.jsx";
import EmptyState from "../../components/EmptyState.jsx";
import Field from "../../components/Field.jsx";
import FormError from "../../components/FormError.jsx";
import Status from "../../components/Status.jsx";

export const PROJECT_TYPES = ["Row Houses", "Residential Complex", "Commercial Building", BOTH];
export const PROJECT_STATUSES = ["Planning", "Under Construction", "Completed"];

// Add or edit a project (project = null to add). It picks a land and how much of it to use;
// the land's cost is shared by that area, and what is left stays free for a later project.
// startLandId fills in the land ("Start a project here" on a land's page).
export default function ProjectForm({ startLandId, ...rest }) {
  const { data: lands, loading, error } = useLoad(() => get("/lands"), []);
  if (!lands) return <Status loading={loading} error={error} />;

  // A project can't exist without a land, so the first step is shown instead of a form that can't be saved
  if (lands.length === 0) {
    return (
      <EmptyState icon={LandPlot} title="Add your land first" text="A project is built on a land. Add the land with its size and price, then come back to start the project."
        action={<Link className="btn" to="/builder/lands?add=1">Add land</Link>} />
    );
  }
  return <Form lands={lands} startLandId={startLandId} {...rest} />;
}

function Form({ lands, startLandId, project, onSaved, onDeleted, onCancel }) {
  const toast = useToast();
  // How much of a land this project may use: what is left, plus what the project already has of it
  const freeOn = (land) => (land ? round2(land.leftSqYd + (project?.landId === land.landId ? project.landAreaUsedSqYd : 0)) : 0);
  const first = lands.find((l) => String(l.landId) === String(project?.landId || startLandId))
    || lands.find((l) => l.leftSqYd > 0) || lands[0];

  const [form, setForm] = useState({
    landId: first.landId,
    landAreaUsedSqYd: project?.landAreaUsedSqYd ?? (freeOn(first) || ""),
    projectName: project?.projectName || "",
    projectType: project?.projectType || "Row Houses",
    location: project ? project.location || "" : first.location || "",
    status: project?.status || "Planning",
    startDate: project?.startDate || ""
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); setError(""); };
  const pick = (name, value) => { setForm({ ...form, [name]: value }); setError(""); };

  const land = lands.find((l) => String(l.landId) === String(form.landId));
  const free = freeOn(land);
  const area = Number(form.landAreaUsedSqYd);
  const over = area > free;
  // Land cost of the project = (price + other charges) x area used / land area
  const landCost = area > 0 ? (land.totalCost * area) / land.areaSqYd : 0;

  function pickLand(e) {
    const next = lands.find((l) => String(l.landId) === e.target.value);
    setForm({
      ...form, landId: next.landId, landAreaUsedSqYd: freeOn(next) || "",
      // The location follows the land until another one is typed
      location: form.location === (land.location || "") ? next.location || "" : form.location
    });
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (over) {
      e.target.elements.landAreaUsedSqYd.focus(); // the message under the bar says what to change
      return;
    }
    setBusy(true);
    try {
      const result = project ? await put("/projects/" + project.projectId, form) : await post("/projects", form);
      toast(project ? "Project saved." : `${form.projectName} added.`);
      onSaved(project ? project.projectId : result.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${project.projectName}? This can't be undone.`)) return;
    try {
      await del("/projects/" + project.projectId);
      toast("Project deleted.");
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="m-form" onSubmit={handleSubmit}>
      <Field label="Project name" required>
        <input name="projectName" value={form.projectName} onChange={set("projectName")} maxLength={150} required autoComplete="off" placeholder="e.g. Shivam Heights…" />
      </Field>
      <Field label="What are you building?" group>
        <Choice className="four">
          {PROJECT_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={form.projectType === t} onClick={() => pick("projectType", t)}>{t}</button>
          ))}
        </Choice>
      </Field>

      <div className="form-grid">
        <Field label="On which land" required>
          <select name="landId" value={form.landId} onChange={pickLand} required>
            {lands.map((l) => (
              <option key={l.landId} value={l.landId} disabled={freeOn(l) <= 0}>{l.landName} ({freeOn(l) > 0 ? sqyd(freeOn(l)) + " free" : "fully used"})</option>
            ))}
          </select>
        </Field>
        <Field label="Area to use (sq yd)" required>
          <input name="landAreaUsedSqYd" inputMode="decimal" value={form.landAreaUsedSqYd} onChange={set("landAreaUsedSqYd")} required autoComplete="off" aria-invalid={over} />
        </Field>
      </div>

      {/* The land with this project on it, redrawn while the area is typed */}
      <div className="live-result land-share" aria-live="polite">
        <div className="shortcuts">
          <span className="muted small">Use</span>
          <button type="button" className="btn btn-light btn-sm" onClick={() => pick("landAreaUsedSqYd", String(round2(free / 2)))}>Half of what is free</button>
          <button type="button" className="btn btn-light btn-sm" onClick={() => pick("landAreaUsedSqYd", String(free))}>All of it</button>
        </div>
        <AreaBar total={land.areaSqYd} used={round2(land.areaSqYd - free)} mine={area > 0 ? Math.min(area, free) : 0} mineLabel="this project" />
        {over
          ? <span className="red-text"><b className="plain">Only {sqyd(free)} is free.</b> Enter {sqyd(free)} or less.</span>
          : area > 0 && <span className="muted">This project carries <b>{money(round2(landCost))}</b> of the land cost ({percent(area, land.areaSqYd)} of {money(land.totalCost)}).</span>}
      </div>

      <div className="form-grid">
        <Field label="Location">
          <input name="location" value={form.location} onChange={set("location")} maxLength={300} autoComplete="off" placeholder="e.g. Kalawad Road, Rajkot…" />
        </Field>
        <Field label="Start date">
          <input type="date" name="startDate" value={form.startDate} onChange={set("startDate")} />
        </Field>
      </div>
      {project && (
        <Field label="Status" group>
          <Choice>
            {PROJECT_STATUSES.map((s) => (
              <button key={s} type="button" aria-pressed={form.status === s} onClick={() => pick("status", s)}>{s}</button>
            ))}
          </Choice>
        </Field>
      )}

      <FormError>{error}</FormError>
      <div className="form-actions">
        {project && <button type="button" className="btn btn-danger" onClick={handleDelete}><Trash2 size={16} aria-hidden="true" />Delete</button>}
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : project ? "Save project" : "Add project"}</button>
      </div>
    </form>
  );
}
