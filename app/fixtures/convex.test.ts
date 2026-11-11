import { expect, test } from 'bun:test';
import { convexTest } from 'convex-test';
import { Glob } from 'bun';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import schema from '../convex/schema';
import { api, components } from '../convex/_generated/api';

function modulesAt(root: string) {
  return Object.fromEntries([...new Glob('**/*.{ts,js}').scanSync(root)]
    .filter(p => !p.endsWith('.d.ts') && !p.endsWith('.test.ts'))
    .map(p => [`./${p}`, () => import(resolve(root, p))]));
}
async function fixture() {
  const t = convexTest(schema, modulesAt(resolve(import.meta.dir, '../convex')));
  const root = resolve(dirname(fileURLToPath(import.meta.resolve('@convex-dev/better-auth/package.json'))), 'src/component');
  const { default: authSchema } = await import(resolve(root, 'schema.ts'));
  t.registerComponent('betterAuth', authSchema, modulesAt(root));
  async function user(name: string, expiresAt = Date.now() + 60_000) {
    const now = Date.now();
    const u = await t.mutation(components.betterAuth.adapter.create, { input: {model:'user', data:{name,email:`${name}@example.test`,emailVerified:true,createdAt:now,updatedAt:now}} });
    const session = await t.mutation(components.betterAuth.adapter.create, {input:{model:'session',data:{userId:u._id,token:crypto.randomUUID(),expiresAt,createdAt:now,updatedAt:now}}});
    return t.withIdentity({subject:u._id,sessionId:session._id});
  }
  return {t,user};
}
const note = {title:'fixture',color:'yellow',x:0,y:0,width:240,height:240,zIndex:1};
const pack = {boards:[{localId:'guest',name:'Welcome',creationTime:1}],notes:[{...note,localBoardId:'guest',trashed:false}]};

test('fixture: unauthenticated and expired sessions cannot write; owners can',async()=>{
 const {t,user}=await fixture();
 await expect(t.mutation(api.boards.create,{name:'no'})).rejects.toThrow('Unauthenticated');
 const expired=await user('expired',0);
 await expect(expired.mutation(api.boards.create,{name:'no'})).rejects.toThrow('Unauthenticated');
 const a=await user('alice'), b=await user('bob');
 const boardId=await a.mutation(api.boards.create,{name:'Alice'});
 const id=await a.mutation(api.notes.create,{...note,boardId});
 expect(await b.query(api.notes.listByBoard,{boardId})).toEqual([]);
 await expect(b.mutation(api.notes.update,{id,title:'stolen'})).rejects.toThrow('Not found');
 await expect(b.mutation(api.boards.remove,{id:boardId})).rejects.toThrow('Not found');
 await a.mutation(api.notes.update,{id,title:'safe'});
 expect((await a.query(api.notes.listByBoard,{boardId}))[0].title).toBe('safe');
});
test('fixture: migration retry after lost response creates one board',async()=>{
 const {user}=await fixture();const a=await user('alice');
 expect((await a.mutation(api.migration.importLocalData,pack)).imported).toBe(true);
 expect((await a.mutation(api.migration.importLocalData,pack)).imported).toBe(false);
 const boards=await a.query(api.boards.list,{});expect(boards).toHaveLength(1);
 expect(await a.query(api.notes.listByBoard,{boardId:boards[0]._id})).toHaveLength(1);
});
test('fixture: over-limit migration fails atomically instead of silently dropping cards',async()=>{
 const {user}=await fixture();const a=await user('alice');
 await expect(a.mutation(api.migration.importLocalData,{...pack,notes:Array.from({length:51},()=>pack.notes[0])})).rejects.toThrow('NoteLimitReached');
 expect(await a.query(api.boards.list,{})).toEqual([]);
 expect((await a.mutation(api.migration.importLocalData,pack)).imported).toBe(true);
});
test('fixture: missing media cannot be claimed; owner media transfers, foreign media rolls back',async()=>{
 const {t,user}=await fixture();const a=await user('alice'),b=await user('bob');
 const storageId=await t.run(ctx=>ctx.storage.store(new Blob(['fixture media'],{type:'text/plain'})));
 await a.mutation(api.files.claim,{storageId});
 await a.mutation(api.files.claim,{storageId});
 await expect(b.mutation(api.files.claim,{storageId})).rejects.toThrow('Not found');
 expect(await b.query(api.files.getUrl,{storageId})).toBeNull();
 const mediaPack={...pack,notes:[{...pack.notes[0],kind:'document' as const,storageId}]};
 await expect(b.mutation(api.migration.importLocalData,mediaPack)).rejects.toThrow('Not found');
 expect(await b.query(api.boards.list,{})).toEqual([]);
 expect((await a.mutation(api.migration.importLocalData,mediaPack)).imported).toBe(true);
 expect(await a.query(api.files.getUrl,{storageId})).toBeTruthy();
 await t.run(ctx=>ctx.storage.delete(storageId));
 await expect(a.mutation(api.files.claim,{storageId})).rejects.toThrow('Not found');
});
test('fixture: deleting one board preserves media referenced by another board',async()=>{
 const {t,user}=await fixture();const a=await user('alice');
 const storageId=await t.run(ctx=>ctx.storage.store(new Blob(['shared'])));
 await a.mutation(api.files.claim,{storageId});
 const one=await a.mutation(api.boards.create,{name:'one'}),two=await a.mutation(api.boards.create,{name:'two'});
 await a.mutation(api.notes.create,{...note,boardId:one,storageId});
 await a.mutation(api.notes.create,{...note,boardId:two,storageId});
 await a.mutation(api.boards.remove,{id:one});
 expect(await a.query(api.files.getUrl,{storageId})).toBeTruthy();
 await a.mutation(api.boards.remove,{id:two});
 expect(await a.query(api.files.getUrl,{storageId})).toBeNull();
});
test('fixture: invalid board mappings roll back; valid boundary migration keeps all 50 cards',async()=>{
 const {user}=await fixture();const a=await user('alice');
 await expect(a.mutation(api.migration.importLocalData,{...pack,notes:[{...pack.notes[0],localBoardId:'missing'}]})).rejects.toThrow('Invalid migration board');
 expect(await a.query(api.boards.list,{})).toEqual([]);
 expect((await a.mutation(api.migration.importLocalData,{...pack,notes:Array.from({length:50},()=>pack.notes[0])})).imported).toBe(true);
 const [board]=await a.query(api.boards.list,{});
 expect(await a.query(api.notes.listByBoard,{boardId:board._id})).toHaveLength(50);
});
