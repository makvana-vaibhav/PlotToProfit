import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// A popup over the page, used for the add / edit forms. A short form is a box in the middle;
// a long one (wide) is a sheet that slides in from the right. On phones both come up from the bottom
// (see .modal in styles.css). "photo" is a box that is wide enough for a picture.
//
//   {open && <Modal title="Add units" onClose={() => setOpen(false)}> ...form... </Modal>}
//
// For keyboard and screen reader users: the cursor moves into the first field when it opens,
// Tab stays inside the box, Esc closes it, and the cursor goes back to the button that opened it.
export default function Modal({ title, onClose, children, wide, photo }) {
  const backdrop = useRef(null);
  const box = useRef(null);
  const pressedOnBackdrop = useRef(false);

  useLayoutEffect(() => {
    const element = backdrop.current;
    return () => leave(element, box.current?.scrollTop || 0);
  }, []);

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
    first.focus({ preventScroll: true });
    return () => opener?.focus?.({ preventScroll: true });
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

  // It is drawn at the end of the page (a "portal"), so nothing around it can cut it off
  return createPortal(
    // Clicking the dark background closes the popup, but only when the press started there too:
    // selecting text in a field and letting go outside the box must not throw the form away.
    <div className="modal-backdrop" ref={backdrop}
      onPointerDown={(e) => { pressedOnBackdrop.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (pressedOnBackdrop.current && e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={"modal" + (wide ? " wide" : "") + (photo ? " photo" : "")} role="dialog" aria-modal="true" aria-label={title}
        tabIndex={-1} onKeyDown={keepFocusInside}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

// Lets a closed popup go back the way it came. React has already forgotten it at that moment; what is
// put back here is only the picture of it, for 0.18 seconds, and it can't be clicked or focused.
function leave(element, scrollTop) {
  queueMicrotask(() => {
    if (element.isConnected || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = element.firstElementChild;
    element.classList.add("modal-ghost");
    element.inert = true;
    document.body.append(element);
    box.scrollTop = scrollTop;
    const timing = { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" };
    element.animate({ opacity: [1, 0] }, timing);
    box.animate({ transform: ["none", getComputedStyle(box).getPropertyValue("--leave")] }, timing);
    setTimeout(() => element.remove(), 180);
  });
}
