import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('independent tabs serialize 50 barrier races and survive renderer loss',async({context,page},testInfo)=>{
 test.skip(testInfo.project.name !== 'desktop','Authority test uses desktop Chromium; no device claim.');
 test.setTimeout(90_000);
 const source=await readFile('test-results/storage-fixture.js','utf8');
 await context.route('**/storage-fixture.js',route=>route.fulfill({contentType:'application/javascript',body:source}));
 const b=await context.newPage();
 await Promise.all([page.goto('/home'),b.goto('/home')]);
 const setup=async(p:typeof page)=>p.evaluate(async()=>{
   // @ts-expect-error fixture module exists only in the disposable server
   window.fixture=await import('/storage-fixture.js');
 });
 await Promise.all([setup(page),setup(b)]);
 for(let i=0;i<50;i++){
   // @ts-expect-error fixture module
   await page.evaluate(()=>window.fixture.clearGuestNotes());
   for(const [p,title] of [[page,'A'],[b,'B']] as const){
     await p.evaluate(title=>{
       // @ts-expect-error test module
       window.guestWrite=new Promise<void>(release=>{window.releaseGuestLock=release;}).then(()=>window.fixture.useGuestStore.getState().actions.createNote({boardId:'guest-board',title,color:'yellow',x:0,y:0,width:240,height:240,zIndex:1}));
     },title);
   }
   // @ts-expect-error test barrier
   await Promise.all([page.evaluate(()=>window.releaseGuestLock()),b.evaluate(()=>window.releaseGuestLock())]);
   // @ts-expect-error test barrier
   await Promise.all([page.evaluate(()=>window.guestWrite),b.evaluate(()=>window.guestWrite)]);
   // @ts-expect-error fixture module
   expect(await page.evaluate(()=>window.fixture.readGuestNotes().then((notes:Array<{title:string}>)=>notes.map(n=>n.title).sort()))).toEqual(['A','B']);
 }
 // Competing final-slot creates must yield one success, not 51 active cards.
 // @ts-expect-error fixture module
 await page.evaluate(async()=>{ const f=window.fixture; await f.clearGuestNotes(); for(let i=0;i<49;i++) await f.useGuestStore.getState().actions.createNote({boardId:'guest-board',title:'seed',color:'yellow',x:0,y:0,width:240,height:240,zIndex:1}); });
 for(const p of [page,b]) await p.evaluate(()=>{
   // @ts-expect-error fixture barrier
   window.guestWrite=new Promise<void>(release=>{window.releaseGuestLock=release;}).then(()=>window.fixture.useGuestStore.getState().actions.createNote({boardId:'guest-board',title:'last',color:'yellow',x:0,y:0,width:240,height:240,zIndex:1})).then(()=> 'saved',()=> 'refused');
 });
 // @ts-expect-error fixture barrier
 await Promise.all([page.evaluate(()=>window.releaseGuestLock()), b.evaluate(()=>window.releaseGuestLock())]);
 // @ts-expect-error fixture barrier
 expect((await Promise.all([page.evaluate(()=>window.guestWrite),b.evaluate(()=>window.guestWrite)])).sort()).toEqual(['refused','saved']);
 // Kill a renderer without pagehide; the other tab and new renderer retain commits.
 const cdp=await context.newCDPSession(page);
 const crashed = page.waitForEvent('crash');
 void cdp.send('Page.crash').catch(()=>{});
 await crashed;
 await b.reload();
 expect(await b.locator('[data-note-id]').count()).toBe(0); // /home has no canvas
 await b.goto('/');
 await expect(b.locator('[data-note-id]')).toHaveCount(50);
});

test('support stays optional and uses the verified owner destination',async({page})=>{
 await page.goto('/home');
 const link=page.getByRole('link',{name:'support its maker on GitHub Sponsors'});
 await expect(link).toHaveAttribute('href','https://github.com/sponsors/hungv47');
 await expect(link).toHaveAttribute('rel','noopener noreferrer');
 await expect(page.getByText('Support is optional.',{exact:false})).toBeVisible();
});
