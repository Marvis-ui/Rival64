import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {swissPairs} from '../lib/clubs.mjs';
import {Chess} from '../lib/rules.mjs';
test('Swiss rounds cover every entrant, avoid repeat opponents and rotate byes',()=>{
 for(let n=2;n<=16;n++){
  const table=Array.from({length:n},(_,i)=>({name:'p'+i,points:0})),rounds=[],seen=new Set();
  for(let round=0;round<Math.ceil(Math.log2(n));round++){
   const pairs=swissPairs(table,rounds);
   assert.equal(new Set(pairs.flat().filter(Boolean)).size,n);
   for(const [w,b] of pairs){
    const key=[w,b].sort().join('/');
    assert.ok(!seen.has(key));seen.add(key);table.find(x=>x.name===w).points++;
   }
   rounds.push(pairs.map(([w,b])=>({w,b})));
  }
 }
});
test('opening book contains legal lines',()=>{
 const src=readFileSync(new URL('../public/coach.js',import.meta.url),'utf8');
 for(const [,line] of src.match(/const openings=\[(.*?)\]/)[1].matchAll(/'([^']+)'/g)){
  const c=new Chess();for(const move of line.split(' '))assert.ok(c.move(move),line);
 }
});
