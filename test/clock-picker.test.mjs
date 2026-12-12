import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {useLocalStore,read} from '../lib/store.mjs';
import {newRoom,roomAction} from '../lib/rooms.mjs';
useLocalStore(mkdtempSync(join(tmpdir(),'r64-clock-')));
const html=readFileSync('public/index.html','utf8');
test('all 13 presets and custom clocks allow cancel and requeue',async()=>{
 const clocks=[...html.matchAll(/data-clock="(\d+),(\d+)"/g)].map(([,m,i])=>[+m,+i]);
 assert.equal(new Set(clocks.map(String)).size,13);
 for(const [minutes,increment] of clocks.concat([[7,4]])){
  const create=()=>newRoom({minutes,increment,queue:true},null);
  const a=await create(),pool='queues/'+minutes+'-'+increment+'-casual';
  assert.equal(a.phase,'waiting');
  const end=await roomAction(a.id,'cancel',{},a.key,null);
  assert.equal(end.result,'Search cancelled');
  assert.equal(end.seconds,minutes*60);assert.equal(end.increment,increment);
  assert.equal((await read(pool)).value.entries.length,0);
  const b=await create(),c=await create();
  assert.equal(b.id,c.id);assert.notEqual(b.id,a.id);
  assert.equal((await read(pool)).value.waits.length,1);
 }
});
test('lobby shortcuts only open the clock picker',()=>{
 assert.equal([...html.matchAll(/href="\/\?play=online/g)].length,4);
 assert.ok(!readFileSync('public/arena.js','utf8').includes("$('create').click()"));
});