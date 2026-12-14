// A row of tab buttons. Shows which tab is selected; the page decides what to show below.
//
//   <Tabs tabs={["Overview", "Units"]} value={tab} onChange={setTab} counts={{ Units: 20 }} />
//   {tab === "Overview" && <Overview />}
//
// counts (optional) adds a small number after a tab's name, e.g. "Units 20".
// From the keyboard: Tab reaches the open tab, the arrow keys (and Home, End) move between tabs.
export default function Tabs({ tabs, value, onChange, counts }) {
  function handleKeyDown(e) {
    const at = tabs.indexOf(value);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const index = (next + tabs.length) % tabs.length;
    onChange(tabs[index]);
    e.currentTarget.children[index]?.focus();
  }

  return (
    <div className="tabs" role="tablist" onKeyDown={handleKeyDown}>
      {tabs.map((name) => (
        <button key={name} type="button" role="tab" className={name === value ? "active" : ""} aria-selected={name === value}
          tabIndex={name === value ? 0 : -1} onClick={() => onChange(name)}>
          {name}
          {counts?.[name] !== undefined && <span className="count">{counts[name]}</span>}
        </button>
      ))}
    </div>
  );
}
