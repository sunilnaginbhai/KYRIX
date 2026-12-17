export async function api(path, method = "GET", data) {
  const binary = data instanceof File;
  const response = await fetch("/api" + path, {
    method,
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
