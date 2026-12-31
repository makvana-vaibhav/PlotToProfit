import { daysUntil } from "./format.js";

export const APPROVAL_STATUSES = ["Not Applied", "Applied", "Approved", "Rejected"];

const SOON = 30; // days before an approval runs out when we start to warn

// A warning about an approval's last date: { text, colour } for a Badge, or null when there is none.
export function expiryFlag(approval) {
  if (approval.status !== "Approved" || !approval.validTill) return null;
  const days = daysUntil(approval.validTill);
  if (days < 0) return { text: "Expired", colour: "red" };
  if (days === 0) return { text: "Expires today", colour: "red" };
  if (days <= SOON) return { text: `Expires in ${days} ${days === 1 ? "day" : "days"}`, colour: "ochre" };
  return null;
}

// Does this approval still need work? Not approved yet, or running out.
export function needsWork(approval) {
  return approval.status !== "Approved" || expiryFlag(approval) !== null;
}
