import {test,expect} from "@playwright/test";
import {writeFile} from "node:fs/promises";

/* Pixel-backed audit for the 26 patterned/gradient text surfaces that the
   solid-background audit correctly excludes. No production data or mutations. */
const base="http://127.0.0.1:3100";
const targets={
 "/":["PORTAL ADMINISTRASI PENDIDIKAN","Assalamu’alaikum,","Kelola kegiatan Madrasah Diniyah Bani Husen dalam satu ruang kerja."],
 "/masuk":["Ilmu yang tumbuh, adab yang terjaga.","Ruang administrasi pendidikan Madrasah Diniyah Bani Husen, Pangandaran."],
 "/hasil-ujian":["Hasil Ujian Semester","Lihat hasil ujian yang telah diverifikasi dan dipublikasikan oleh madrasah."]
};
const lum=c=>[.2126,.7152,.0722].reduce((sum,w,i)=>{let v=c[i]/255;v=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;return sum+w*v},0);
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
for(const width of [320,412,768,1366]){
 test("Patterned surface WCAG AA "+width,async({browser},info)=>{
  test.setTimeout(120000);
  const context=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1});
  const page=await context.newPage(),report=[];
  await page.clock.setFixedTime(new Date("2099-11-01T08:00:00+07:00"));
  try{
   await context.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);
   for(const [path,texts] of Object.entries(targets)){
    if(path!=="/")await context.clearCookies();
    await page.goto(base+path);
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const selected=await page.evaluate((texts)=>{
     const pool=[...document.querySelectorAll("main h1,main h2,main h3,main h4,main p,main label,main button")];
     const result=[];
     const style=document.createElement("style");
     style.textContent="[data-silk-contrast-probe],[data-silk-contrast-probe] *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}";
     document.head.append(style);
     for(const text of texts){
      const node=pool.find(e=>{
       const direct=[...e.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join("").trim();
       const s=getComputedStyle(e),r=e.getBoundingClientRect();
       return direct.startsWith(text)&&s.display!=="none"&&s.visibility==="visible"&&r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight;
      });
      if(!node)continue; // A hidden mobile-only decorative tagline is not visible text.
      const computed=getComputedStyle(node);
      const channels=computed.color.match(/[\d.]+/g)?.map(Number);
      if(!channels||channels.length<3||channels[3]!==undefined&&channels[3]!==1)throw Error("Nonopaque text: "+text);
      const size=parseFloat(computed.fontSize),weight=parseInt(computed.fontWeight);
      const rects=[];
      for(const child of node.childNodes){
       if(child.nodeType!==Node.TEXT_NODE||!child.textContent.trim())continue;
       const range=document.createRange();range.selectNodeContents(child);
       for(const r of range.getClientRects())if(r.width>0&&r.height>0)rects.push({left:r.left,top:r.top,right:r.right,bottom:r.bottom});
      }
      if(!rects.length)throw Error("No text range: "+text);
      result.push({text,foreground:channels.slice(0,3),required:size>=24||size>=18.66&&weight>=700?3:4.5,rects});
      node.setAttribute("data-silk-contrast-probe","");
     }
     return result;
    },texts);
    // Capture the exact underlying rendered gradient/SVG image with only the
    // probed glyphs hidden. All layout, backgrounds and pseudo-elements remain.
    const png=(await page.screenshot({animations:"disabled"})).toString("base64");
    const sampled=await page.evaluate(async({png,selected})=>{
     const image=new Image();image.src="data:image/png;base64,"+png;await image.decode();
     const canvas=document.createElement("canvas");canvas.width=image.width;canvas.height=image.height;
     const cx=canvas.getContext("2d",{willReadFrequently:true});cx.drawImage(image,0,0);
     const data=cx.getImageData(0,0,canvas.width,canvas.height).data;
     const results=[];
     for(const item of selected){
      const pixels=[];
      for(const r of item.rects){
       const x0=Math.max(0,Math.floor(r.left+1)),x1=Math.min(canvas.width,Math.ceil(r.right-1));
       const y0=Math.max(0,Math.floor(r.top+1)),y1=Math.min(canvas.height,Math.ceil(r.bottom-1));
       for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){
        const at=4*(y*canvas.width+x);
        pixels.push([data[at],data[at+1],data[at+2]]);
       }
      }
      if(!pixels.length)throw Error("Missing sampled background pixels: "+item.text);
      results.push({...item,backgroundSamples:pixels});
     }
     return results;
    },{png,selected});
    for(const c of sampled){
     let worst=Infinity,worstBackground=null;
     for(const bg of c.backgroundSamples){const v=contrast(c.foreground,bg);if(v<worst){worst=v;worstBackground=bg;}}
     report.push({path,width,text:c.text,foreground:c.foreground,minimumContrast:+worst.toFixed(3),required:c.required,worstBackground,samples:c.backgroundSamples.length});
    }
   }
  }finally{
   await writeFile(info.outputPath("complex-contrast-"+width+".json"),JSON.stringify(report,null,2));
   await context.close();
  }
  const expected=width===320||width===412?6:7;
  expect(report,JSON.stringify(report,null,2)).toHaveLength(expected);
  expect(report.filter(c=>c.minimumContrast+.005<c.required),JSON.stringify(report,null,2)).toEqual([]);
 });
}
