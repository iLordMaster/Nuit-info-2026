import { run } from "./idb";
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
async function checkServer() {
  const started = performance.now();
  const timeout = AbortSignal.timeout(1e4);
  try {
    const res = await fetch(`${API_URL}/health`, { signal: timeout, cache: "no-store" });
    const ms = Math.round(performance.now() - started);
    if (res.ok) return { ok: true, message: `Connected to ${API_URL} (${ms} ms)` };
    if (res.status === 503) return { ok: false, message: `Server at ${API_URL} is up, but its database is not answering` };
    return { ok: false, message: `Server at ${API_URL} answered with error ${res.status}` };
  } catch (e) {
    if (timeout.aborted) return { ok: false, message: `No answer from ${API_URL} after 10 s (server asleep or overloaded?)` };
    try {
      await fetch(`${API_URL}/health`, { mode: "no-cors", cache: "no-store" });
      return { ok: false, message: `Server is up, but it refuses this page: add ${location.origin} to CORS_ORIGINS in server/.env` };
    } catch {
      return { ok: false, message: `Cannot reach ${API_URL}: server not running, wrong address, or network down (${e instanceof Error ? e.message : e})` };
    }
  }
}
async function loadSession() {
  const session = await run("session", "readonly", (s) => s.get("current"));
  return session && session.expiresAt > Date.now() ? session : null;
}
async function logout() {
  await run("session", "readwrite", (s) => s.delete("current"));
}
async function authenticate(mode, username, password) {
  const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const { x, y } = await crypto.subtle.exportKey("jwk", keys.publicKey);
  const body = { username, password, sessionKey: { kty: "EC", crv: "P-256", x, y } };
  let res;
  try {
    res = await fetch(`${API_URL}/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
  } catch {
    throw new Error("Cannot reach the login server");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Login failed (${res.status})`);
  const session = { ...data, keys };
  await run("session", "readwrite", (s) => s.put(session, "current"));
  return session;
}
export {
  API_URL,
  authenticate,
  checkServer,
  loadSession,
  logout
};
