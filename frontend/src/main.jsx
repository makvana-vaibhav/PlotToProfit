import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import App from "./App.jsx";
import { ToastProvider } from "./components/Toast.jsx";
// Anek Latin (with its narrow widths, and the ₹ sign), stored with the app instead of loaded from Google.
import "@fontsource-variable/anek-latin/wdth.css";
import "./styles.css";

// The router gives us page URLs. The pages are listed in App.jsx and AppPages.jsx, so it has just this one entry.
// (createBrowserRouter instead of <BrowserRouter>, because only it can ask before leaving a page
// with unsaved work: see lib/useLeaveWarning.js.)
const router = createBrowserRouter([{ path: "*", element: <App /> }]);

// Starting point of the app: React draws it inside <div id="root"> in index.html.
// ToastProvider gives every page the small pop-up messages.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  </StrictMode>
);
