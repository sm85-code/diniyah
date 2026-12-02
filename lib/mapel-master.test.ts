import {describe,it,expect} from "vitest";
import {validateMapelChange} from "./mapel-master";
const base={kode:"A",nama:"Akhlaq",jenjang_id:"ula",urutan:1,aktif:true};
describe("Master 8",()=>{
 it("allows metadata updates",()=>expect(()=>validateMapelChange({...base,kelompok:"Agama"},base,3)).not.toThrow());
 it("blocks linked identity changes",()=>{expect(()=>validateMapelChange({...base,kode:"B"},base,1)).toThrow();expect(()=>validateMapelChange({...base,jenjang_id:"wustho"},base,1)).toThrow();});
 it("protects linked records",()=>expect(()=>validateMapelChange({...base,aktif:false},base,1)).toThrow());
 it("allows unused deactivation",()=>expect(()=>validateMapelChange({...base,aktif:false},base,0)).not.toThrow());
 it("validates order",()=>expect(()=>validateMapelChange({...base,urutan:0},null,0)).toThrow());
});
