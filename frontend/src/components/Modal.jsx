import { useEffect, useRef } from "react";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// A popup box over the page, used for small add / edit forms.
// On phones it slides up from the bottom (see .modal in styles.css).
//
//   {open && <Modal title="Add units" onClose={() => setOpen(false)}> ...form... </Modal>}
//
// For keyboard and screen reader users: the cursor moves into the first field when it opens,
// Tab stays inside the box, Esc closes it, and the cursor goes back to the button that opened it.
export default function Modal({ title, onClose, children, wide }) {
  const box = useRef(null);
  const pressedOnBackdrop = useRef(false);

  // Esc closes the popup.
  useEffect(() => {
    const closeOnEsc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEsc);
    return () => window.removeEventListener("keydown", closeOnEsc);
  }, [onClose]);

  // Focus in on open, back on close. On a computer the cursor goes to the first field;
  // on a touch screen to the box itself, so the keyboard doesn't pop up over the form.
  useEffect(() => {
    const opener = document.activeElement;
    const onComputer = window.matchMedia("(pointer: fine)").matches;
    const first = (onComputer && box.current.querySelector("input:not([type=hidden]), select, textarea")) || box.current;
    first.focus();
    return () => opener?.focus?.();
  }, []);

  // Keep Tab inside the box.
  function keepFocusInside(e) {
    if (e.key !== "Tab") return;
    const items = [...box.current.querySelectorAll(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  return (
    // Clicking the dark background closes the popup, but only when the press started there too:
    // selecting text in a field and letting go outside the box must not throw the form away.
    <div className="modal-backdrop"
      onPointerDown={(e) => { pressedOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (pressedOnBackdrop.current && e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={"modal" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label={title}
        tabIndex={-1} onKeyDown={keepFocusInside}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
