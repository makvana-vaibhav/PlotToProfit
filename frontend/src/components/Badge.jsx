// A coloured label for a status, e.g. <Badge text="Sold" /> shows a brick "Sold".
// The colour is picked from the word, so every page shows statuses the same way.
// Units use the colours of the unit wall: Booked is ochre, Sold is brick.

const COLOURS = {
  Sold: "sold", Booked: "ochre", Available: "grey",
  Planning: "grey", Planned: "grey", "Under Construction": "ochre", Completed: "green",
  "Not Applied": "grey", Applied: "blue", Approved: "green", Rejected: "red",
  Present: "green", "Half Day": "ochre", Absent: "red",
  Advance: "ochre", Wage: "blue",
  Active: "green", Inactive: "grey"
};

export default function Badge({ text, colour }) {
  return <span className={"badge " + (colour || COLOURS[text] || "grey")}>{text}</span>;
}
