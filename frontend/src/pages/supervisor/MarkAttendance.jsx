import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getUser } from "../../lib/session.js";
import { useFilters } from "../../lib/filters.js";
import { addDays, showDate, today } from "../../lib/format.js";
import AttendanceSheet, { confirmLeave } from "../../components/AttendanceSheet.jsx";
import Choice from "../../components/Choice.jsx";

// Mark attendance: today's sheet for the supervisor's project. Every worker gets
// Present, Half Day or Absent; one Save at the bottom. Yesterday can be fixed too.
export default function MarkAttendance() {
  const user = getUser();
  const navigate = useNavigate();
  const [filters, setFilter] = useFilters({ date: today() });
  const yesterday = addDays(today(), -1);
  // Switching day with marks not saved yet asks first, so a tap on Yesterday can't lose them
  const unsaved = useRef(false);
  const pickDate = (date) => date !== filters.date && confirmLeave(unsaved) && setFilter("date", date);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Attendance</h1>
          <span className="sub">{user.projectName}</span>
        </div>
      </div>

      <div className="toolbar">
        <Choice view label="Day">
          <button type="button" aria-pressed={filters.date === today()} onClick={() => pickDate(today())}>Today</button>
          <button type="button" aria-pressed={filters.date === yesterday} onClick={() => pickDate(yesterday)}>Yesterday</button>
        </Choice>
        <label>Date
          <input type="date" name="date" value={filters.date} max={today()} onChange={(e) => pickDate(e.target.value || today())} />
        </label>
      </div>

      <div className="card" style={{ maxWidth: 760 }}>
        <h3>{showDate(filters.date)}</h3>
        {/* After saving today's sheet, go back home, where the panel says it is done */}
        <AttendanceSheet projectId={user.projectId} date={filters.date} unsavedRef={unsaved}
          onSaved={() => filters.date === today() && navigate("/supervisor")} />
      </div>
    </>
  );
}
