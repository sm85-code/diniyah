import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
for(const [name,viewport] of [["desktop",{width:1366,height:768}],["mobile",{width:320,height:800}]]){
 test("Shared Silk component contract "+name,async({browser},info)=>{
  const context=await browser.newContext({viewport});await context.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.goto(base+"/pengguna");
   const grants=page.getByRole("tab",{name:"Role tambahan",exact:true});await grants.click();
   await expect(grants).toHaveAttribute("aria-selected","true");
   await expect(grants).toHaveCSS("background-color","rgb(238, 230, 211)");
   await page.goto(base+"/master/santri");
   await page.getByRole("button",{name:"QA Santri",exact:true}).first().click();
   const dialog=page.getByRole("dialog");await expect(dialog).toBeVisible();
   const address=dialog.getByRole("button",{name:"Alamat",exact:true});await address.click();
   await expect(address).toHaveAttribute("aria-pressed","true");
   await expect(address).toHaveCSS("background-color","rgb(238, 230, 211)");
   await expect(dialog.getByRole("button",{name:"Identitas",exact:true})).toHaveAttribute("aria-pressed","false");
   await expect(dialog).toHaveCSS("background-color","rgb(255, 255, 255)");
   if(name==="mobile")expect((await address.boundingBox()).height).toBeGreaterThanOrEqual(44);
   await page.screenshot({path:info.outputPath("component-detail.png"),animations:"disabled"});
   await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);
   await page.getByRole("button",{name:"Tambah",exact:true}).click();await expect(dialog).toBeVisible();
   const field=dialog.locator("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])").first();
   await expect(field).toHaveCSS("border-top-color","rgb(167, 159, 144)");
   await field.focus();
   if(name==="mobile")expect((await field.boundingBox()).height).toBeGreaterThanOrEqual(44);
   expect(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
   await page.screenshot({path:info.outputPath("component-form.png"),animations:"disabled"});
   await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);
   expect(errors).toEqual([]);
  }finally{await context.close()}
 });
}
