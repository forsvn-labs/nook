import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';
import assert from 'node:assert/strict';
const root=process.env.NOOK_LOCAL_FIXTURE_ROOT;
assert.ok(root, 'Use bun tools/run-local-backend.ts; never point this fixture at a real backend');
const config=await Bun.file(`${root}/.convex/local/default/config.json`).json();
const url='http://127.0.0.1:3230', site='http://127.0.0.1:3231';
const admin=new ConvexHttpClient(url); admin.setAdminAuth(config.adminKey);
const api=anyApi;
assert.equal(config.ports.cloud,3230);assert.equal(config.ports.site,3231);
async function login(label:string){
 const email=`${label}-${crypto.randomUUID()}@example.test`;
 const res=await fetch(`${site}/api/auth/sign-in/magic-link`,{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:3002'},body:JSON.stringify({email})});
 assert.equal(res.status,200,await res.text());
 const token=await admin.query(api.fixture.verification,{email});assert.ok(token);
 const verified=await fetch(`${site}/api/auth/magic-link/verify?token=${token}`,{redirect:'manual'});
 assert.equal(verified.status,200,await verified.clone().text());
 const cookie=verified.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
 const session=await fetch(`${site}/api/auth/get-session`,{headers:{cookie}});assert.equal(session.status,200);
 assert.equal((await session.json()).user.email,email);
 const jwtResponse=await fetch(`${site}/api/auth/convex/token`,{headers:{cookie}});
 assert.equal(jwtResponse.status,200,await jwtResponse.clone().text());
 const {token:jwt}=await jwtResponse.json();assert.ok(jwt);
 const client=new ConvexHttpClient(url);client.setAuth(jwt);
 return {client,jwt,cookie};
}
const a=await login('alice'); console.log('PASS real magic-link HTTP, cookie session, JWT issued (local token fixture; no email delivery)');
assert.deepEqual(await a.client.query(api.boards.list,{}),[]);
const b=await login('bob');
await assert.rejects(new ConvexHttpClient(url).mutation(api.boards.create,{name:'no'}),/Unauthenticated/);
const note={title:'fixture',color:'yellow',x:0,y:0,width:240,height:240,zIndex:1};
const boardId=await a.client.mutation(api.boards.create,{name:'Alice'});
const id=await a.client.mutation(api.notes.create,{...note,boardId});
assert.deepEqual(await b.client.query(api.notes.listByBoard,{boardId}),[]);
await assert.rejects(b.client.mutation(api.notes.update,{id,title:'stolen'}),/Not found/);
await assert.rejects(b.client.mutation(api.boards.remove,{id:boardId}),/Not found/);
console.log('PASS real JWT auth + ownership isolation over HTTP');
const other=new ConvexHttpClient(url);other.setAuth(a.jwt);
await Promise.all([a.client.mutation(api.notes.update,{id,title:'merged'}),other.mutation(api.notes.update,{id,description:'parallel'})]);
let rows=await a.client.query(api.notes.listByBoard,{boardId});assert.equal(rows[0].title,'merged');assert.equal(rows[0].description,'parallel');
for(let i=1;i<49;i++)await a.client.mutation(api.notes.create,{...note,boardId});
const race=await Promise.allSettled([a.client.mutation(api.notes.create,{...note,boardId}),other.mutation(api.notes.create,{...note,boardId})]);
assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal((await a.client.query(api.notes.listByBoard,{boardId})).length,50);
console.log('PASS concurrent independent HTTP writes preserve fields and enforce 50-card limit');
const pack={boards:[{localId:'guest',name:'Welcome',creationTime:1}],notes:[{...note,localBoardId:'guest',trashed:false}]};
await assert.rejects(b.client.mutation(api.migration.importLocalData,{...pack,notes:Array.from({length:51},()=>pack.notes[0])}),/NoteLimitReached/);
assert.deepEqual(await b.client.query(api.boards.list,{}),[]);
let dropped=false;
const proxy=Bun.serve({hostname:'127.0.0.1',port:3232,async fetch(req){
 const response=await fetch(`${url}${new URL(req.url).pathname}`,{method:req.method,headers:req.headers,body:await req.arrayBuffer()});
 const bytes=await response.arrayBuffer();
 if(!dropped && req.url.endsWith('/api/mutation')){dropped=true;return new Response('fixture response lost after commit',{status:503});}
 return new Response(bytes,{status:response.status,headers:response.headers});
}});
try {
 const retry=new ConvexHttpClient('http://127.0.0.1:3232');retry.setAuth(b.jwt);
 // SDK may retry a 503 itself; if it rejects, explicitly repeat the same delivery.
 try{await retry.mutation(api.migration.importLocalData,pack);}catch{assert.ok(dropped);}
 assert.equal((await retry.mutation(api.migration.importLocalData,pack)).imported,false);
 const boards=await b.client.query(api.boards.list,{});assert.equal(boards.length,1);
 assert.equal((await b.client.query(api.notes.listByBoard,{boardId:boards[0]._id})).length,1);
}finally{proxy.stop(true);}
console.log('PASS migration rollback and lost-after-commit HTTP response retry: exactly one board/card');
const beforeJobs=await admin.query(api.fixture.jobs,{});
await assert.rejects(admin.mutation(api.fixture.schedule,{id,fail:true}),/rollback fixture/);
assert.equal(await admin.query(api.fixture.jobs,{}),beforeJobs);
const job=await admin.mutation(api.fixture.schedule,{id,fail:false});
let completed=false;
for(let i=0;i<100;i++){
 const state=await admin.query(api.fixture.job,{id:job});
 if(state.state.kind==='success'){completed=true;break;}
 await Bun.sleep(50);
}
assert.ok(completed);rows=await a.client.query(api.notes.listByBoard,{boardId});assert.equal(rows.find(r=>r._id===id).title,'scheduled');
console.log('PASS real scheduler: failed transaction creates no job; committed job runs');
const uploadUrl=await a.client.mutation(api.files.generateUploadUrl,{});
const uploaded=await fetch(uploadUrl,{method:'POST',headers:{'content-type':'text/plain'},body:'local original bytes'});
assert.equal(uploaded.status,200);const {storageId}=await uploaded.json();
await a.client.mutation(api.files.claim,{storageId});
await assert.rejects(b.client.mutation(api.files.claim,{storageId}),/Not found/);
const mediaBoard=await a.client.mutation(api.boards.create,{name:'media'});
const otherBoard=await a.client.mutation(api.boards.create,{name:'reference'});
await a.client.mutation(api.notes.create,{...note,boardId:mediaBoard,storageId});
await a.client.mutation(api.notes.create,{...note,boardId:otherBoard,storageId});
await a.client.mutation(api.boards.remove,{id:mediaBoard});
const mediaUrl=await a.client.query(api.files.getUrl,{storageId});assert.equal(await (await fetch(mediaUrl)).text(),'local original bytes');
await a.client.mutation(api.boards.remove,{id:otherBoard});assert.equal(await a.client.query(api.files.getUrl,{storageId}),null);
console.log('PASS real upload/claim owner isolation and shared media reference deletion');
const logout=await fetch(`${site}/api/auth/sign-out`,{method:'POST',headers:{cookie:a.cookie,origin:'http://localhost:3002','content-type':'application/json'},body:'{}'});assert.equal(logout.status,200);
await assert.rejects(a.client.mutation(api.notes.update,{id,title:'after logout'}),/Unauthenticated/);
console.log('PASS revoked real auth session rejects an already-issued JWT');
