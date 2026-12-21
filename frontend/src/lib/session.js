// Keeps the logged-in user in the browser's localStorage,
// so they stay logged in after a page refresh.

const TOKEN_KEY = "plottoprofit_token";
const USER_KEY = "plottoprofit_user";

// Called after a successful login or sign-up, with the API's answer.
export function startSession(r) {
  saveSession(r.token, {
    userId: r.userId, fullName: r.fullName, phoneNumber: r.phoneNumber,
    role: r.role, projectId: r.projectId, projectName: r.projectName
  });
}

// user = { userId, fullName, phoneNumber, role, projectId, projectName }
// projectId / projectName are only set for a supervisor (the one project they work on).
export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

// Returns the logged-in user, or null if nobody is logged in.
export function getUser() {
  const saved = localStorage.getItem(USER_KEY);
  return saved ? JSON.parse(saved) : null;
}

// Each role has its own part of the app.
export function homePath(role) {
  if (role === "Builder") return "/builder";
  if (role === "Supervisor") return "/supervisor";
  return "/login";
}
