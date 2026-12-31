// A status: a small mark and the word, e.g. <Badge text="Sold" />.
// The look is picked from the word, so every page shows statuses the same way:
//   none - only an outline: not started, not there yet
//   half - half filled: on its way
//   full - done
// Units have their own colours, the same as in every drawing: booked is marigold, sold is cobalt.
// colour="red" or "ochre" is for a warning in words of its own, e.g. "Expires in 12 days".

const LOOKS = {
  Available: "grey none", Booked: "booked", Sold: "sold",
  Planning: "ink none", Planned: "ink none", "Under Construction": "ink half", Completed: "ink",
  "Not Applied": "ink none", Applied: "ink half", Approved: "ink", Rejected: "red",
  Present: "sold", "Half Day": "booked half", Absent: "red none",
  Advance: "booked", Wage: "ink",
  Active: "ink", Inactive: "grey none"
};

export default function Badge({ text, colour }) {
  return <span className={"badge " + (colour || LOOKS[text] || "grey")}>{text}</span>;
}
