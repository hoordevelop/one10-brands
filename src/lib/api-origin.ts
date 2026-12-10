/** Public origin of the One10 API. Override with BACKEND_API_URL on the server. */
export const DEFAULT_API_ORIGIN = "http://64.202.190.146:4000";

export function serverApiOrigin() {
  const configured = process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_ORIGIN;
  return configured.replace(/\/$/, "");
}

export function adminPanelUrl() {
  return `${serverApiOrigin()}/admin`;
}
