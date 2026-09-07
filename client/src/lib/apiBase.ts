const configuredApiBase = String(
  import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "",
).trim();

const canonicalProductionHost =
  typeof window !== "undefined" && window.location.hostname === "zcos.online";

export const API_BASE = canonicalProductionHost
  ? ""
  : configuredApiBase.replace(/\/+$/, "");

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}
