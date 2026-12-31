import { createContext, useCallback, useContext, useState } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";

// Small pop-up messages ("Sale saved.", or an error).
// Any page can show one with:
//   const toast = useToast();
//   toast("Saved.");          // green tick
//   toast(err.message, true); // red warning
const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [messages, setMessages] = useState([]);

  const showToast = useCallback((text, isError) => {
    const id = Date.now() + Math.random();
    setMessages((list) => [...list, { id, text, isError }]);
    // A message goes away after 3.5 seconds. An error stays until it is closed, so it can't be missed.
    if (!isError) setTimeout(() => close(id), 3500);
  }, []);

  // First it slides away (.leaving in styles.css), then it is taken off the list
  function close(id) {
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, leaving: true } : m)));
    setTimeout(() => setMessages((list) => list.filter((m) => m.id !== id)), 220);
  }

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* Screen readers read new messages out loud: errors at once (alert), others politely (status) */}
      <div className="toasts">
        {messages.map((m) => (
          <div key={m.id} className={"toast" + (m.isError ? " error" : "") + (m.leaving ? " leaving" : "")} role={m.isError ? "alert" : "status"}>
            {m.isError ? <CircleAlert size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
            {m.text}
            {m.isError && (
              <button type="button" className="toast-close" onClick={() => close(m.id)} aria-label="Close message">
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
