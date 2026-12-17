const apiOrigin = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export function apiUrl(path) {
  return apiOrigin + (path.startsWith("/") ? path : "/" + path);
}

export async function api(path, method = "GET", data) {
  const binary = data instanceof File;
  const response = await fetch(apiUrl("/api" + path), {
    method,
    credentials: "include",
    headers: {
      "X-StudyPilot": "1",
      "Content-Type": binary ? "application/octet-stream" : "application/json",
    },
    body: binary ? data : JSON.stringify(data),
  });
  if (response.status === 204) return;
  const json = await response.json().catch(() => null);
  if (!response.ok) throw Error(json?.error || "Please sign in again.");
  return json;
}
