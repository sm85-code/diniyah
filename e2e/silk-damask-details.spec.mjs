import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
const child={id:"qa-child",nama:"QA Anak",kelas:"QA A",nis:"QA-001",hubungan:"Anak"};
const detail={santri:child,riwayat:[{tahun_ajaran:"2099/2100",kelas:"QA A",jenjang_id:"ula",status:"Aktif"}],jadwal:[{hari:1,mulai:"08:00",selesai:"09:00",mapel:"Fiqih",pengajar:"QA Guru"}],presensi:[{tanggal:"2099-11-01",status:"Hadir"}],tagihan:[{id:"t",nama:"QA Iuran",tahun_ajaran:"2099/2100",jatuh_tempo:"2099-11-10",nominal:50000,terbayar:25000}],rapor:[{ujian:"QA Semester",versi:1,nilai_akhir:80,snapshot:{mata_pelajaran:[{nama:"Fiqih",akhir:80}],catatan:{keputusan:"Naik",saran:"QA saran"}}}],kegiatan:[{judul:"QA Kegiatan",kategori:"Kegiatan",mulai:"2099-11-01",selesai:"2099-11-01"}]};
for(const [name,viewport] of [["desktop",{width:1366,height:768}],["mobile",{width:320,height:800}]]){
 test("Master detail variants "+name,async({browser},info)=>{
  const ctx=await browser.newContext({viewport});await ctx.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);const page=await ctx.newPage();
  try{
   for(const [path,trigger,tabs] of [["/master/santri","QA Santri",["Identitas","Alamat","Orang Tua","Pendidikan","Dokumen"]],["/master/asatidz","QA Guru",["Identitas","Alamat","Kepegawaian","Pendidikan","Jadwal Mengajar","Dokumen"]],["/akademik/kurikulum","Rincian & Riwayat",[]]]){
    await page.goto(base+path);await page.getByRole("button",{name:trigger,exact:true}).first().click();const dialog=page.getByRole("dialog");await expect(dialog).toBeVisible();
    for(const tab of tabs.length?tabs:["overview"]){if(tab!=="overview")await dialog.getByRole("button",{name:tab,exact:true}).click();await page.screenshot({path:info.outputPath(path.split("/").pop()+"-"+tab.replaceAll(" ","-")+".png"),animations:"disabled"});}
    await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);
   }
  }finally{await ctx.close()}
 });
 test("Linked guardian and role switcher "+name,async({browser},info)=>{
  const ctx=await browser.newContext({viewport});await ctx.addCookies([{name:"diniyah_session",value:"fixture-wali",url:base}]);const page=await ctx.newPage();
  try{
   await page.route("**/api/portal/ringkasan",r=>r.fulfill({json:{anak:[child],jumlah_anak:1,total_tagihan:"50000",sisa_tagihan:"25000"}}));
   await page.route("**/api/portal/anak/*",r=>r.fulfill({json:detail}));
   await page.goto(base+"/portal");await expect(page.getByRole("heading",{name:"Identitas & Pendidikan"})).toBeVisible();await page.screenshot({path:info.outputPath("guardian-populated.png"),fullPage:true,animations:"disabled"});
   await ctx.clearCookies();await ctx.addCookies([{name:"diniyah_session",value:"fixture-asatidz",url:base}]);await page.route("**/api/peran",r=>r.fulfill({json:{roles:["asatidz","operator"],active:"asatidz"}}));
   await page.goto(base+"/");if(name==="mobile")await page.getByRole("button",{name:"Lainnya: buka semua menu"}).click();
   await expect(page.getByLabel("Peran aktif")).toBeVisible();await page.screenshot({path:info.outputPath("role-switcher.png"),animations:"disabled"});
  }finally{await ctx.close()}
 });
}
