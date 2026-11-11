import { IDBObjectStore } from 'fake-indexeddb';
import { beforeEach, expect, test, spyOn } from 'bun:test';
import { GUEST_STORAGE_KEY, readGuestNotes, useGuestStore } from '../lib/guest-store';
const values = new Map<string,string>();
if (typeof localStorage === 'undefined') Object.defineProperty(globalThis, 'localStorage', { configurable:true, value: {get length(){return values.size;},key:(i:number)=>[...values.keys()][i]??null,getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v),clear:()=>values.clear(),removeItem:(k:string)=>values.delete(k)} });
const args = {boardId:'guest-board',title:'durable',color:'yellow',x:0,y:0,width:240,height:240,zIndex:1};
beforeEach(()=>{localStorage.clear();useGuestStore.setState({notes:[]});});
test('acknowledged create survives reload without lifecycle or timer',async()=>{
 const id=await useGuestStore.getState().actions.createNote(args);
 expect((await readGuestNotes()).map(n=>n._id)).toContain(id);
});
test('stale memory cannot remove a card written by another tab',async()=>{
 const id=await useGuestStore.getState().actions.createNote(args);
 const saved=useGuestStore.getState().notes;
 localStorage.setItem(GUEST_STORAGE_KEY,JSON.stringify(saved));
 useGuestStore.setState({notes:[]});
 await useGuestStore.getState().actions.createNote({...args,title:'second'});
 expect(useGuestStore.getState().notes.map(n=>n._id)).toContain(id);
});
test('quota rejects the mutation without acknowledging unsaved state; retry succeeds',async()=>{
 const s=spyOn(IDBObjectStore.prototype,'put').mockImplementation(()=>{throw new DOMException('Full','QuotaExceededError');});
 try { await expect(useGuestStore.getState().actions.createNote(args)).rejects.toThrow(); expect(useGuestStore.getState().notes).toEqual([]); } finally {s.mockRestore();}
 await useGuestStore.getState().actions.createNote(args);
 expect(await readGuestNotes()).toHaveLength(1);
});
test('corrupt storage is preserved rather than replaced by an empty board',async()=>{
 localStorage.setItem(GUEST_STORAGE_KEY,'{broken');
 await expect(useGuestStore.getState().actions.createNote(args)).rejects.toThrow();
 expect(localStorage.getItem(GUEST_STORAGE_KEY)).toBe('{broken');
});
test('migration cleanup keeps cards edited or added after its snapshot',async()=>{
 const {clearGuestNotes}=await import('../lib/guest-store');
 const id=await useGuestStore.getState().actions.createNote(args);
 const snapshot=await readGuestNotes();
 await useGuestStore.getState().actions.updateNote(id,{title:'edited while uploading'});
 await useGuestStore.getState().actions.createNote({...args,title:'new'});
 await clearGuestNotes(snapshot);
 expect(await readGuestNotes()).toHaveLength(2);
 await clearGuestNotes(await readGuestNotes());
 expect(await readGuestNotes()).toEqual([]);
});
test('legacy upgrades preserve the original and ignore later old-tab overwrites',async()=>{
 const legacy=JSON.stringify([{...args,_id:'legacy',_creationTime:1,userId:'guest',trashed:false}]);
 localStorage.setItem(GUEST_STORAGE_KEY,legacy);
 await useGuestStore.getState().actions.createNote({...args,title:'new version'});
 expect(localStorage.getItem(GUEST_STORAGE_KEY)).toBe(legacy);
 localStorage.setItem(GUEST_STORAGE_KEY,'[]');
 expect(await readGuestNotes()).toHaveLength(2);
});
test('import retry keeps stable ids and a failed batch leaves all existing cards intact',async()=>{
 await useGuestStore.getState().actions.createNote(args);
 const incoming={...(await readGuestNotes())[0],_id:'import-id'};
 await useGuestStore.getState().actions.importNotes!([incoming]);
 await useGuestStore.getState().actions.importNotes!([incoming]);
 expect(await readGuestNotes()).toHaveLength(2);
 await expect(useGuestStore.getState().actions.importNotes!(Array.from({length:49},(_,i)=>({...incoming,_id:`extra-${i}`})))).rejects.toThrow('NoteLimitReached');
 expect(await readGuestNotes()).toHaveLength(2);
});
test('editor journal recovers after interrupted transaction and dedupes interrupted cleanup',async()=>{
 const {journalGuestEdit}=await import('../lib/guest-database');
 const id=await useGuestStore.getState().actions.createNote(args);
 journalGuestEdit(id,{title:'recover me'});
 const fail=spyOn(IDBObjectStore.prototype,'put').mockImplementation(()=>{throw new Error('disk');});
 try{await expect(readGuestNotes()).rejects.toThrow('disk');}finally{fail.mockRestore();}
 const original=localStorage;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{get length(){return original.length;},key:original.key.bind(original),getItem:original.getItem.bind(original),removeItem:()=>{throw new Error('blocked cleanup');}}});
 try{expect((await readGuestNotes())[0].title).toBe('recover me');}finally{Object.defineProperty(globalThis,'localStorage',{configurable:true,value:original});}
 await useGuestStore.getState().actions.updateNote(id,{title:'newer'});
 expect((await readGuestNotes())[0].title).toBe('newer');
 await useGuestStore.getState().actions.trashNote(id);
 expect((await readGuestNotes())[0].trashed).toBe(true);
});
test('media staging failure leaves no card and a successful retry preserves bytes',async()=>{
 const {createGuestCard}=await import('../lib/guest-store');
 const {getGuestBlob}=await import('../lib/guest-blobs');
 const fail=spyOn(IDBObjectStore.prototype,'put').mockImplementation(()=>{throw new Error('quota');});
 try{await expect(createGuestCard({...args,kind:'image'},new Blob(['media']))).rejects.toThrow('quota');}finally{fail.mockRestore();}
 expect(await readGuestNotes()).toEqual([]);
 const id=await createGuestCard({...args,kind:'image'},new Blob(['media']));
 expect(await (await getGuestBlob(id))?.text()).toBe('media');
 expect((await readGuestNotes())[0]._id).toBe(id);
});
test('a full edit journal rejects without changing the acknowledged card',async()=>{
 const id=await useGuestStore.getState().actions.createNote(args);
 const original=localStorage;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:()=>{throw new DOMException('Full','QuotaExceededError');}}});
 try{await expect(useGuestStore.getState().actions.updateNote(id,{title:'unsaved'})).rejects.toThrow('Full');}finally{Object.defineProperty(globalThis,'localStorage',{configurable:true,value:original});}
 expect((await readGuestNotes())[0].title).toBe('durable');
 await useGuestStore.getState().actions.updateNote(id,{title:'retry'});
 expect((await readGuestNotes())[0].title).toBe('retry');
});
test('cancelled import refuses the metadata commit; valid retry appends once',async()=>{
 await useGuestStore.getState().actions.createNote(args);
 const incoming={...(await readGuestNotes())[0],_id:'cancel-me'};
 await expect(useGuestStore.getState().actions.importNotes!([incoming],()=>false)).rejects.toThrow('Import cancelled');
 expect(await readGuestNotes()).toHaveLength(1);
 await useGuestStore.getState().actions.importNotes!([incoming],()=>true);
 expect(await readGuestNotes()).toHaveLength(2);
});
