import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CircleAlert, CircleCheck, HardHat } from "lucide-react";
import { get, post } from "../lib/api.js";
import { money, plural } from "../lib/format.js";
import { getUser } from "../lib/session.js";
import { useToast } from "./Toast.jsx";
import EmptyState from "./EmptyState.jsx";
import Status from "./Status.jsx";

// The three choices for each worker, and what part of the day's wage each one earns.
const CHOICES = [
  { status: "Present", className: "present", share: 1 },
  { status: "Half Day", className: "half", share: 0.5 },
  { status: "Absent", className: "absent", share: 0 }
];

// Mark attendance for one project on one date: the builder's Attendance page and the supervisor's.
// A supervisor never sees money, so for them there is no wage beside a name and no total.
// Every active worker gets Present, Half Day or Absent; saving again on the same day updates it.
// A worker already marked at another project that day is shown, but can't be marked here.
// onSaved (optional) runs after a save, so the page can refresh what it shows next to the sheet.
// unsavedRef (optional) is set to true while there are marks that aren't saved yet, so the page
// can ask before switching to another day or project (see confirmLeave below).
export default function AttendanceSheet({ projectId, date, onSaved, addWorkersLink, unsavedRef }) {
  const toast = useToast();
  const [workers, setWorkers] = useState(null);
  const [error, setError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);
  // Each worker's status as loaded (or last saved), to tell which marks are new
  const savedStatus = useRef({});

  // Load the sheet again whenever the project or the date changes.
  // Workers already marked that day come back with their status filled in.
  useEffect(() => {
    let current = true;
    setWorkers(null);
    setError(null);
    setSaveError(null);
    get("/attendance/sheet", { projectId, date })
      .then((rows) => {
        if (!current) return;
        savedStatus.current = Object.fromEntries(rows.map((w) => [w.workerId, w.status || null]));
        setWorkers(rows);
      })
      .catch((err) => current && setError(err.message));
    return () => { current = false; };
  }, [projectId, date]);

  const free = (w) => !w.markedAtProjectId;
  const mark = (workerId, status) => {
    setWorkers(workers.map((w) => (w.workerId === workerId ? { ...w, status } : w)));
    setSaveError(null);
  };
  if (unsavedRef) unsavedRef.current = !!workers?.some((w) => free(w) && (w.status || null) !== savedStatus.current[w.workerId]);
  const markAllPresent = () => setWorkers(workers.map((w) => (free(w) && !w.status ? { ...w, status: "Present" } : w)));

  async function save() {
    const rows = workers.filter((w) => free(w) && w.status).map((w) => ({ workerId: w.workerId, status: w.status }));
    if (!rows.length) {
      setSaveError("Mark at least one worker, then save.");
      return;
    }
    setSaving(true);
    try {
      await post("/attendance/sheet", { projectId, attendanceDate: date, rows });
      savedStatus.current = Object.fromEntries(workers.map((w) => [w.workerId, w.status || null]));
      if (unsavedRef) unsavedRef.current = false;
      toast(`Attendance saved for ${plural(rows.length, "worker")}.`);
      onSaved?.();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!workers) return <Status loading={!error} error={error} />;
  if (!workers.length) {
    return <EmptyState icon={HardHat} title="No workers yet" text="Add the workers first, with their daily wage."
      action={addWorkersLink && <Link className="btn" to={addWorkersLink}>Add workers</Link>} />;
  }

  // The day's wages, worked out from what is picked (the database works out the same when saving)
  const showWages = getUser()?.role !== "Supervisor";
  const open = workers.filter(free);
  const marked = open.filter((w) => w.status).length;
  const wages = open.reduce((t, w) => t + w.dailyWage * (CHOICES.find((c) => c.status === w.status)?.share || 0), 0);

  return (
    <div>
      <div className="att-head">
        <span className="muted">{marked} of {plural(open.length, "worker")} marked</span>
        <span className="spacer" />
        {marked < open.length && <button className="btn btn-light btn-sm" onClick={markAllPresent}><CircleCheck size={16} aria-hidden="true" />{marked === 0 ? "All present" : "Rest present"}</button>}
      </div>

      {workers.map((w) => (
        <div key={w.workerId} className="att-row">
          <div className="who">
            <b>{w.fullName}</b>
            <span className="muted small">{w.skill}{showWages && `, ${money(w.dailyWage)} a day`}</span>
          </div>
          {free(w) ? (
            <div className="att-buttons" role="group" aria-label={`Attendance of ${w.fullName}`}>
              {CHOICES.map((c) => (
                <button key={c.status} type="button" className={c.className + (w.status === c.status ? " on" : "")}
                  aria-pressed={w.status === c.status} onClick={() => mark(w.workerId, c.status)}>
                  {c.status}
                </button>
              ))}
            </div>
          ) : (
            <span className="muted small">Marked at {w.markedAtProjectName} that day</span>
          )}
        </div>
      ))}

      {/* The total for the day, then one button that saves everyone */}
      {showWages && (
        <div className="live-result" aria-live="polite" style={{ marginTop: 16 }}>
          <span className="muted">Wages for the day</span>
          <b>{money(wages)}</b>
        </div>
      )}
      {saveError && <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" />{saveError}</div>}
      <div className="form-actions">
        <button className="btn" onClick={save} disabled={saving}>
          {saving ? "Saving…" : `Save attendance (${marked} of ${open.length})`}
        </button>
      </div>
    </div>
  );
}

// Asks before leaving a sheet with marks that aren't saved. True when it's fine to go on.
export function confirmLeave(unsavedRef) {
  return !unsavedRef.current || window.confirm("Your attendance marks for this day are not saved. Switch anyway?");
}
