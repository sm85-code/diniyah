import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
const exam=["periode","ruang","jadwal","peserta","pengawas","absensi","berita-acara","soal","naskah","komponen","catatan"].map(x=>"/ujian/"+x);
const dialogs=["/ujian/periode","/ujian/soal","/pembelajaran/jurnal","/keuangan/akun","/administrasi/surat"];
const roles={kepala_madrasah:["/","/master/santri","/ujian/periode","/keuangan","/pengaturan/jenjang"],bendahara:["/","/keuangan","/keuangan/transaksi","/keuangan/tagihan","/keuangan/anggaran"],operator:["/","/master/santri","/ujian/periode","/administrasi/surat"],asatidz:["/","/master/santri","/pembelajaran/jurnal","/ujian/publikasi"],wali:["/","/portal"]};
for(const [name,viewport] of [["desktop",{width:1366,height:768}],["mobile",{width:320,height:800}]]){
 test("Additional route and dialog audit "+name,async({browser},info)=>{
  test.setTimeout(180000);
  const context=await browser.newContext({viewport});
  await context.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);
  const page=await context.newPage();
  try{
   for(const path of [...new Set([...exam,...dialogs])]){
    expect((await page.goto(base+path))?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(path);
    await page.screenshot({path:info.outputPath(path.slice(1).replaceAll("/","-")+".png"),animations:"disabled"});
    if(dialogs.includes(path)){
     await page.getByRole("button",{name:"Tambah Data",exact:true}).click();
     const dialog=page.getByRole("dialog");await expect(dialog).toBeVisible();
     await page.screenshot({path:info.outputPath("dialog-"+path.slice(1).replaceAll("/","-")+".png"),animations:"disabled"});
     await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);
    }
   }
  }finally{await context.close()}
 });
 for(const [role,paths] of Object.entries(roles)){
  test("Role baseline "+role+" "+name,async({browser},info)=>{
   const context=await browser.newContext({viewport});
   await context.addCookies([{name:"diniyah_session",value:"fixture-"+role,url:base}]);
   const page=await context.newPage();
   try{
    for(const path of paths){
     expect((await page.goto(base+path))?.status()).toBe(200);
     expect(new URL(page.url()).pathname).toBe(path);
     await expect(page.locator("h1").first()).toBeVisible();
     await page.screenshot({path:info.outputPath((path==="/"?"dashboard":path.slice(1).replaceAll("/","-"))+".png"),animations:"disabled"});
    }
   }finally{await context.close()}
  });
 }
}
