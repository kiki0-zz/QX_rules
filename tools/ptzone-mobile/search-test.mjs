import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {makeFixtures} from './fixtures.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'):'playwright');
const dir=fileURLToPath(new URL('../../loon/master/',import.meta.url));
const source=fs.readFileSync(path.join(dir,'ptzone-mobile.browser.js'),'utf8');
const {fixture}=makeFixtures(source);
const browser=await chromium.launch({executablePath:process.env.PTZONE_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
const ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
let checks=0;
const equal=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++;};
const ok=(a,msg)=>{assert.ok(a,msg);checks++;};
try {
  for(const width of [320,375,390,430]){
    const page=await browser.newPage({userAgent:ua,viewport:{width,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(8000);
    await page.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fixture(new URL(r.request().url()))}));
    await page.goto('https://ptzone.xyz/torrents.php');
    await page.waitForFunction(()=>window.__ptzoneMobile?.active);
    const field=page.locator('.pzm-search-primary [name=search]');
    const submit=page.getByRole('button',{name:'搜索',exact:true});
    const filters=page.getByRole('button',{name:'筛选',exact:true});
    const popular=page.getByRole('button',{name:'热门',exact:true});
    const quick=page.locator('.pzm-quick-filters');
    const posters=page.locator('.pzm-search-posters');
    const a=await field.boundingBox(),b=await submit.boundingBox();
    ok(a&&b&&Math.abs(a.y-b.y)<1&&a.x+a.width<=b.x&&b.x+b.width<=width,'Search and submit share one row at '+width);
    equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'Default view fits the viewport');
    equal(await quick.isVisible(),false,'Filter fields are hidden initially');
    equal(await posters.isVisible(),false,'Popular posters are hidden initially');
    equal(await page.locator('#native-popular td.colhead').isVisible(),false,'No stray popular heading');
    const byName=entries=>entries.toSorted(([a],[b])=>a.localeCompare(b));
    equal(byName(await page.evaluate(()=>Array.from(new FormData(window.nativeForm)))),byName(await page.evaluate(()=>window.formBefore)),'Native fields and values preserved');
    await popular.click();ok(await posters.isVisible(),'Popular opens poster rail');
    ok(await page.getByRole('link',{name:'HDR',exact:true}).isVisible(),'Popular opens tags');
    equal(await posters.locator('a').count(),5,'All five poster links move to the panel');
    await popular.click();equal(await posters.isVisible(),false,'Popular collapses');
    await filters.click();ok(await quick.isVisible(),'Filters opens the original selects');
    ok(await page.locator('.pzm-search-options').isVisible(),'Search scope and match are in Filters');
    await quick.locator('[name=spstate]').selectOption('2');
    await filters.click();equal(await quick.isVisible(),false,'Filters closes without disabling the fields');
    await page.evaluate(()=>window.nativeForm.addEventListener('submit',event=>{
      event.preventDefault();
      window.searchPayload=Object.fromEntries(new FormData(event.target,event.submitter));
    }));
    await field.fill('测试搜索');await submit.click();
    const data=await page.evaluate(()=>window.searchPayload);
    equal([data.search,data.spstate,data.incldead],['测试搜索','2','1'],'Actual submit uses the typed term and both hidden filters');
    equal(errors,[],'No browser errors');
    await page.close();
  }
  console.log(JSON.stringify({result:'passed',checks,viewportWidths:[320,375,390,430]}));
}finally{await browser.close();}
