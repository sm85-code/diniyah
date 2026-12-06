import {describe,it,expect} from "vitest";
import {effectiveRole} from "./rbac";
describe("active role isolation",()=>{
 it("rejects unassigned roles and admin escalation",()=>{expect(effectiveRole("asatidz","admin",["admin"],null)).toBe("asatidz");expect(effectiveRole("wali","operator",["operator"],null)).toBe("wali")});
 it("allows granted roles without combining their scope",()=>{expect(effectiveRole("asatidz","operator",["operator"],null)).toBe("operator");expect(effectiveRole("asatidz","kepala_madrasah",["kepala_madrasah"],"ula")).toBe("kepala_madrasah");expect(effectiveRole("asatidz","kepala_madrasah",["kepala_madrasah"],null)).toBe("asatidz")});
 it("fails closed for legacy and unassigned heads",()=>{expect(effectiveRole("bendahara_khataman",null,[],null)).toBe(null);expect(effectiveRole("kepala_madrasah",null,[],null)).toBe(null)});
});
