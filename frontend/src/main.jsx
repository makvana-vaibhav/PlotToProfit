import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { ToastProvider } from "./components/Toast.jsx";
// Anek Latin (with its narrow widths, and the ₹ sign), stored with the app instead of loaded from Google.
import "@fontsource-variable/anek-latin/wdth.css";
import "./styles.css";

// Starting point of the app: React draws <App /> inside <div id="root"> in index.html.
// BrowserRouter gives us page URLs, ToastProvider gives every page the small pop-up messages.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <App />
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
);
