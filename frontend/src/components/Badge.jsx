// A coloured label for a status, e.g. <Badge text="Sold" /> shows a brick "Sold".
// The colour is picked from the word, so every page shows statuses the same way.
// Units use the colours of the unit wall: Booked is ochre, Sold is brick.

const COLOURS = {
  Sold: "brick", Booked: "ochre", Available: "grey",
  Planning: "grey", "Under Construction": "ochre", Completed: "green",
  Present: "green", "Half Day": "ochre", Absent: "red",
  Advance: "ochre", Wage: "blue",
  Active: "green", Inactive: "grey",
  Paid: "green", Due: "red",
  Draft: "grey", Approved: "green", Converted: "blue"
};

export default function Badge({ text, colour }) {
  return <span className={"badge " + (colour || COLOURS[text] || "grey")}>{text}</span>;
}
