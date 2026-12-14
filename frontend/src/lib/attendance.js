// Attendance rows (one per worker per day) -> one line per day, newest first:
// { date, present, half, absent, wages }. Used by the project's Attendance tab and the Attendance page.
export function attendanceByDay(rows) {
  const days = new Map();
  for (const a of rows) {
    const day = days.get(a.attendanceDate) || { date: a.attendanceDate, present: 0, half: 0, absent: 0, wages: 0 };
    if (a.status === "Present") day.present++;
    else if (a.status === "Half Day") day.half++;
    else day.absent++;
    day.wages += a.wageEarned;
    days.set(a.attendanceDate, day);
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}
