import {describe,it,expect} from "vitest";import {MONEY_CONFIG,FINANCE_LINKS} from "./keuangan-ui";
describe("Plan6 finance UI definitions",()=>{
 it("keeps books and invoices separate",()=>{expect(MONEY_CONFIG.transaksi.readOnlyAfterPost).toBe(true);expect(MONEY_CONFIG.tagihan.fields.map(x=>x.name)).toContain("santri_id")});
 it("covers cash, tuition, allowances and budget",()=>{expect(FINANCE_LINKS.map(x=>x.href)).toContain("/keuangan/bisyarah");expect(MONEY_CONFIG.akun.fields.find(x=>x.name==="jenis")?.options).toContain("Bank");expect(MONEY_CONFIG.anggaran.fields.map(x=>x.name)).toContain("nilai")});
});