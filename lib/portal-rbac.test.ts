import {describe,it,expect,vi,beforeEach} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("./db",()=>({pool:{query:vi.fn()}}));
vi.mock("./school-auth",()=>({getActor:vi.fn()}));
import {pool} from "./db";
import {getActor} from "./school-auth";
import {handlePortalApi} from "./portal-api";
describe("portal wali rejection",()=>{
 beforeEach(()=>{vi.resetAllMocks();vi.mocked(getActor).mockResolvedValue({id:"wali",username:"uji",displayName:"Uji",role:"wali",jenjangId:null});});
 it("returns 404 for unrelated valid student UUID instead of rejecting promise",async()=>{
 const query=vi.mocked(pool.query);
 query.mockResolvedValueOnce({rowCount:1,rows:[{id:"wali"}]} as any).mockResolvedValueOnce({rowCount:0,rows:[]} as any);
 const res=await handlePortalApi(new Request("https://example.test/api/portal/anak/2486f6ca-781e-454a-92cd-c59fc0087e97"));
 expect(res.status).toBe(404);expect(await res.json()).toEqual({error:"Santri tidak terhubung dengan akun wali ini"});expect(query).toHaveBeenCalledTimes(2);
 });
 it("returns 400 for malformed ID",async()=>{
 vi.mocked(pool.query).mockResolvedValueOnce({rowCount:1,rows:[{id:"wali"}]} as any);
 expect((await handlePortalApi(new Request("https://example.test/api/portal/anak/invalid"))).status).toBe(400);
 });
});