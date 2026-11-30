import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { openApp, openFirst } from './lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] || 'http://127.0.0.1:8110/site/';
const out = process.argv[3] || 'tests/browser/results/graph-information-screens';
fs.mkdirSync(out, { recursive: true });
const matrix = [[1440,900,false],[820,1180,false],[1280,800,true],[800,1280,true]];
const browser = await chromium.launch();
const checks = [];
try {
  for (const [width,height,touch] of matrix) for (const palette of ['paper','midnight']) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1});
    await ctx.addInitScript(palette => localStorage.setItem('_notes-studio-v5', JSON.stringify({palette,paletteEdition:2})),palette);
    const page=await ctx.newPage(); page.setDefaultTimeout(12000);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await openApp(page,base);await openFirst(page);
    await page.evaluate(()=>document.getElementById('openGraph').click());
    await page.locator('#graphExpression').fill('x^3-x');
    await page.locator('#previewGraphInformation').click();
    const dialog=page.locator('#graphInformation');
    await dialog.locator('mjx-container').first().waitFor();
    await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(300);
    const id=width+'-'+palette;
    const a=await dialog.screenshot({path:path.join(out,id+'-dialog.png'),animations:'disabled'});
    const dialogCheck=await dialog.evaluate(element=>({
      fits:element.scrollWidth<=element.clientWidth, height:element.clientHeight,
      errors:element.querySelectorAll('mjx-merror').length,
      sections:[...element.querySelectorAll('.graph-information-section')].map(row=>row.textContent)
    }));
    await dialog.getByRole('button',{name:'Insert as table'}).click();
    await page.locator('.placement-controls').waitFor();await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');await page.keyboard.press('Escape');
    const table=page.locator('.graph-summary-table').first();
    await table.waitFor();await page.evaluate(()=>document.fonts.ready);
    const b=await table.screenshot({path:path.join(out,id+'-table.png'),animations:'disabled'});
    await page.screenshot({path:path.join(out,id+'-notebook.png'),animations:'disabled'});
    const tableCheck=await table.evaluate(element=>({
      overflow:element.closest('.table-object').scrollHeight>element.closest('.table-object').clientHeight+2,
      width:element.getBoundingClientRect().width,height:element.getBoundingClientRect().height,
      fontSize:parseFloat(getComputedStyle(element.querySelector('td')).fontSize),
      text:element.textContent
    }));
    const preview=await page.evaluate(async({a,b,palette})=>{
      const images=await Promise.all([a,b].map(async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();return image;}));
      const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=Math.max(...images.map(image=>Math.ceil(image.height*Math.min(580/image.width,1))))+42;
      const ctx=canvas.getContext('2d');ctx.fillStyle=palette==='midnight'?'#131923':'#fffcf6';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle=palette==='midnight'?'#f2f3f4':'#2c251f';ctx.font='16px sans-serif';ctx.fillText('Dialog',10,24);ctx.fillText('Inserted table',610,24);
      images.forEach((image,index)=>{const factor=Math.min(580/image.width,1);ctx.drawImage(image,index*600+10,36,image.width*factor,image.height*factor);});
      return canvas.toDataURL().split(',')[1];
    },{a:a.toString('base64'),b:b.toString('base64'),palette});
    fs.writeFileSync(path.join(out,id+'-evidence.png'),Buffer.from(preview,'base64'));
    if(width===1440){
      await page.pdf({path:path.join(out,id+'.pdf'),format:'A4',printBackground:true});
      await page.emulateMedia({media:'print'});
      await table.screenshot({path:path.join(out,id+'-print.png'),animations:'disabled'});
      tableCheck.print=await table.evaluate(element=>({ink:getComputedStyle(element).color,
        background:getComputedStyle(element.closest('.table-object')).backgroundColor}));
    }
    checks.push({width,height,touch,palette,dialog:dialogCheck,table:tableCheck,errors});
    await ctx.close();
  }
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(checks,null,2));
  console.log(JSON.stringify(checks.map(check=>({...check,table:{...check.table,text:undefined}})),null,2));
  if(checks.some(check=>!check.dialog.fits||check.dialog.errors||check.table.overflow||check.table.fontSize<check.table.width/620*13||check.errors.length))process.exitCode=1;
}finally{await browser.close();}
