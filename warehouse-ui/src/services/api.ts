export const API_BASE = import.meta.env.VITE_API_BASE_URL.replace(
  /\/$/,
  "",
).replace(/\/api$/, "");
let access = sessionStorage.getItem("access");
let refreshing: Promise<boolean> | null = null;
export function clearTokens() {
  access = null;
  sessionStorage.removeItem("access");
  sessionStorage.removeItem("refresh");
}
export function saveTokens(tokens: { access: string; refresh: string }) {
  access = tokens.access;
  sessionStorage.setItem("access", access);
  sessionStorage.setItem("refresh", tokens.refresh);
}
async function refresh() {
  const token = sessionStorage.getItem("refresh");
  if (!token) return false;
  try {
    const response = await fetch(`${API_BASE}/api/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: token }),
    });
    if (!response.ok) return false;
    const data = await response.json();
    access = data.access;
    sessionStorage.setItem("access", data.access);
    return true;
  } catch {
    return false;
  }
}
function message(data: unknown): string {
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.map(message).join(" ");
  if (data && typeof data === "object")
    return Object.entries(data)
      .map(
        ([key, value]) =>
          `${key === "detail" ? "" : key + ": "}${message(value)}`,
      )
      .join(" ");
  return "Request failed. Please try again.";
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(access ? { Authorization: `Bearer ${access}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 401 && !path.includes("/auth/login/") && retry) {
    refreshing ??= refresh().finally(() => {
      refreshing = null;
    });
    if (await refreshing) return api<T>(path, options, false);
    clearTokens();
    window.dispatchEvent(new Event("session-expired"));
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(message(data));
  return data as T;
}
export const post = <T>(path: string, data: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(data) });
