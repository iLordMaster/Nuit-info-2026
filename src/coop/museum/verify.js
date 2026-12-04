import { createLocalJWKSet, decodeJwt, importJWK, jwtVerify } from "jose";
import { API_URL } from "./auth";
const ISSUER = "museum-p2p-auth";
const AUDIENCE = "museum-p2p";
const CLOCK_SKEW_MS = 5 * 6e4;
const ECDSA = { name: "ECDSA", hash: "SHA-256" };
let keys = JSON.parse(localStorage.getItem("jwks") ?? "[]");
let refreshing = null;
function refreshKeys() {
  if (!refreshing) {
    refreshing = fetchKeys();
    setTimeout(() => refreshing = null, 6e4);
  }
  return refreshing;
}
async function fetchKeys() {
  try {
    const res = await fetch(`${API_URL}/.well-known/jwks.json`);
    const fresh = (await res.json()).keys;
    const known = new Set(keys.map((k) => k.kid));
    const added = fresh.filter((k) => k.kid && !known.has(k.kid));
    if (!added.length) return false;
    keys = [...keys, ...added];
    localStorage.setItem("jwks", JSON.stringify(keys));
    return true;
  } catch {
    return false;
  }
}
const tokenCache = /* @__PURE__ */ new Map();
function verifyToken(token) {
  let result = tokenCache.get(token);
  if (!result) {
    result = checkToken(token);
    tokenCache.set(token, result);
    void result.then((r) => r || tokenCache.delete(token));
  }
  return result;
}
async function checkToken(token, retried = false) {
  try {
    const { iat } = decodeJwt(token);
    const { payload } = await jwtVerify(token, createLocalJWKSet({ keys }), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["ES256"],
      currentDate: new Date((iat ?? 0) * 1e3)
      // judge it at issue time: signature and claims, not age
    });
    const claims = payload;
    if (typeof claims.sub !== "string" || typeof claims.username !== "string") return null;
    if (typeof claims.iat !== "number" || typeof claims.exp !== "number" || !claims.cnf?.jwk) return null;
    const key = await importJWK({ ...claims.cnf.jwk, alg: "ES256" }, "ES256");
    return { claims, key };
  } catch (error) {
    const code = error.code;
    if (!retried && (code === "ERR_JWKS_NO_MATCHING_KEY" || !keys.length) && await refreshKeys()) {
      return checkToken(token, true);
    }
    return null;
  }
}
const encode = (parts) => new TextEncoder().encode(JSON.stringify(parts));
const toBase64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function sign(session, parts) {
  return toBase64(await crypto.subtle.sign(ECDSA, session.keys.privateKey, encode(parts)));
}
async function verifySigned(token, userId, ts, sig, parts) {
  if (typeof token !== "string" || typeof sig !== "string") return false;
  const verified = await verifyToken(token);
  if (!verified || verified.claims.sub !== userId) return false;
  const { iat, exp } = verified.claims;
  if (ts < iat * 1e3 - CLOCK_SKEW_MS || ts > exp * 1e3 + CLOCK_SKEW_MS) return false;
  try {
    return await crypto.subtle.verify(ECDSA, verified.key, fromBase64(sig), encode(parts));
  } catch {
    return false;
  }
}
const entryParts = (scope, e) => [scope, e.userId, e.value, e.counter, e.ts];
async function signEntry(session, scope, payload) {
  return { ...payload, sig: await sign(session, entryParts(scope, payload)), token: session.token };
}
async function verifyEntry(scope, key, e, isValidValue) {
  if (!e || e.userId !== key || !isValidValue(e.value)) return false;
  if (!Number.isSafeInteger(e.counter) || e.counter < 1 || !Number.isFinite(e.ts)) return false;
  return verifySigned(e.token, e.userId, e.ts, e.sig, entryParts(scope, e));
}
const newerEntry = (a, b) => a.counter > b.counter || a.counter === b.counter && a.sig > b.sig;
const articleParts = (a) => ["catalog", a.id, a.title, a.summary, a.uploaderId, a.uploadedAt, a.mime, a.size, a.chunks];
async function signArticle(session, article) {
  return { ...article, sig: await sign(session, articleParts(article)), token: session.token };
}
async function verifyArticle(key, a) {
  if (!a || a.id !== key || !Array.isArray(a.chunks) || !a.chunks.every((c) => typeof c === "string")) return false;
  if (typeof a.title !== "string" || typeof a.mime !== "string" || !Number.isFinite(a.size) || !Number.isFinite(a.uploadedAt)) return false;
  return verifySigned(a.token, a.uploaderId, a.uploadedAt, a.sig, articleParts(a));
}
const gameParts = (a) => ["gameArticle", a.id, a.title, a.authorId, a.createdAt, a.missions];
async function signGameArticle(session, article) {
  return { ...article, sig: await sign(session, gameParts(article)), token: session.token };
}
const isMission = (m) => {
  const x = m;
  return !!x && typeof x.id === "string" && typeof x.title === "string" && typeof x.description === "string" && Array.isArray(x.rules) && x.rules.length > 0 && x.rules.every((r) => (r?.type === "contains" || r?.type === "notContains") && typeof r.text === "string" && r.text.trim() !== "");
};
async function verifyGameArticle(key, a) {
  if (!a || a.id !== key || typeof a.title !== "string" || !Number.isFinite(a.createdAt)) return false;
  if (!Array.isArray(a.missions) || !a.missions.every(isMission)) return false;
  return verifySigned(a.token, a.authorId, a.createdAt, a.sig, gameParts(a));
}
const completionParts = (c) => ["completion", c.userId, c.missionId, c.articleId, c.ts];
async function signCompletion(session, c) {
  return { ...c, sig: await sign(session, completionParts(c)), token: session.token };
}
async function verifyCompletion(key, c) {
  if (!c || key !== `${c.missionId}/${c.userId}` || typeof c.articleId !== "string" || !Number.isFinite(c.ts)) return false;
  return verifySigned(c.token, c.userId, c.ts, c.sig, completionParts(c));
}
async function verifyProfile(userId, token) {
  return typeof token === "string" && (await verifyToken(token))?.claims.sub === userId;
}
const newerToken = (a, b) => (decodeJwt(a).iat ?? 0) > (decodeJwt(b).iat ?? 0);
const usernameOf = (token) => decodeJwt(token).username;
export {
  newerEntry,
  newerToken,
  signArticle,
  signCompletion,
  signEntry,
  signGameArticle,
  usernameOf,
  verifyArticle,
  verifyCompletion,
  verifyEntry,
  verifyGameArticle,
  verifyProfile,
  verifyToken
};
