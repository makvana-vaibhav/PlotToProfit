// Unit numbers for a whole building, the way flats are usually numbered: wing, floor, then the
// flat's place on the floor. Wing A, floor 1, flat 2 -> "A-102"; floor 15 -> "A-1502"; floor 0 -> "A-001".
//
//   buildingUnits({ wings: "A, B", fromFloor: 1, toFloor: 15, rows: [{ count: 2, areaSqFt: 1050 }], unitType: "Flat" })
//
// rows are the kinds of flat on every floor, in order: [{ count: 1, areaSqFt: 1050 }, { count: 1, areaSqFt: 1350 }]
// makes flat 01 1,050 sq ft and flat 02 1,350 sq ft on each floor.
// Returns { units, problem }: the units to add, or a sentence saying what to fix.

export const MAX_UNITS = 500;     // the API adds up to 500 at a time
const MAX_FLOOR = 200;

export function wingNames(text) {
  return text.split(/[,\s]+/).map((w) => w.trim().toUpperCase()).filter(Boolean);
}

export function buildingUnits({ wings, fromFloor, toFloor, rows, unitType }) {
  const names = wingNames(wings);
  const from = Number(fromFloor), to = Number(toFloor);
  if (!Number.isInteger(from) || !Number.isInteger(to) || fromFloor === "" || toFloor === "" || from < 0 || to > MAX_FLOOR)
    return { problem: `Enter the floors, from 0 (ground) to ${MAX_FLOOR}.` };
  if (to < from) return { problem: "The top floor must not be lower than the first floor." };
  if (new Set(names).size < names.length) return { problem: "A wing is named twice." };
  if (names.some((w) => w.length > 15)) return { problem: "A wing name can be at most 15 characters." };

  let perFloor = 0;
  for (const r of rows) {
    const count = Number(r.count), area = Number(r.areaSqFt);
    if (!Number.isInteger(count) || count < 1) return { problem: "Enter how many flats of each size are on a floor." };
    if (!(area > 0)) return { problem: "Enter the area of each kind of flat." };
    perFloor += count;
  }
  if (perFloor > 99) return { problem: "A floor can have up to 99 flats." };

  const total = Math.max(names.length, 1) * (to - from + 1) * perFloor;
  if (total > MAX_UNITS) return { problem: `That makes ${total} units. Add up to ${MAX_UNITS} at a time, for example one wing at a time.` };

  const units = [];
  for (const wing of names.length ? names : [""]) {
    for (let floor = from; floor <= to; floor++) {
      let place = 1;
      for (const r of rows) {
        for (let k = 0; k < Number(r.count); k++, place++) {
          units.push({
            unitNumber: (wing ? wing + "-" : "") + floor + String(place).padStart(2, "0"),
            unitType, wing: wing || null, floorNumber: floor, areaSqFt: Number(r.areaSqFt)
          });
        }
      }
    }
  }
  return { units };
}
