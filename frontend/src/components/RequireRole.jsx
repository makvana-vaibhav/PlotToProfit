import { Navigate } from "react-router-dom";
import { getUser, homePath } from "../lib/session.js";

// Protects a part of the app:
// - nobody logged in            -> go to the login page
// - logged in with another role -> go to that role's own home page
// Without a role (the profile page), any logged-in user may enter.
export default function RequireRole({ role, children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homePath(user.role)} replace />;
  return children;
}
