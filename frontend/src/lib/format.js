// Small helpers to show money, areas and dates the Indian way.

// 1250000 -> "₹12,50,000". Amounts with paise get 2 decimals: 21721.5 -> "₹21,721.50".
// A loss shows with a real minus sign: -450000 -> "−₹4,50,000".
export function money(value) {
  const n = round2(value || 0);
  const decimals = Number.isInteger(n) ? 0 : 2;
  const text = Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: 2 });
  return (n < 0 ? "−₹" : "₹") + text;
}

// Big amounts without their paise, for headline figures and long lists: 11980215.62 -> 11980216.
// Below a lakh nothing changes, so wages and dues stay exact.
export function tidy(value) {
  return Math.abs(value) >= 100000 ? Math.round(value) : value;
}

// 1250000 -> "12,50,000" (tables where the ₹ is in the column heading), 5.5 -> "5.5"
export function num(value) {
  return Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

// Big amounts in the words a builder uses: 20255000 -> "2.03 crore", 450000 -> "4.5 lakh".
// Empty for amounts under a lakh, where the exact figure is already short.
export function inWords(value) {
  const n = Math.abs(Number(value || 0));
  const short = (x) => Number(x.toFixed(2)).toLocaleString("en-IN");
  if (n >= 1e7) return short(n / 1e7) + " crore";
  if (n >= 1e5) return short(n / 1e5) + " lakh";
  return "";
}

// 1000 -> "1,000 sq ft"
export function sqft(value) {
  return num(value) + " sq ft";
}

// 1500 -> "1,500 sq yd" (land is measured in square yards, units in square feet)
export function sqyd(value) {
  return num(value) + " sq yd";
}

// 0 -> "Ground floor", 3 -> "Floor 3"
export function floorName(floor) {
  return Number(floor) === 0 ? "Ground floor" : "Floor " + floor;
}

// What kind of unit it is: "2BHK flat", "Shop", "3BHK row house". A "Corner shop" already says it is a shop.
export function unitKind(unit) {
  const type = unit.unitType.toLowerCase(), configuration = unit.configuration || "";
  if (!configuration) return unit.unitType;
  return configuration.toLowerCase().endsWith(type) ? configuration : `${configuration} ${type}`;
}

// percent(1, 4) -> "25%". A share that exists but rounds to 0 shows as "<1%", never "0%".
export function percent(part, whole) {
  if (!whole || !part) return "0%";
  const p = Math.round((part / whole) * 100);
  return p === 0 ? "<1%" : p + "%";
}

// 8.300000000000011 -> 8.3 (money maths in JavaScript leaves tiny leftovers)
export function round2(value) {
  return Math.round(Number(value) * 100) / 100;
}

// plural(1, "unit") -> "1 unit", plural(3, "unit") -> "3 units", plural(2, "entry", "entries") -> "2 entries"
export function plural(count, word, pluralWord = word + "s") {
  return `${num(count)} ${Number(count) === 1 ? word : pluralWord}`;
}

// "2026-12-08" or "2026-12-08T09:12:00Z" -> "08-12-2026". Empty -> "—"
export function showDate(value) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}-${month}-${year}`;
}

// Date object -> "2026-12-08" (the format the API and <input type="date"> use)
export function toIsoDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function today() {
  return toIsoDate(new Date());
}

// Adds (or with a minus number, removes) days: addDays("2026-12-08", -2) -> "2026-12-06"
export function addDays(isoDate, days) {
  const d = new Date(isoDate + "T00:00:00");
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

// How many days from today until a date: tomorrow -> 1, yesterday -> -1
export function daysUntil(isoDate) {
  return Math.round((new Date(isoDate.slice(0, 10) + "T00:00:00") - new Date(today() + "T00:00:00")) / 86400000);
}

// "Good morning" / "Good afternoon" / "Good evening"
export function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

// "Monday, 14 December 2026"
export function longDate() {
  return new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

// The first day of this month: "2026-12-01". Lists of costs start from here by default.
export function monthStart() {
  return today().slice(0, 8) + "01";
}

// Monday of this week. The wages page pays a week at a time.
export function weekStart() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toIsoDate(d);
}
