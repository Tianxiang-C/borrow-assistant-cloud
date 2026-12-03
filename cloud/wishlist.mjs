// Single-owner wishlist. No library transactions or reminder mutations.
const error=(code,status=400)=>Object.assign(Error(code),{code,status});
const fields={title:200,author:160,isbn:32,call_number:100,barcode:80,location:160,floor:16,note:1000};
const uuid=s=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function floorOf(location){
 const m=String(location||"").match(/(?:第\s*)?([一二三四五六七八九十]|\d{1,2})\s*(?:楼|层|[Ff]\b)/);
 if(!m)return "";
 const n="一二三四五六七八九十".indexOf(m[1])+1;
 return (n||Number(m[1]))+"楼";
}
export function cleanWishlist(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw error("wishlist-invalid");
 const out={};
 for(const [key,max] of Object.entries(fields)){
  const v=input[key]??"";
  if(typeof v!=="string"||v.trim().length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw error("wishlist-invalid");
  out[key]=v.trim();
 }
 if(!out.title)throw error("wishlist-title-required");
 if(out.barcode&&!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(out.barcode))throw error("invalid-barcode");
 out.isbn=out.isbn.replace(/[\s-]/g,"").toUpperCase();
 if(out.isbn&&!/^(?:\d{9}[\dX]|\d{13})$/.test(out.isbn))throw error("wishlist-invalid-isbn");
 out.floor=out.floor||floorOf(out.location);
 return out;
}
export async function ensureWishlist(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS wishlist(id TEXT PRIMARY KEY,title TEXT NOT NULL,author TEXT NOT NULL,isbn TEXT NOT NULL,call_number TEXT NOT NULL,barcode TEXT NOT NULL,location TEXT NOT NULL,floor TEXT NOT NULL,note TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1)").run();
 await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS wishlist_barcode_unique ON wishlist(barcode) WHERE barcode<>''").run();
 await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS wishlist_metadata_unique ON wishlist(title,author,isbn,call_number,location) WHERE barcode=''").run();
}
const keys=Object.keys(fields);
const vals=book=>keys.map(k=>book[k]);
const all=async stmt=>(await stmt.all()).results||[];
export async function listWishlist(db){
 await ensureWishlist(db);
 return all(db.prepare("SELECT * FROM wishlist ORDER BY created_at DESC,id DESC"));
}
export async function saveWishlist(db,input,now=new Date()){
 if(input?.confirm!==true)throw error("confirmation-required");
 const book=cleanWishlist(input),stamp=now.toISOString();
 const id=input.id;
 if(!uuid(id))throw error("wishlist-invalid");
 await ensureWishlist(db);
 if(input.revision===undefined){
  // Retry-safe: same client request ID cannot create a second row.
  const result=await db.prepare("INSERT OR IGNORE INTO wishlist(id,"+keys.join(",")+",created_at,updated_at,revision) VALUES("+Array(12).fill("?").join(",")+")").bind(id,...vals(book),stamp,stamp,1).run();
  if(result.meta?.changes===1)return {id,revision:1};
  const old=(await all(db.prepare("SELECT * FROM wishlist WHERE id=?").bind(id)))[0];
  if(old&&keys.every(k=>old[k]===book[k]))return {id,revision:old.revision};
  throw error("wishlist-duplicate",409);
 }
 if(!Number.isSafeInteger(input.revision)||input.revision<1)throw error("wishlist-invalid");
 const result=await db.prepare("UPDATE OR IGNORE wishlist SET "+keys.map(k=>k+"=?").join(",")+",updated_at=?,revision=revision+1 WHERE id=? AND revision=?").bind(...vals(book),stamp,id,input.revision).run();
 if(result.meta?.changes===1)return {id,revision:input.revision+1};
 const old=(await all(db.prepare("SELECT revision FROM wishlist WHERE id=?").bind(id)))[0];
 throw error(old?.revision===input.revision?"wishlist-duplicate":"record-changed",409);
}
export async function removeWishlist(db,input){
 if(input?.confirm!==true)throw error("confirmation-required");
 if(!uuid(input.id)||!Number.isSafeInteger(input.revision)||input.revision<1)throw error("wishlist-invalid");
 await ensureWishlist(db);
 const result=await db.prepare("DELETE FROM wishlist WHERE id=? AND revision=?").bind(input.id,input.revision).run();
 if(result.meta?.changes!==1)throw error("record-changed",409);
 return {deleted:true};
}
