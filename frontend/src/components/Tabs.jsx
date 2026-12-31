import { useEffect } from "react";
import { useGlide } from "../lib/useGlide.js";

// A row of tab buttons. Shows which tab is selected; the page decides what to show below.
//
//   <Tabs tabs={["Overview", "Units"]} value={tab} onChange={setTab} counts={{ Units: 20 }} />
//   {tab === "Overview" && <Overview />}
//
// counts (optional) adds a small number after a tab's name, e.g. "Units 20".
// From the keyboard: Tab reaches the open tab, the arrow keys (and Home, End) move between tabs.
export default function Tabs({ tabs, value, onChange, counts }) {
  // The line under the open tab is 100px wide in styles.css and is moved and stretched to fit
  const row = useGlide((glide, tab) => {
    if (tab) glide.style.transform = `translateX(${tab.offsetLeft}px) scaleX(${tab.offsetWidth / 100})`;
  });

  // On a phone the row scrolls sideways: bring the open tab into sight
  useEffect(() => {
    const tab = row.current.querySelector('[aria-selected="true"]');
    if (tab) row.current.scrollLeft = tab.offsetLeft - (row.current.clientWidth - tab.offsetWidth) / 2;
  }, [value, row]);

  function handleKeyDown(e) {
    const at = tabs.indexOf(value);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const index = (next + tabs.length) % tabs.length;
    onChange(tabs[index]);
    e.currentTarget.querySelectorAll("button")[index]?.focus();
  }

  return (
    <div className="tabs" role="tablist" ref={row} onKeyDown={handleKeyDown}>
      {tabs.map((name) => (
        <button key={name} type="button" role="tab" className={name === value ? "active" : ""} aria-selected={name === value}
          tabIndex={name === value ? 0 : -1} onClick={() => onChange(name)}>
          {name}
          {counts?.[name] !== undefined && <span className="count">{counts[name]}</span>}
        </button>
      ))}
      <span className="glide" aria-hidden="true" />
    </div>
  );
}
