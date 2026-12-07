import {describe,it,expect} from "vitest";
import {scopedLevelOptions,scopedLevelValue} from "./jenjang-permissions";
const options=[{value:"ula"},{value:"wustho"}];
describe("scoped level editor",()=>{
 it.each(["ula","wustho"])("limits head to %s even on edit",level=>{
 expect(scopedLevelOptions("jenjang_id",options,"kepala_madrasah",level)).toEqual([{value:level}]);
 expect(scopedLevelValue("jenjang_id","","kepala_madrasah",level)).toBe(level);
 });
 it("fails closed without assignment",()=>{expect(scopedLevelOptions("jenjang_id",options,"kepala_madrasah",null)).toEqual([]);expect(scopedLevelValue("jenjang_id","ula","kepala_madrasah",null)).toBe("");});
 it("preserves other roles and fields",()=>{expect(scopedLevelOptions("jenjang_id",options,"admin",null)).toEqual(options);expect(scopedLevelOptions("other",options,"kepala_madrasah","ula")).toEqual(options);expect(scopedLevelValue("jenjang_id","wustho","operator",null)).toBe("wustho");});
});