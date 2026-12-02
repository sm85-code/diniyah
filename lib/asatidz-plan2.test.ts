import {it,describe,expect} from "vitest";
import {normalizeTeacherNIK,maskTeacherNIK,validateTeacherImportHeaders,teacherCompleteness} from "./asatidz-plan2";
describe("master asatidz plan 2",()=>{
 it("NIK retains leading zeros",()=>{expect(normalizeTeacherNIK("0012345678901234")).toBe("0012345678901234");expect(()=>normalizeTeacherNIK("123")).toThrow();});
 it("masks NIK",()=>{expect(maskTeacherNIK("0012345678901234")).toBe("••••••••••••1234");});
 it("safe Excel matching",()=>{expect(()=>validateTeacherImportHeaders(["nama"],["nama","nomor_induk"])).toThrow();expect(()=>validateTeacherImportHeaders(["id","nama"],["nama"])).not.toThrow();});
 it("reports unfilled metadata",()=>{const c=teacherCompleteness({nama:"Guru",telepon:"082"},0,0);expect(c.filled).toBe(2);expect(c.educationCount).toBe(0);});
});
