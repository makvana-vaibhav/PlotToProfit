import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { getUser, homePath } from "./lib/session.js";
import { BUILDER_MENU, SUPERVISOR_MENU, menuFor } from "./lib/menus.js";
import AppLayout from "./components/AppLayout.jsx";
import RequireRole from "./components/RequireRole.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import Login from "./pages/Login.jsx";
import Profile from "./pages/Profile.jsx";
import SignUp from "./pages/SignUp.jsx";

// Builder pages
import Attendance from "./pages/builder/Attendance.jsx";
import Dashboard from "./pages/builder/Dashboard.jsx";
import Expenses from "./pages/builder/Expenses.jsx";
import Materials from "./pages/builder/Materials.jsx";
import More from "./pages/builder/More.jsx";
import ProjectDetails from "./pages/builder/ProjectDetails.jsx";
import Projects from "./pages/builder/Projects.jsx";
import Purchases from "./pages/builder/Purchases.jsx";
import QuotationDetails from "./pages/builder/QuotationDetails.jsx";
import QuotationForm from "./pages/builder/QuotationForm.jsx";
import Quotations from "./pages/builder/Quotations.jsx";
import Reports from "./pages/builder/Reports.jsx";
import SaleDetails from "./pages/builder/SaleDetails.jsx";
import Sales from "./pages/builder/Sales.jsx";
import UnitDetails from "./pages/builder/UnitDetails.jsx";
import Users from "./pages/builder/Users.jsx";
import Wages from "./pages/builder/Wages.jsx";
import WorkerDetails from "./pages/builder/WorkerDetails.jsx";
import Workers from "./pages/builder/Workers.jsx";

// Supervisor pages
import AddExpense from "./pages/supervisor/AddExpense.jsx";
import AddPurchase from "./pages/supervisor/AddPurchase.jsx";
import GiveAdvance from "./pages/supervisor/GiveAdvance.jsx";
import SupervisorHome from "./pages/supervisor/Home.jsx";
import MarkAttendance from "./pages/supervisor/MarkAttendance.jsx";
import MyProject from "./pages/supervisor/MyProject.jsx";

// The landing page loads on its own, only when "/" is opened, so the app stays small.
const Landing = lazy(() => import("./pages/Landing.jsx"));

// Unknown URLs send you to your own home page, or to the login page.
function Start() {
  const user = getUser();
  return <Navigate to={user ? homePath(user.role) : "/login"} replace />;
}

// The profile page is shared: it gets the menu of whoever is logged in.
function ProfileLayout() {
  const user = getUser();
  return <AppLayout menu={menuFor(user?.role)} />;
}

// Every page of the app and its URL (DOCS/04_Build_Plan.md section 2).
// Each role's pages are wrapped in RequireRole, so a supervisor can't open a builder page.
// The S-numbers are the screen numbers in the build plan.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Suspense fallback={null}><Landing /></Suspense>} />            {/* S1 */}
      <Route path="/login" element={<Login />} />                                             {/* S2 */}
      <Route path="/signup" element={<SignUp />} />                                           {/* S29 */}
      <Route path="/forgot-password" element={<ForgotPassword />} />                          {/* S30 */}

      <Route path="/builder" element={<RequireRole role="Builder"><AppLayout menu={BUILDER_MENU} /></RequireRole>}>
        <Route index element={<Dashboard />} />                          {/* S3 */}
        <Route path="projects" element={<Projects />} />                 {/* S4 */}
        <Route path="projects/:id" element={<ProjectDetails />} />       {/* S5, S6 */}
        <Route path="units/:id" element={<UnitDetails />} />             {/* S7 */}
        <Route path="materials" element={<Materials />} />               {/* S8 */}
        <Route path="purchases" element={<Purchases />} />               {/* S9 */}
        <Route path="expenses" element={<Expenses />} />                 {/* S10 */}
        <Route path="workers" element={<Workers />} />                   {/* S11 */}
        <Route path="workers/:id" element={<WorkerDetails />} />         {/* S12 */}
        <Route path="attendance" element={<Attendance />} />             {/* S13 */}
        <Route path="wages" element={<Wages />} />                       {/* S14 */}
        <Route path="sales" element={<Sales />} />                       {/* S15 */}
        <Route path="sales/:id" element={<SaleDetails />} />             {/* S16 */}
        <Route path="reports" element={<Reports />} />                   {/* S17 */}
        <Route path="users" element={<Users />} />                       {/* S18 */}
        <Route path="quotations" element={<Quotations />} />             {/* S26 */}
        <Route path="quotations/new" element={<QuotationForm />} />      {/* S27 */}
        <Route path="quotations/:id" element={<QuotationDetails />} />   {/* S28 */}
        <Route path="quotations/:id/edit" element={<QuotationForm />} /> {/* S27 */}
        <Route path="more" element={<More />} />                         {/* phone "More" tab */}
        <Route path="*" element={<Navigate to="/builder" replace />} />
      </Route>

      <Route path="/supervisor" element={<RequireRole role="Supervisor"><AppLayout menu={SUPERVISOR_MENU} /></RequireRole>}>
        <Route index element={<SupervisorHome />} />                     {/* S19 */}
        <Route path="attendance" element={<MarkAttendance />} />         {/* S20 */}
        <Route path="purchase" element={<AddPurchase />} />              {/* S21 */}
        <Route path="expense" element={<AddExpense />} />                {/* S22 */}
        <Route path="advance" element={<GiveAdvance />} />               {/* S23 */}
        <Route path="project" element={<MyProject />} />                 {/* S24 */}
        <Route path="*" element={<Navigate to="/supervisor" replace />} />
      </Route>

      <Route path="/profile" element={<RequireRole><ProfileLayout /></RequireRole>}>
        <Route index element={<Profile />} />                            {/* S25 */}
      </Route>

      {/* Any unknown URL goes back to the start */}
      <Route path="*" element={<Start />} />
    </Routes>
  );
}
