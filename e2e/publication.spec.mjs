import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
async function actor(browser,role,viewport){
 const context=await browser.newContext({viewport});
 await context.addCookies([{name:"diniyah_session",value:"fixture-"+role,url:base,httpOnly:true,sameSite:"Lax"}]);
 return context;
}
async function pick(page){
 const select=page.locator("select").first();
 await expect(select.locator("option").filter({hasText:"QA A · QA Mapel A"})).toHaveCount(1);
 await select.selectOption({label:await select.locator("option").filter({hasText:"QA A · QA Mapel A"}).textContent()});
 await expect(page.getByRole("textbox",{name:"QA Santri Ujian",exact:true})).toBeVisible();
}
async function layout(page,testInfo,name){
 const sizes=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
 expect(sizes.scroll).toBeLessThanOrEqual(sizes.width+2);
 await page.screenshot({path:testInfo.outputPath(name+".png"),fullPage:true,animations:"disabled"});
}
async function save(page,button){
 const response=page.waitForResponse(r=>r.url().endsWith("/api/publikasi-ujian")&&r.request().method()==="POST");
 await page.getByRole("button",{name:button,exact:true}).click();
 const result=await response;expect(result.status(),await result.text()).toBe(200);
}
test("alur publikasi internal dan publik, desktop dan mobile",async({browser},info)=>{
 const anon=await browser.newContext();const guest=await anon.newPage();
 await guest.goto(base+"/ujian/publikasi");await expect(guest).toHaveURL(/\/masuk$/);await anon.close();
 const teacher=await actor(browser,"asatidz",{width:412,height:915});const t=await teacher.newPage();
 const errors=[];t.on("pageerror",e=>errors.push(e.message));
 await t.goto(base+"/ujian");await expect(t).toHaveURL(/\/ujian\/publikasi$/);
 await expect(t.getByRole("heading",{name:"Input Nilai",exact:true})).toBeVisible();
 await t.goto(base+"/ujian/nilai");await expect(t).toHaveURL(/\/ujian\/publikasi$/);
 const nav=t.locator("#diniyah-navigation");await expect(nav.getByRole("link",{name:"Input Nilai",exact:true})).toHaveCount(1);
 await expect(nav.getByRole("link",{name:"Ujian",exact:true})).toHaveCount(0);await expect(nav.getByRole("link",{name:"Publikasi Hasil Ujian"})).toHaveCount(0);
 await pick(t);
 await expect(t.getByText("Buka halaman publik")).toHaveCount(0);await expect(t.getByRole("textbox",{name:"Alasan tindakan"})).toHaveCount(0);
 await expect(t.locator("select").first().locator("option")).toHaveCount(2);
 await expect(t.getByRole("button",{name:"publikasi",exact:true})).toHaveCount(0);
 await t.getByRole("textbox",{name:"QA Santri Ujian",exact:true}).fill("-");await save(t,"Simpan nilai");
 await expect(t.getByRole("textbox",{name:"QA Santri Ujian",exact:true})).toHaveValue("-");
 await expect(t.getByText("Peserta: 1 · Lengkap: 0")).toBeVisible();
 await t.getByRole("textbox",{name:"QA Santri Ujian",exact:true}).fill("80");await save(t,"Simpan nilai");
 await expect(t.getByText("Peserta: 1 · Lengkap: 1")).toBeVisible();
 await t.getByRole("spinbutton",{name:"QA Santri PG benar"}).fill("0");await t.getByRole("spinbutton",{name:"QA Santri PG kosong"}).fill("2");
 await save(t,"Simpan detail koreksi");await expect(t.getByRole("spinbutton",{name:"QA Santri PG benar"})).toHaveValue("0");await expect(t.getByRole("spinbutton",{name:"QA Santri Nilai esai"})).toHaveValue("");
 await layout(t,info,"guru-mobile");
 const admin=await actor(browser,"admin",{width:1366,height:768});const a=await admin.newPage();a.on("pageerror",e=>errors.push(e.message));
 await a.goto(base+"/ujian/publikasi");await pick(a);
 await expect(a.getByRole("heading",{name:"Input Nilai & Publikasi",exact:true})).toBeVisible();
 await a.getByLabel("Santri untuk pratinjau").selectOption({label:"QA Santri"});await expect(a.getByRole("heading",{name:"QA Santri"})).toBeVisible();
 await a.getByLabel("Alasan tindakan").fill("QA fixture");await save(a,"verifikasi");await expect(a.getByText("Peserta: 1 · Lengkap: 1 · Status: Terverifikasi")).toBeVisible();
 await save(a,"publikasi");await expect(a.getByText("Peserta: 1 · Lengkap: 1 · Status: Dipublikasikan")).toBeVisible();
 await layout(a,info,"admin-desktop-published");
 await a.setViewportSize({width:412,height:915});await layout(a,info,"admin-mobile-published");
 await t.reload();await pick(t);await t.getByRole("textbox",{name:"QA Santri Ujian",exact:true}).fill("90");await save(t,"Simpan nilai");
 await expect(t.getByText("Ada perubahan nilai setelah publikasi, perlu verifikasi dan publikasi ulang.")).toBeVisible();
 await a.reload();await pick(a);await expect(a.getByText("Ada perubahan nilai setelah publikasi, perlu verifikasi dan publikasi ulang.")).toBeVisible();await a.getByLabel("Alasan tindakan").fill("QA tarik");await save(a,"tarik");await expect(a.getByText("Peserta: 1 · Lengkap: 1 · Status: Ditarik")).toBeVisible();
 await layout(a,info,"admin-mobile-withdrawn");expect(errors).toEqual([]);await teacher.close();await admin.close();
});
