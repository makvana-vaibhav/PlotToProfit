import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { getUser, homePath } from "./lib/session.js";
import { menuFor } from "./lib/menus.js";
import AppLayout from "./components/AppLayout.jsx";
import RequireRole from "./components/RequireRole.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import Login from "./pages/Login.jsx";
import Profile from "./pages/Profile.jsx";
import SignUp from "./pages/SignUp.jsx";

// Builder pages. The accountant uses most of them too (see sharedPages below).
import Approvals from "./pages/builder/Approvals.jsx";
import Attendance from "./pages/builder/Attendance.jsx";
import Dashboard from "./pages/builder/Dashboard.jsx";
import Expenses from "./pages/builder/Expenses.jsx";
import Funds from "./pages/builder/Funds.jsx";
import LandDetails from "./pages/builder/LandDetails.jsx";
import Lands from "./pages/builder/Lands.jsx";
import LayoutBuilder from "./pages/builder/LayoutBuilder.jsx";
import Materials from "./pages/builder/Materials.jsx";
import More from "./pages/builder/More.jsx";
import ProjectDetails from "./pages/builder/ProjectDetails.jsx";
import Projects from "./pages/builder/Projects.jsx";
import Purchases from "./pages/builder/Purchases.jsx";
import Reports from "./pages/builder/Reports.jsx";
import SaleDetails from "./pages/builder/SaleDetails.jsx";
import Sales from "./pages/builder/Sales.jsx";
import UnitDetails from "./pages/builder/UnitDetails.jsx";
import Users from "./pages/builder/Users.jsx";
import Wages from "./pages/builder/Wages.jsx";
import WorkerDetails from "./pages/builder/WorkerDetails.jsx";
import Workers from "./pages/builder/Workers.jsx";

// Accountant and supervisor pages
import AccountantHome from "./pages/accountant/Home.jsx";
import SupervisorHome from "./pages/supervisor/Home.jsx";
import MarkAttendance from "./pages/supervisor/MarkAttendance.jsx";
import MaterialReceived from "./pages/supervisor/MaterialReceived.jsx";
import MyProject from "./pages/supervisor/MyProject.jsx";

// The landing page loads on its own, only when "/" is opened, so the app stays small.
const Landing = lazy(() => import("./pages/Landing.jsx"));

// Unknown URLs send you to your own home page, or to the login page.
function Start() {
  const user = getUser();
  return <Navigate to={user ? homePath(user.role) : "/login"} replace />;
}

// A role's pages: only that role may enter, with that role's menu around them.
// Without a role (the profile page) any logged-in user may enter, with their own menu.
function Area({ role }) {
  return <RequireRole role={role}><AppLayout menu={menuFor(role || getUser()?.role)} /></RequireRole>;
}

// Pages the builder and the accountant both use, at /builder/... and at /accountant/...
// The pages themselves hide what an accountant may not do or see (isBuilder() in lib/session.js),
// and their links stay in the same part of the app (inArea()).
const sharedPages = (
  <>
    <Route path="lands" element={<Lands />} />
    <Route path="lands/:id" element={<LandDetails />} />
    <Route path="projects" element={<Projects />} />
    <Route path="projects/:id" element={<ProjectDetails />} />
    <Route path="units/:id" element={<UnitDetails />} />
    <Route path="approvals" element={<Approvals />} />
    <Route path="materials" element={<Materials />} />
    <Route path="purchases" element={<Purchases />} />
    <Route path="expenses" element={<Expenses />} />
    <Route path="workers" element={<Workers />} />
    <Route path="workers/:id" element={<WorkerDetails />} />
    <Route path="attendance" element={<Attendance />} />
    <Route path="wages" element={<Wages />} />
    <Route path="sales" element={<Sales />} />
    <Route path="sales/:id" element={<SaleDetails />} />
    <Route path="funds" element={<Funds />} />
    <Route path="reports" element={<Reports />} />
    <Route path="more" element={<More />} />                              {/* phone "More" tab */}
  </>
);

// Every page of the app and its URL (DOCS/06_Rebuild_Plan.md).
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Suspense fallback={null}><Landing /></Suspense>} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route path="/builder" element={<Area role="Builder" />}>
        <Route index element={<Dashboard />} />
        {sharedPages}
        {/* Only the builder makes buildings and units, and gives out logins */}
        <Route path="projects/:id/buildings/new" element={<LayoutBuilder />} />
        <Route path="projects/:id/buildings/:buildingId/units" element={<LayoutBuilder />} />
        <Route path="users" element={<Users />} />
        <Route path="*" element={<Navigate to="/builder" replace />} />
      </Route>

      <Route path="/accountant" element={<Area role="Accountant" />}>
        <Route index element={<AccountantHome />} />
        {sharedPages}
        <Route path="*" element={<Navigate to="/accountant" replace />} />
      </Route>

      <Route path="/supervisor" element={<Area role="Supervisor" />}>
        <Route index element={<SupervisorHome />} />
        <Route path="attendance" element={<MarkAttendance />} />
        <Route path="material" element={<MaterialReceived />} />
        <Route path="project" element={<MyProject />} />
        <Route path="*" element={<Navigate to="/supervisor" replace />} />
      </Route>

      <Route path="/profile" element={<Area />}>
        <Route index element={<Profile />} />
      </Route>

      {/* Any unknown URL goes back to the start */}
      <Route path="*" element={<Start />} />
    </Routes>
  );
}
