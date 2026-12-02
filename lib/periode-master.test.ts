import {describe,it,expect} from "vitest";
import {validateRange,validateSemesterWithinYear,preventLinkedIdentityChange,preventOverlap} from "./periode-master";
describe("Master tahun ajaran dan semester",()=>{
 it("menolak tanggal terbalik",()=>expect(()=>validateRange({mulai:"2027-07-01",selesai:"2027-06-01"})).toThrow());
 it("mewajibkan dua tanggal periode baru",()=>expect(()=>validateRange({mulai:"2027-07-01"})).toThrow());
 it("menerima periode lama kosong tanpa mengarang",()=>expect(()=>validateRange({mulai:null,selesai:null},{nama:"lama"})).not.toThrow());
 it("semester di luar tahun ditolak",()=>expect(()=>validateSemesterWithinYear({mulai:"2026-05-01",selesai:"2026-12-31"},{mulai:"2026-07-01",selesai:"2027-06-30"})).toThrow());
 it("semester yang sesuai diterima",()=>expect(()=>validateSemesterWithinYear({mulai:"2026-07-01",selesai:"2026-12-31"},{mulai:"2026-07-01",selesai:"2027-06-30"})).not.toThrow());
 it("identitas semester berelasi dilindungi",()=>expect(()=>preventLinkedIdentityChange({nomor:1},{nomor:2},12,["nomor"])).toThrow());
 it("periode tanpa relasi boleh diperbaiki",()=>expect(()=>preventLinkedIdentityChange({nomor:1},{nomor:2},0,["nomor"])).not.toThrow());
 it("deteksi jadwal semester tumpang tindih",()=>expect(preventOverlap("2026-11-01","2027-02-01","2026-07-01","2026-12-31")).toBe(true));
 it("bukan tumpang tindih jika tidak beririsan",()=>expect(preventOverlap("2027-01-01","2027-06-30","2026-07-01","2026-12-31")).toBe(false));
});
