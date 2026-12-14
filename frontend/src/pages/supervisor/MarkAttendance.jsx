import { useNavigate } from "react-router-dom";
import { getUser } from "../../lib/session.js";
import { useFilters } from "../../lib/filters.js";
import { addDays, showDate, today } from "../../lib/format.js";
import AttendanceSheet from "../../components/AttendanceSheet.jsx";

// S20 Mark attendance: today's sheet for the supervisor's project. Every worker gets
// Present, Half Day or Absent; one Save at the bottom. Yesterday can be fixed too.
export default function MarkAttendance() {
  const user = getUser();
  const navigate = useNavigate();
  const [filters, setFilter] = useFilters({ date: today() });
  const yesterday = addDays(today(), -1);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Attendance</h1>
          <span className="sub">{user.projectName}</span>
        </div>
      </div>

      <div className="toolbar">
        <div className="choice" role="group" aria-label="Day">
          <button type="button" aria-pressed={filters.date === today()} onClick={() => setFilter("date", today())}>Today</button>
          <button type="button" aria-pressed={filters.date === yesterday} onClick={() => setFilter("date", yesterday)}>Yesterday</button>
        </div>
        <label>Date
          <input type="date" name="date" value={filters.date} max={today()} onChange={(e) => setFilter("date", e.target.value || today())} />
        </label>
      </div>

      <div className="card" style={{ maxWidth: 760 }}>
        <h3>{showDate(filters.date)}</h3>
        {/* After saving today's sheet, go back home where the card turns green */}
        <AttendanceSheet projectId={user.projectId} date={filters.date}
          onSaved={() => filters.date === today() && navigate("/supervisor")} />
      </div>
    </>
  );
}
