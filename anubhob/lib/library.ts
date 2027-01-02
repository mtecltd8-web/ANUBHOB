// Books and scans kept on this device (IndexedDB holds large files; localStorage cannot).
let owner = "";
export const setOwner = (id: string) => { owner = id; };
export type Book = { owner?: string; id: number; name: string; file: Blob; text?: string; page: number };
const store = (mode: IDBTransactionMode) => new Promise<IDBObjectStore>((ok, no) => {
  const open = indexedDB.open("anubhob", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("books", { keyPath: "id" });
  open.onsuccess = () => ok(open.result.transaction("books", mode).objectStore("books"));
  open.onerror = () => no(open.error);
});
const wait = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export const books = async () => (await wait((await store("readonly")).getAll() as IDBRequest<Book[]>)).filter((b) => !b.owner || b.owner === owner).sort((a, b) => a.id - b.id);
export const saveBook = async (b: Book) => { await wait((await store("readwrite")).put({ ...b, owner: b.owner ?? owner })); };
export const removeBook = async (id: number) => { await wait((await store("readwrite")).delete(id)); };

// a one page PDF holding a JPEG scan
export function jpegToPdf(jpeg: Uint8Array, width: number, height: number) {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], offsets: number[] = [];
  let size = 0;
  const add = (p: string | Uint8Array) => { const b = typeof p === "string" ? enc.encode(p) : p; parts.push(b); size += b.length; };
  const obj = (n: number, body: string) => { offsets[n] = size; add(`${n} 0 obj\n${body}\nendobj\n`); };
  const h = Math.round((595 * height) / width), draw = `q 595 0 0 ${h} 0 0 cm /I Do Q`;
  add("%PDF-1.4\n");
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, "<</Type/Pages/Kids[3 0 R]/Count 1>>");
  obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
  offsets[4] = size;
  add(`4 0 obj\n<</Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`);
  add(jpeg); add("\nendstream\nendobj\n");
  obj(5, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
  const xref = size;
  add(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
