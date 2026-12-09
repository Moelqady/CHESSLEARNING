const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/');
 await page.waitForSelector('#board button');
 await page.evaluate(()=>{study(lines[0],0);document.getElementById('color').value='w';document.getElementById('match').click()});
 await page.locator('[data-square=e2]').click();await page.locator('[data-square=e4]').click();
 await page.waitForFunction(()=>game.history().length===2,{},{timeout:40000});
 assert.equal(await page.evaluate(()=>game.turn()),'w');
 assert.equal(await page.evaluate(()=>document.getElementById('status').textContent.includes('الاحتياطي')),false,'Stockfish must respond, not fallback');
 const sizes=await page.locator('#board button').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]}));
 assert.equal(sizes.length,64);
 assert.ok(sizes.every(([w,h])=>Math.abs(w-h)<1.5&&Math.abs(w-sizes[0][0])<1.5));
 await page.evaluate(()=>{study(lines[0],0);document.getElementById('color').value='b';document.getElementById('match').click()});
 await page.waitForFunction(()=>game.history().length===1,{},{timeout:40000});
 assert.equal(await page.evaluate(()=>game.turn()),'b');
 assert.equal(await page.evaluate(()=>document.getElementById('status').textContent.includes('الاحتياطي')),false);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
