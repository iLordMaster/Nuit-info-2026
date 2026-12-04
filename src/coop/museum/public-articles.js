import * as Y from "yjs";
import { sha256 } from "./chunks";
const base = import.meta.env.BASE_URL;
const entries = await fetch(`${base}articles.json`, { cache: "no-cache" }).then((r) => r.ok ? r.json() : []).catch((e) => {
  console.warn("No public/articles.json:", e);
  return [];
});
const publicArticles = entries.map(({ file: _file, ...a }) => ({ ...a, missions: a.missions ?? [], authorId: "", createdAt: 0 }));
const SEED_WAIT_MS = 5e3;
async function readText(file) {
  const res = await fetch(`${base}${file}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  if (!file.toLowerCase().endsWith(".pdf")) return res.text();
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const pdf = await pdfjs.getDocument({ data: await res.arrayBuffer() }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const { items } = await (await pdf.getPage(i)).getTextContent();
    pages.push(items.map((it) => "str" in it ? it.str + (it.hasEOL ? "\n" : "") : "").join(""));
  }
  return pages.join("\n\n").trim();
}
async function seedUpdate(articleId, content) {
  const tmp = new Y.Doc();
  tmp.clientID = parseInt((await sha256(new TextEncoder().encode(content))).slice(0, 8), 16);
  tmp.getText(`gameText:${articleId}`).insert(0, content);
  return Y.encodeStateAsUpdate(tmp);
}
async function seedPublicArticles(doc, ready) {
  if (!entries.length) return;
  await ready;
  await new Promise((r) => setTimeout(r, SEED_WAIT_MS));
  for (const a of entries) {
    if (doc.isDestroyed || doc.getText(`gameText:${a.id}`).length) continue;
    try {
      Y.applyUpdate(doc, await seedUpdate(a.id, await readText(a.file)), "public-seed");
    } catch (e) {
      console.error(`Could not load public article ${a.file}:`, e);
    }
  }
}
export {
  publicArticles,
  seedPublicArticles,
  seedUpdate
};
