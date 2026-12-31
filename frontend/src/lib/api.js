// All calls to the backend go through this file.
// Every request gets the login token, and every error becomes a normal JavaScript Error
// with a readable message, so pages can simply do: try { await post(...) } catch (err) { show(err.message) }

import { clearSession, getToken } from "./session.js";

// Builds "?projectId=3&status=Sold" from { projectId: 3, status: "Sold" }.
// Empty values are left out, so "All" filters can just be "".
function toQueryString(params) {
  const parts = [];
  for (const [key, value] of Object.entries(params || {})) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
  }
  return parts.length ? "?" + parts.join("&") : "";
}

// The API sends every error as { success: 0, message: "..." } (see ApiControllerBase and Program.cs).
function errorMessage(data, status) {
  if (data?.message) return data.message;
  if (status === 403) return "You don't have permission to do that.";
  return "Something went wrong. Please try again.";
}

// Empty form fields are sent as null. Without this, an empty number box ("") would be
// rejected by the API, and an empty optional unit would not mean "whole project".
function emptyToNull(key, value) {
  return value === "" ? null : value;
}

// Sends one request and returns the raw answer. Handles "no server" and "login expired" for every call.
async function send(method, path, headers, body) {
  let response;
  try {
    response = await fetch("/api" + path, {
      method, body, headers: { ...headers, Authorization: "Bearer " + getToken() }
    });
  } catch {
    throw new Error("Cannot reach the server. Is the API running?");
  }

  // Token missing, expired, or the account was changed: log out and go back to the login page.
  if (response.status === 401 && path !== "/auth/login") {
    clearSession();
    window.location.href = "/login";
    throw new Error("Session expired. Please log in again.");
  }
  return response;
}

// Reads the JSON answer, or throws the API's message when the call failed.
async function readJson(response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorMessage(data, response.status));
  return data;
}

async function request(method, path, body) {
  return readJson(body
    ? await send(method, path, { "Content-Type": "application/json" }, JSON.stringify(body, emptyToNull))
    : await send(method, path));
}

// Short helpers used by the pages, e.g. get("/units", { projectId: 1 })
export const get = (path, params) => request("GET", path + toQueryString(params));
export const post = (path, body) => request("POST", path, body);
export const put = (path, body) => request("PUT", path, body);
export const del = (path) => request("DELETE", path);

// Sends one file as a form (multipart). The browser writes the Content-Type itself.
export async function uploadFile(path, file) {
  const form = new FormData();
  form.append("file", file);
  return readJson(await send("POST", path, {}, form));
}

// Downloads a file. A plain link can't be used, because it would not carry the login token,
// so the file is fetched here and the page shows it from memory (see components/Papers.jsx).
export async function getFile(path) {
  const response = await send("GET", path);
  if (!response.ok) return readJson(response); // throws the API's message
  return response.blob();
}
