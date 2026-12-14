// Small, live-looking copies of two real screens, drawn in HTML with the app's own colours.
// They are pictures (aria-hidden): the text next to each one says what it shows.

// The builder's project page on a computer: the money at the top, the units as a brick wall.
// The wall uses the demo project: 7 sold, 4 booked, 9 still available.
const WALL = "SSBASASBASASBAASAAAS"; // S = sold, B = booked, A = available, RH-01 to RH-20

export function BuilderScreen() {
  return (
    <div className="lp-window" aria-hidden="true">
      <div className="lp-window-bar"><i /><i /><i /></div>
      <div className="lp-window-body">
        <div className="lp-mock-title">
          <b>Shivam Row Houses</b>
          <span className="lp-mock-badge">Under construction</span>
        </div>
        <div className="lp-mock-kpis">
          <div><span>Spent so far</span><b>₹2,02,55,000</b></div>
          <div><span>Received</span><b className="is-green">₹1,08,00,000</b></div>
          <div><span>Profit on sold units</span><b className="is-green">₹31,50,000</b></div>
        </div>
        <div className="lp-mock-wall">
          {[...WALL].map((s, i) => (
            <span key={i} className={s === "S" ? "is-sold" : s === "B" ? "is-booked" : ""}>
              RH-{String(i + 1).padStart(2, "0")}
            </span>
          ))}
        </div>
        <div className="lp-mock-legend">
          <span><i className="is-sold" />Sold 7</span>
          <span><i className="is-booked" />Booked 4</span>
          <span><i />Available 9</span>
        </div>
      </div>
    </div>
  );
}

// The supervisor's attendance sheet on a phone: one tap per worker.
const WORKERS = [
  { name: "Mahesh Solanki", skill: "Mason", mark: 0 },
  { name: "Ravi Vaghela", skill: "Labourer", mark: 1 },
  { name: "Kiran Rathod", skill: "Labourer", mark: 0 },
  { name: "Bharat Gohil", skill: "Electrician", mark: 2 },
];
const MARKS = ["Present", "Half day", "Absent"];

export function SupervisorScreen() {
  return (
    <div className="lp-phone" aria-hidden="true">
      <div className="lp-phone-screen">
        <div className="lp-phone-top"><b>Attendance</b><span>Today</span></div>
        {WORKERS.map((w) => (
          <div key={w.name} className="lp-att">
            <b>{w.name}</b>
            <span>{w.skill}</span>
            <div className="lp-att-marks">
              {MARKS.map((m, i) => <i key={m} className={i === w.mark ? `is-on is-${i}` : ""}>{m}</i>)}
            </div>
          </div>
        ))}
        <div className="lp-phone-save">Save attendance (4 of 4)</div>
      </div>
    </div>
  );
}
