import { createContext, useCallback, useContext, useState } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";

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
    // Remove the message again after 3.5 seconds.
    setTimeout(() => setMessages((list) => list.filter((m) => m.id !== id)), 3500);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* aria-live: screen readers read new messages out loud */}
      <div className="toasts" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={"toast" + (m.isError ? " error" : "")} role={m.isError ? "alert" : "status"}>
            {m.isError ? <CircleAlert size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
            {m.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
