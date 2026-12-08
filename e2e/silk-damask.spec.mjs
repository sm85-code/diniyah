import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
const pages=["/","/master/santri","/master/wali","/master/asatidz","/master/kelas","/master/riwayat","/akademik/mata-pelajaran","/akademik/kurikulum","/akademik/alokasi-mapel","/akademik/jadwal","/akademik/kalender","/akademik/tahun-ajaran","/akademik/semester","/ujian","/ujian/publikasi","/ujian/kode-akses","/rapor","/pembelajaran","/pembelajaran/presensi","/pembelajaran/jurnal","/pembelajaran/capaian","/pembelajaran/catatan","/pembelajaran/rekap","/pembelajaran/penugasan","/keuangan","/keuangan/transaksi","/keuangan/tagihan","/keuangan/bisyarah","/keuangan/anggaran","/keuangan/akun","/keuangan/kegiatan","/administrasi","/administrasi/pendaftaran","/administrasi/surat","/administrasi/arsip","/pengaturan/jenjang","/pengaturan/profil","/master/jabatan-organisasi","/pengguna","/aktivitas"];
async function check(page,path,info,name){
 const response=await page.goto(base+path,{waitUntil:"domcontentloaded"});
 expect(response?.status(),path).toBe(200);
 await expect(page.locator("h1").first()).toBeVisible();
 await expect(page).not.toHaveURL(/\/masuk$/);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),{message:path+" overflow"}).toBeLessThanOrEqual(2);
 await page.screenshot({path:info.outputPath(name+".png"),animations:"disabled"});
}
for(const [name,viewport] of [["desktop",{width:1366,height:768}],["mobile",{width:412,height:915}]]){
 test("Silk Damask authenticated navigation "+name,async({browser},info)=>{
  test.setTimeout(300000);
  const context=await browser.newContext({viewport});
  await context.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base,httpOnly:true,sameSite:"Lax"}]);
  const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   for(const path of pages)await check(page,path,info,"admin-"+name+"-"+(path==="/"?"dashboard":path.slice(1).replaceAll("/","-")));
   await page.goto(base+"/pengguna");
   await expect(page.getByRole("tab",{name:"Pendaftaran",exact:true})).toBeVisible();
   await expect(page.getByRole("tab",{name:"Undangan",exact:true})).toHaveCount(0);
   await page.getByRole("tab",{name:"Role tambahan",exact:true}).click();
   await expect(page.getByRole("tab",{name:"Role tambahan",exact:true})).toHaveAttribute("aria-selected","true");
   await page.screenshot({path:info.outputPath("grants-"+name+".png"),animations:"disabled"});
   await page.goto(base+"/master/santri");
   await page.getByRole("button",{name:"Tambah",exact:true}).click();
   await expect(page.locator(".app-dialog")).toBeVisible();
   await page.screenshot({path:info.outputPath("dialog-"+name+".png"),animations:"disabled"});
   await page.keyboard.press("Escape");
   expect(errors).toEqual([]);
  }finally{await context.close()}
 });
 test("Silk Damask public and guardian "+name,async({browser},info)=>{
  const context=await browser.newContext({viewport});
  const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.route("**/api/hasil-ujian",route=>route.fulfill({json:{items:[{nama:"QA Santri",periode:"Ujian Semester Ganjil Tahun Ajaran 2099/2100",jenjang:"ula",kelas:"QA A",mapel:"Fiqih",nilai:80}],activePeriods:["Ujian Semester Ganjil Tahun Ajaran 2099/2100"]}}));
   for(const path of ["/masuk","/daftar","/hasil-ujian"]){
    const response=await page.goto(base+path);expect(response?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    await page.screenshot({path:info.outputPath("guest-"+name+"-"+path.slice(1)+".png"),animations:"disabled"});
   }
   await expect(page.getByLabel("Periode ujian")).toBeVisible();
   await page.getByRole("button",{name:"Per mata pelajaran"}).click();
   await expect(page.getByRole("button",{name:"Per mata pelajaran"})).toHaveAttribute("aria-pressed","true");
   await context.addCookies([{name:"diniyah_session",value:"fixture-wali",url:base,httpOnly:true,sameSite:"Lax"}]);
   await page.goto(base+"/portal");
   await expect(page.locator("h1").first()).toBeVisible();
   await page.screenshot({path:info.outputPath("guardian-"+name+".png"),animations:"disabled"});
   expect(errors).toEqual([]);
  }finally{await context.close()}
 });
}
