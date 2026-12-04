import { chunkFile } from "./chunks";
import { VerifiedMap } from "./verified-map";
import { newerEntry, newerToken, signArticle, signEntry, usernameOf, verifyArticle, verifyEntry, verifyProfile } from "./verify";
const views = /* @__PURE__ */ new WeakMap();
function view(doc, name, check, better) {
  let byName = views.get(doc);
  if (!byName) views.set(doc, byName = /* @__PURE__ */ new Map());
  let v = byName.get(name);
  if (!v) {
    v = new VerifiedMap(doc.getMap(name), check, better);
    byName.set(name, v);
  }
  return v;
}
const isVote = (v) => v === -1 || v === 0 || v === 1;
const catalogView = (doc) => view(doc, "catalog", verifyArticle, () => false);
const votesView = (doc, articleId) => view(doc, `votes:${articleId}`, (k, e) => verifyEntry(`votes:${articleId}`, k, e, isVote), newerEntry);
const profilesView = (doc) => view(doc, "profiles", verifyProfile, newerToken);
const ADJECTIVES = ["Curious", "Gentle", "Brave", "Quiet", "Swift", "Clever", "Bright", "Calm", "Bold", "Witty", "Lucky", "Merry", "Noble", "Sunny", "Wise", "Jolly"];
const ANIMALS = ["Otter", "Falcon", "Fox", "Owl", "Panda", "Lynx", "Heron", "Koala", "Badger", "Dolphin", "Raven", "Tiger", "Beaver", "Hedgehog", "Seal", "Wolf"];
function randomName(id) {
  let h = 0;
  for (const c of id) h = h * 31 + c.charCodeAt(0) >>> 0;
  return `${ADJECTIVES[h % ADJECTIVES.length]} ${ANIMALS[(h >>> 4) % ANIMALS.length]} ${(h >>> 8) % 100}`;
}
function displayName(doc, userId) {
  const token = profilesView(doc).valid.get(userId);
  return token ? usernameOf(token) : randomName(userId);
}
async function uploadArticle(doc, session, file, title, summary) {
  const chunks = await chunkFile(file);
  const article = await signArticle(session, {
    id: crypto.randomUUID(),
    title,
    summary,
    uploaderId: session.user.id,
    uploadedAt: Date.now(),
    mime: file.type || "application/octet-stream",
    size: file.size,
    chunks
  });
  doc.getMap("catalog").set(article.id, article);
  return article.id;
}
const lastCounter = /* @__PURE__ */ new Map();
async function writeEntry(doc, scope, current, session, value) {
  const counter = Math.max(current?.counter ?? 0, lastCounter.get(scope) ?? 0) + 1;
  lastCounter.set(scope, counter);
  const entry = await signEntry(session, scope, { userId: session.user.id, value, counter, ts: Date.now() });
  doc.getMap(scope).set(session.user.id, entry);
}
function vote(doc, session, articleId, value) {
  const current = votesView(doc, articleId).valid.get(session.user.id);
  return writeEntry(doc, `votes:${articleId}`, current, session, value);
}
const tally = (entries) => [...entries].reduce((sum, e) => sum + e.value, 0);
export {
  catalogView,
  displayName,
  profilesView,
  randomName,
  tally,
  uploadArticle,
  vote,
  votesView
};
