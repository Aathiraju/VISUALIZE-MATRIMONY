// The intro video the user recorded on /record-intro, kept in this browser
// (IndexedDB) so later pages (/done) can play it after navigating or a reload.
// Nothing is uploaded (see lib/intro-video-submit.ts).

const DB = "jodii";
const STORE = "intro";
const KEY = "recorded";

/** The intro-style sheet saves "record" here when the user records their own video. */
export function isRecordedIntro(): boolean {
  try {
    return sessionStorage.getItem("jodii:intro-style") === "record";
  } catch {
    return false;
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveRecordedIntro(blob: Blob): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadRecordedIntro(): Promise<Blob | null> {
  const db = await open();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return blob;
}
