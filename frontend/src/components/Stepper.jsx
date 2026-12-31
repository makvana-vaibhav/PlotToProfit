import { Minus, Plus } from "lucide-react";

// A small whole number with − and + beside it, e.g. how many floors. It can be typed too.
// Put it in a <Field group>, and give the box its own name with label.
//
//   <Stepper id="floorCount" label="Number of floors" value={form.floorCount} min={1} max={200} onChange={(text) => ...} />
export default function Stepper({ id, name, label, value, min, max, onChange }) {
  const number = Number(value) || 0;
  const step = (by) => onChange(String(Math.min(max, Math.max(min, number + by))));
  return (
    <div className="stepper">
      <button type="button" onClick={() => step(-1)} disabled={number <= min} aria-label={`${label}: one less`}><Minus size={16} aria-hidden="true" /></button>
      <input id={id} name={name || id} aria-label={label} inputMode="numeric" value={value} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => step(1)} disabled={number >= max} aria-label={`${label}: one more`}><Plus size={16} aria-hidden="true" /></button>
    </div>
  );
}
