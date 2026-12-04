import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {useLocalStore,read} from '../lib/store.mjs';
import {battle} from '../lib/battles.mjs';
test('battle seats, shared positions, stale moves and final comparison',async()=>{
 useLocalStore(mkdtempSync(path.join(tmpdir(),'r64-duel-')));
 const {id}=await battle('battle-create',{},'alice');
 const act=(who,op,data={})=>battle('battle-'+op,{id,...data},who);
 await act('bob','join');await assert.rejects(act('carol','join'));
 const bank=JSON.parse(readFileSync(new URL('../public/puzzles.json',import.meta.url)));
 const {indices}=(await read('battles/'+id)).value;
 for(let index=0;index<5;index++){
  const a=await act('alice','get'),b=await act('bob','get');
  assert.equal(a.fen,b.fen);assert.equal(a.comparison,undefined);
  const line=bank[indices[index]][2].split(' ');
  for(let ply=1;ply<line.length;ply+=2)await act('alice','move',{index,ply,move:line[ply]});
  await act('bob','move',{index,ply:1,move:'skip'});
  await assert.rejects(act('bob','move',{index,ply:1,move:'skip'}));
 }
 const result=await act('alice','get');assert.deepEqual(result.scores,[5,0]);assert.equal(result.comparison.length,2);
});