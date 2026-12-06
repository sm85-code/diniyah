import {codeHash,sealCode} from "./exam-access-crypto";
/** Bulk restore of encrypted access codes ("tempel sekaligus"). Codes are matched to participants only through the stored hash. */
export const BULK_MAX_TEXT=200_000;
export const BULK_MAX_CODES=1000;
const TOKEN=/(?<![0-9a-fA-F])[0-9a-fA-F]{32}(?![0-9a-fA-F])/g;
export type BulkSummary={restored:number;already:number;notMatched:number;duplicates:number;unmatched:string[]};
type Queryable={query:(sql:string,args?:unknown[])=>Promise<{rows:any[];rowCount:number|null}>};
/** Unique 32-hex tokens in order of appearance (lower-cased); returns the number of repeated tokens too. */
export function extractCodes(text:string):{codes:string[];duplicates:number}{
 const seen=new Set<string>();let duplicates=0;
 for(const m of text.match(TOKEN)??[]){const c=m.toLowerCase();if(seen.has(c))duplicates++;else seen.add(c)}
 return {codes:[...seen],duplicates};
}
/** Only a short prefix is ever shown for codes that matched nothing. */
export const maskCode=(code:string)=>code.slice(0,4)+"…";
type Row={id:string;kode_hash:string;kode_encrypted:string|null};
/** Pure matching: tries every candidate against the hashes of the rows in scope. */
export function matchCodes(codes:string[],rows:Row[]){
 const byHash=new Map(rows.map(r=>[r.kode_hash,r]));
 const toRestore:{row:Row;code:string}[]=[];const already:string[]=[];const unmatched:string[]=[];
 for(const code of codes){const row=byHash.get(codeHash(code));
  if(!row)unmatched.push(code);else if(row.kode_encrypted)already.push(code);else toRestore.push({row,code})}
 return {toRestore,already,unmatched};
}
/**
 * Runs inside the caller's transaction. Never inserts or changes a hash: a participant is restored only when the
 * pasted code hashes to the hash already stored for it, and only while kode_encrypted is still empty.
 */
export async function restoreBulk(c:Queryable,jenjang:string|null,text:string):Promise<BulkSummary>{
 const {codes,duplicates}=extractCodes(text);
 const rows=(await c.query("SELECT u.id,a.kode_hash,a.kode_encrypted FROM ujian_peserta u JOIN santri_master s ON s.id=u.santri_id JOIN ujian_periode p ON p.id=u.periode_id JOIN kelas k ON k.id=u.kelas_id JOIN ujian_akses_hasil a ON a.peserta_id=u.id WHERE u.status='Terdaftar' AND ($1::text IS NULL OR p.jenjang_id=$1) ORDER BY u.id FOR UPDATE OF a",[jenjang])).rows as Row[];
 const {toRestore,already,unmatched}=matchCodes(codes,rows);
 let restored=0,alreadyN=already.length;
 for(const {row,code} of toRestore){
  const q=await c.query("UPDATE ujian_akses_hasil SET kode_encrypted=$1 WHERE peserta_id=$2 AND kode_hash=$3 AND kode_encrypted IS NULL",[sealCode(code,row.id),row.id,row.kode_hash]);
  if(q.rowCount)restored++;else alreadyN++;
 }
 return {restored,already:alreadyN,notMatched:unmatched.length,duplicates,unmatched:unmatched.slice(0,20).map(maskCode)};
}
