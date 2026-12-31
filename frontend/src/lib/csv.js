// Downloads a table as a CSV file that opens in Excel.
//
//   downloadCsv("purchases.csv", rows, [
//     { label: "Date", value: (r) => r.entryDate },
//     { label: "Amount", value: (r) => r.amount }
//   ]);
export function downloadCsv(fileName, rows, columns) {
  // Wrap every cell in quotes so commas inside text don't break the columns.
  // Text starting with = + - @ gets a ' in front, so Excel shows it instead of running it as a formula.
  const cell = (value) => {
    let text = String(value ?? "");
    if (typeof value === "string" && /^[=+\-@]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  };

  const lines = [columns.map((c) => cell(c.label)).join(",")];
  for (const row of rows) {
    lines.push(columns.map((c) => cell(c.value(row))).join(","));
  }

  // Create the file in memory and click a hidden link to download it.
  // The "\uFEFF" at the start tells Excel the file is UTF-8, so ₹ and Gujarati text show correctly.
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
}
