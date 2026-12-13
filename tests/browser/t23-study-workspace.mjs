import { pass, fail, openApp, openFirst, toLibrary, current, setSelect, settings, tool, canvasBox, stroke, circle } from './lib.mjs';
const area = 'Study workspace';
const launch = async (page, base) => { await openApp(page, base); await openFirst(page); };
const command = (page,id) => page.locator('#'+id).evaluate(b=>b.click());
const touch = {hasTouch:true};

export default [
{ id:'W1', area, name:'A page title and bookmark lead back to the right page after reloading', async run(page,{base}) {
  await launch(page,base);
  await page.locator('#pagePosition').click();
  await page.locator('#addPage').click();
  await page.keyboard.press('Escape');
  await page.locator('#pagePosition').click();
  const title=page.locator('#pageTitle');
  await title.fill('Chain rule');
  await title.press('Enter');
  await page.keyboard.press('Control+f');
  const search=page.locator('#findPage');
  await search.fill('chain');
  await page.locator('.thumb-row[data-index="1"] .thumb-caption').waitFor();
  await page.locator('.thumb-row[data-index="1"] .thumb-flag').click();
  await search.fill('#2');
  await search.press('Enter');
  await page.locator('#hidePages').click();
  await toLibrary(page);
  await page.reload({waitUntil:'load'});
  await page.locator('#shelfFilters [data-kind="marked"]').click();
  await page.locator('#librarySearch').fill('chain rule');
  const jump=page.locator('#shelfItems .tile-jump').first();
  if(!/Page 2/.test(await jump.textContent()))return fail('wrong page shortcut');
  await jump.click();
  await page.waitForFunction(()=>document.querySelector('#pagePositionLabel').textContent.includes('2 of 2'));
  return pass();
}},
{ id:'W2', area, name:'A saved marker remembers colour, width and opacity without losing the previous pen', async run(page,{base}) {
  await launch(page,base);
  await tool(page,'pen');
  await page.locator('#quickPens').click();
  await page.locator('#penSlots > div:nth-child(4) button:first-child').click();
  await page.evaluate(()=>{
    for(const [id,value] of [['strokeSize',26],['highlightOpacity',42],['customColor','#80d6ff']]){
      const field=document.getElementById(id);
      field.value=value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.dispatchEvent(new Event('change',{bubbles:true}));
    }
  });
  await page.locator('#quickPens').click();
  await page.locator('#penSlots > div:first-child .quiet-button').click();
  await page.locator('#undoPenSave').click();
  await page.locator('#penSlots > div:nth-child(2) .quiet-button').click();
  await page.keyboard.press('Escape');
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>!document.body.classList.contains('gallery-open'));
  await page.keyboard.press('1');
  const normal=await page.locator('#strokeSize').inputValue();
  await page.keyboard.press('2');
  const actual=await page.evaluate(()=>['strokeSize','highlightOpacity','customColor'].map(id=>document.getElementById(id).value));
  return normal==='3' && actual.join(',')==='26,42,#80d6ff' ? pass() : fail(JSON.stringify({normal,actual}));
}},
{ id:'W3', area, name:'Trace the graph, reject a zero gap and insert the sign test as a real editable table', async run(page,{base}) {
  await launch(page,base);
  await command(page,'openGraph');
  await page.locator('#graphExpression').fill('x^3 - 3x');
  await page.locator('#previewSignTest').click();
  const box=await page.locator('#signPlot svg').first().boundingBox();
  const x=box.x+box.width*.4,y=box.y+box.height*.5;
  await page.mouse.move(x,y);await page.mouse.down();
  const before=await page.locator('#signCentre').inputValue();
  await page.mouse.move(x+box.width*.25,y,{steps:6});await page.mouse.up();
  if(await page.locator('#signCentre').inputValue()===before)return fail('graph did not respond to a drag');
  await page.locator('#signCentre').fill('1');
  await page.locator('#signStep').fill('0');
  if(!await page.locator('#insertSignTable').isDisabled())return fail('accepted a zero gap');
  await page.locator('[data-gap="0.1"]').click();
  const cells=await page.locator('#signTable tr:nth-child(3) td').allTextContents();
  if(cells.join(',')!=='−0.57,0,0.63')return fail(JSON.stringify(cells));
  await page.locator('#insertSignTable').click();
  await page.keyboard.press('Enter');
  const n=await current(page,n=>n.objects.some(o=>o.type==='table'));
  const table=n.objects.find(o=>o.type==='table');
  return table?.rows[3][2]==='6' && table.rows[1][2]==='−2' ? pass() : fail('table missing or incorrect');
}},
{ id:'W4', area, name:'Carry a derivative into Solve, restore it and send it to the graph editor', async run(page,{base}) {
  await launch(page,base);
  await command(page,'openMathActions');
  const input=page.locator('#studyBody textarea').first();
  await input.fill('x^3 - 3x');
  await page.locator('[data-math-action="differentiate"]').click();
  await page.getByText('Set derivative to zero',{exact:true}).click();
  if(!/=\s*0$/.test(await input.inputValue()))return fail('did not set the derivative to zero');
  await page.getByText('Back to derivative',{exact:true}).click();
  if(await input.inputValue()!=='x^3 - 3x')return fail('original expression changed');
  await page.getByText('Plot derivative',{exact:true}).click();
  const graph=await page.locator('#graphExpression').inputValue();
  return /x\s*\^\s*2/.test(graph) && !graph.includes('=') ? pass() : fail(graph);
}},
{ id:'W5', area, context:touch, name:'Switch writing hand, rotate and keep a pen stroke when two fingers touch the paper', async run(page,{base}) {
  await page.setViewportSize({width:1280,height:800});
  await launch(page,base);
  await settings(page);
  await setSelect(page,'writingHand','left');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#floatingTools[data-position="right"]');
  const cdp=await page.context().newCDPSession(page);
  const pen=(type,x,buttons)=>cdp.send('Input.dispatchMouseEvent',{type,x,y:375,button:'left',buttons,clickCount:1,pointerType:'pen',force:buttons ? .5 : 0});
  await pen('mousePressed',400,1);await pen('mouseMoved',475,1);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:660,y:415,id:1},{x:745,y:435,id:2}]});
  await pen('mouseMoved',535,1);await pen('mouseReleased',555,0);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.setViewportSize({width:800,height:1280});
  await page.waitForSelector('#floatingTools[data-position="bottom"]');
  await pen('mousePressed',300,1);await pen('mouseMoved',380,1);await pen('mouseReleased',400,0);
  const n=await current(page,n=>n.strokes.length===2);
  return n.strokes.length===2 && n.strokes[0].points.at(-1).x-n.strokes[0].points[0].x>100 ? pass() : fail(JSON.stringify(n.strokes.map(s=>s.points.length)));
}},
{ id:'W6', area, name:'Search extracted PDF text, jump to a match and filter the library', async run(page,{base}) {
  const doc=await page.context().newPage();
  await doc.setContent('<style>section{page-break-after:always;font:32px serif}</style><section>Geometry</section><section>Trigonometry</section><section>Optimization</section>');
  const pdf=await doc.pdf({format:'A4'});await doc.close();
  await launch(page,base);
  await page.setInputFiles('#pdfFileInput',{name:'Revision.pdf',mimeType:'application/pdf',buffer:pdf});
  await page.waitForFunction(()=>/of 3/.test(document.querySelector('#pagePositionLabel').textContent),null,{timeout:20000});
  await page.keyboard.press('Control+f');
  await page.locator('#findPage').fill('trig');
  await page.locator('.thumb-row[data-index="1"] .thumb-caption').waitFor();
  if(await page.locator('.thumb-row').count()!==1)return fail('other pages did not filter out');
  await page.locator('#findPage').press('Enter');
  await page.waitForFunction(()=>document.querySelector('#pagePositionLabel').textContent.includes('2 of 3'));
  await toLibrary(page);
  await page.locator('#shelfFilters [data-kind="pdf"]').click();
  return await page.locator('#shelfItems .book-cover-button').count()===1 ? pass() : fail('PDF missing');
}},
{ id:'W7', area, name:'A single-symbol maths correction and undo preserve the original handwriting', async run(page,{base}) {
  await launch(page,base);
  await page.evaluate(()=>{
    window.MathpadHandwriting.recogniseMath=async()=>['x+1'];
    window.MathpadHandwriting.recogniseText=async()=>['x+1'];
  });
  const c=await canvasBox(page),x=c.x+c.w*.45,y=c.y+330;
  await stroke(page,[[x-15,y-10],[x,y+20],[x+25,y-20]]);
  await tool(page,'select');
  await page.locator('[data-select-mode=lasso]').click();await page.keyboard.press('Escape');
  await stroke(page,circle(x,y,70,24));
  await command(page,'toolbarConvert');
  await page.locator('#convertDialog [data-convert-mode=math]').click();
  await page.waitForFunction(()=>document.getElementById('convertResult').value==='x+1');
  await page.locator('#inkCorrections button').first().click();
  const corrected=await page.locator('#convertResult').inputValue();
  await page.locator('#inkCorrections button',{hasText:'Undo change'}).click();
  const original=await page.locator('#convertResult').inputValue();
  await page.keyboard.press('Escape');
  const n=await current(page);
  return corrected==='x+7' && original==='x+1' && n.strokes.length===1 ? pass() : fail(JSON.stringify({corrected,original}));
}},
{ id:'W8', area, matrix:'once', name:'An offline reload opens the current notebook and its study tools with local ink intact', async run(page,{base,ctx}) {
  await launch(page,base);
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:20000});
  await stroke(page,[[435,320],[455,312],[477,350]]);
  const before=await current(page,n=>n.strokes.length===1);
  await ctx.setOffline(true);
  try {
    await page.reload({waitUntil:'load'});
    await page.waitForFunction(()=>window.NotesStudio && !document.body.classList.contains('gallery-open'));
    await command(page,'openGraph');
    await page.locator('#graphExpression').fill('x^2');
    await page.locator('#previewSignTest').click();
    await page.locator('#signTable td').first().waitFor();
    const restored=await current(page);
    return before.strokes.length===1 && restored.strokes[0]?.id===before.strokes[0].id ? pass() : fail('lost ink on reload');
  } finally { await ctx.setOffline(false); }
}},
{ id:'W9', area, name:'A 240-page notebook releases off-screen thumbnail buffers and still finds the last page', async run(page,{base}) {
  await page.addInitScript(()=>{
    localStorage.setItem('mathpad-notes-v1',JSON.stringify([{
      id:'long-study',title:'Study notes',pageHeight:240*1100,layout:'vertical',
      objects:[],strokes:[],pageOptions:{239:{title:'Permutations',bookmarked:true}}
    }]));
  });
  await launch(page,base);
  await page.locator('#showPages').click();
  await page.waitForFunction(()=>document.querySelector('#railThumbs canvas')?.width>1);
  const result=await page.evaluate(()=>{
    const rail=document.querySelector('#railThumbs'),items=Array.from(rail.querySelectorAll('canvas'));
    rail.scrollTop=rail.scrollHeight;
    return {count:items.length,active:items.filter(c=>c.width>1).length};
  });
  if(result.count!==240 || result.active>15)return fail(JSON.stringify(result));
  await page.waitForFunction(()=>document.querySelector('canvas[data-page="239"]')?.width>1 && document.querySelector('#railThumbs canvas')?.width===1);
  await page.locator('#findPage').fill('Permutations');
  await page.locator('.thumb-row[data-index="239"] .thumb-jump').click();
  await page.waitForFunction(()=>document.querySelector('#pagePositionLabel').textContent.includes('240 of 240'));
  return pass(JSON.stringify(result));
}},
{ id:'W10', area, name:'The Settings pad measures pen and touch without adding test strokes to a notebook', context:touch, async run(page,{base}) {
  await launch(page,base);
  await settings(page);
  await page.locator('#searchSettings').fill('test pen');
  await page.locator('#checkPen').click();
  const pad=page.locator('#penCheckCanvas'),box=await pad.boundingBox();
  const x=box.x+65,y=box.y+60;
  await page.locator('[data-check-setting=strokeStabilizer]').selectOption('strong');
  await page.locator('[data-check-setting=fingerMode]').selectOption('scroll');
  await page.touchscreen.tap(x,y);
  if(!/Scroll/.test(await page.locator('#penCheckResult').textContent()))return fail('finger not detected');
  const cdp=await page.context().newCDPSession(page);
  const pen=(type,dx,buttons)=>cdp.send('Input.dispatchMouseEvent',{type,x:x+dx,y:y+dx/2,button:'left',buttons,pointerType:'pen',force:buttons ? .5 : 0});
  await pen('mousePressed',0,1);
  for(let i=1;i<=8;i++)await pen('mouseMoved',i*8,1);
  await pen('mouseReleased',72,0);
  await page.waitForFunction(()=>{
    const pad=document.querySelector('#penCheckCanvas');
    return pad.getContext('2d').getImageData(0,0,pad.width,pad.height).data.some(c=>c);
  });
  await page.keyboard.press('Escape');
  await page.locator('#penCheck').waitFor({state:'hidden'});
  const selected=await page.locator('#strokeStabilizer').inputValue();
  const n=await current(page);
  return selected==='strong' && !n.strokes.length ? pass() : fail('settings or notebook contents changed unexpectedly');
}},
];
