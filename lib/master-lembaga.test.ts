import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {identityForAuthenticatedUser,INSTITUTION_DOCUMENT_CATEGORIES,AUTHENTICATED_SCHOOL_ROLES} from "./master-lembaga";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
const here=dirname(fileURLToPath(import.meta.url));
describe("Plan 4 institutional master and NIK rules",()=>{
 const ids={nik:"3201123456789012",nomor_kk:"3201987654321000",nisn:"1234567890"};
 for(const role of AUTHENTICATED_SCHOOL_ROLES){
  it("shows complete identity for authenticated "+role,()=>{
   const result=identityForAuthenticatedUser({...ids,foo:"bar",foto_data:Buffer.from([1])},role);
   expect(result).toMatchObject(ids);
   expect(result).not.toHaveProperty("foto_data");
  });
 }
 it("rejects public and unknown principal",()=>{
  expect(()=>identityForAuthenticatedUser(ids,"publik")).toThrow("AUTH_REQUIRED");
  expect(()=>identityForAuthenticatedUser(ids,"")).toThrow("AUTH_REQUIRED");
 });
 it("preserves distinct legal archive categories",()=>{
  expect(INSTITUTION_DOCUMENT_CATEGORIES).toContain("Izin Operasional");
  expect(INSTITUTION_DOCUMENT_CATEGORIES).toContain("SK Pendirian");
 });
 it("protects master API with login before resource routing",()=>{
  const code=readFileSync(join(here,"madrasah-api.ts"),"utf8");
  const entry=code.slice(code.indexOf("export async function handleSchoolApi"));
  expect(entry.indexOf("const actor=await actorFor(request)")).toBeGreaterThan(-1);
  expect(entry.indexOf('if(parts[0]==="santri"')).toBeGreaterThan(entry.indexOf("const actor=await actorFor(request)"));
  expect(entry.indexOf('if(path==="profil"')).toBeGreaterThan(entry.indexOf("const actor=await actorFor(request)"));
  expect(code).not.toContain("maskIdentifier(");
  expect(code).not.toContain("maskTeacherNIK(");
 });
 it("does not invent history when head account changes",()=>{
  const api=readFileSync(join(here,"madrasah-api.ts"),"utf8");
  expect(api).toContain('if(prev&&prev.asatidz_id===asatidz)');
  expect(api).toContain('await db.query("UPDATE kepala_jenjang SET user_id=$2 WHERE id=$1"');
  expect(api).toContain('Tanggal mulai pengganti wajib diisi');
  expect(api).not.toContain('tanggal_selesai=coalesce(tanggal_selesai,greatest(current_date,tanggal_mulai))');
 });
 it("supports admin read-only history without widening scoped access",()=>{
  const api=readFileSync(join(here,"madrasah-api.ts"),"utf8");
  expect(api).toContain('actor.role==="admin"&&new URL(request.url).searchParams.get("riwayat")==="1"');
  expect(api).toContain('history?"":" AND k.aktif"');
 });

});
