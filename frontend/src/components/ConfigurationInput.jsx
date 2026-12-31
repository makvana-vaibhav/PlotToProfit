import { useId } from "react";
import { CONFIGURATIONS } from "../lib/building.js";

// The configuration of a unit ("2BHK", "Duplex"): the usual ones are offered while typing, any other words are fine.
export default function ConfigurationInput({ unitType, ...input }) {
  const id = useId();
  return (
    <>
      <input name="configuration" list={id} maxLength={30} autoComplete="off" spellCheck={false} {...input} />
      <datalist id={id}>{(CONFIGURATIONS[unitType] || []).map((c) => <option key={c} value={c} />)}</datalist>
    </>
  );
}
