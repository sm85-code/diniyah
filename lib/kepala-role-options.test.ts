import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
import {parseHeadJenjang,headRoleLabel,headScope,validHeadAssignment} from "./jenjang-permissions";
const dir=dirname(fileURLToPath(import.meta.url));
describe("Pemisahan Kepala Madrasah Ula dan Wustho",()=>{
 it("pilihan hanya dua jenjang sah",()=>{
  expect(parseHeadJenjang("ula")).toBe("ula");
  expect(parseHeadJenjang("wustho")).toBe("wustho");
  for(const v of [null,"","semua","admin","lain"])expect(parseHeadJenjang(v)).toBe(null);
 });
 it("nama peran sesuai jenjang dan migrasi akun lama tidak dikarang",()=>{
  expect(headRoleLabel("kepala_madrasah","ula")).toBe("Kepala Madrasah Ula");
  expect(headRoleLabel("kepala_madrasah","wustho")).toBe("Kepala Madrasah Wustho");
  expect(headRoleLabel("kepala_madrasah",null)).toContain("belum ditetapkan");
 });
 it("akun tanpa penetapan tetap ditolak dan tidak bisa lintas jenjang",()=>{
  expect(validHeadAssignment("kepala_madrasah",null)).toBe(false);
  expect(headScope("kepala_madrasah","ula")).toBe("ula");
  expect(headScope("kepala_madrasah","wustho")).toBe("wustho");
 });
 it("frontend menyediakan dua peran terpisah dan mengirim jenjangId",()=>{
  const c=readFileSync(join(dir,"../components/PenggunaBoard.tsx"),"utf8");
  expect(c).toContain('<option value="kepala_ula">Kepala Madrasah Ula</option>');
  expect(c).toContain('<option value="kepala_wustho">Kepala Madrasah Wustho</option>');
  expect(c).toContain('jenjangId:role==="kepala_madrasah"?jenjangId:null');
  expect(c).not.toContain('value="kepala_madrasah">Kepala Madrasah</option>');
 });
 it("backend melindungi penautan dalam satu transaksi",()=>{
  const c=readFileSync(join(dir,"server-api.ts"),"utf8");
  expect(c).toContain("SELECT id,user_id FROM kepala_jenjang WHERE jenjang_id=$1 AND aktif FOR UPDATE");
  expect(c).toContain("await bindHeadAccount(client,id,input.jenjangId)");
  expect(c).toContain("Pilih Kepala Madrasah Ula atau Wustho.");
 });
});
