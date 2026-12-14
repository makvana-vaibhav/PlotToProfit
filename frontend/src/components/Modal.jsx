import { useEffect } from "react";
import { X } from "lucide-react";

// A popup box over the page, used for small add / edit forms.
// On phones it slides up from the bottom (see .modal in styles.css).
//
//   {open && <Modal title="Add units" onClose={() => setOpen(false)}> ...form... </Modal>}
export default function Modal({ title, onClose, children, wide }) {
  // The Esc key closes the popup too.
  useEffect(() => {
    const closeOnEsc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEsc);
    return () => window.removeEventListener("keydown", closeOnEsc);
  }, [onClose]);

  return (
    // Clicking the dark background closes the popup...
    <div className="modal-backdrop" onClick={onClose}>
      {/* ...but clicks inside the box must not reach the background. */}
      <div className={"modal" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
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
