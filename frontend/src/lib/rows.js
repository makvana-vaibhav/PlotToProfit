// Props for a table row that opens something when clicked.
// The row also works from the keyboard: Tab to it, then press Enter.
//
//   <tr key={u.unitId} {...clickableRow(() => navigate("/builder/units/" + u.unitId))}>
export function clickableRow(open) {
  return {
    className: "clickable",
    tabIndex: 0,
    onClick: open,
    // Only when the row itself has focus (not a button inside the row).
    onKeyDown: (e) => {
      if (e.key === "Enter" && e.target === e.currentTarget) open();
    }
  };
}
