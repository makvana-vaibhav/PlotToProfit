import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

// The site is loaded in two parts: the landing page ("/"), and the app itself (every other page).
// A visitor who only looks at the landing page doesn't download the app, and the other way round.
const Landing = lazy(() => import("./pages/Landing.jsx"));
const AppPages = lazy(() => import("./AppPages.jsx"));

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="*" element={<AppPages />} />
      </Routes>
    </Suspense>
  );
}
