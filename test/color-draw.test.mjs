import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {useLocalStore} from '../lib/store.mjs';
import {newRoom,roomAction} from '../lib/rooms.mjs';
test('strict colors, Auto, draw agreement and early abort',async()=>{
 useLocalStore(mkdtempSync(path.join(tmpdir(),'rival-colors-')));
 const find=preference=>newRoom({minutes:5,increment:0,queue:true,preference},null);
 const a=await find('b'),b=await find('b'),c=await find('auto');
 assert.notEqual(a.id,b.id);assert.equal(c.id,a.id);assert.equal(c.color,'w');
 const act=(seat,cmd,body={})=>roomAction(seat.id,cmd,body,seat.key,null);
 await act(a,'offerDraw');await assert.rejects(act(a,'acceptDraw'));
 await act(c,'declineDraw');await act(c,'move',{from:'e2',to:'e4',ply:0});
 await act(a,'move',{from:'e7',to:'e5',ply:1});
 await act(c,'offerDraw');assert.equal((await act(a,'acceptDraw')).result,'Draw by agreement');
 await find('w');assert.equal((await act(b,'abort')).result,'White wins by resignation');
});
test('each online opening deadline aborts without rating and stops after both move',async()=>{
 useLocalStore(mkdtempSync(path.join(tmpdir(),'rival-deadline-')));
 const {change,read}=await import('../lib/store.mjs');
 for(const count of [0,1,2]){
  const a=await newRoom({minutes:1,increment:0},null);
  const b=await roomAction(a.id,'join',{},null,null);
  const act=(s,cmd,body={})=>roomAction(a.id,cmd,body,s.key,null);
  if(count)await act(a,'move',{from:'e2',to:'e4',ply:0});
  if(count===2)await act(b,'move',{from:'e7',to:'e5',ply:1});
  await change('rooms/'+a.id,g=>({...g,rated:true,names:{w:'alice',b:'bob'},since:Date.now()-10100}));
  const result=await act(a,null);
  assert.equal(result.phase,count===2?'playing':'finished');
  assert.equal(result.openingMs,null);
  if(count<2){assert.equal(result.result,'Game aborted');assert.equal(result.rating,undefined);assert.ok(!(await read('competition/ratings'))?.games?.[a.id]);}
 }
});

test('names, shared puzzle reservations and fixed rating changes',async()=>{
 useLocalStore(mkdtempSync(path.join(tmpdir(),'rival-profile-')));
 const {change}=await import('../lib/store.mjs');
 const {setUsername,displayName,reservePuzzle,eloDelta,auth}=await import('../lib/accounts.mjs');
 for(const n of ['alice','bob'])await change('users/'+n,()=>({sessions:[]}));
 const owner='player_0123456789abcdef';
 await change('users/'+owner,()=>({sessions:[],google:'fixture'}));
 await assert.rejects(setUsername(owner,'Bob'));
 await setUsername(owner,'Knight_7');
 await assert.rejects(setUsername(owner,'SecondName'));
 await assert.rejects(setUsername('alice','NewName'));
 assert.equal(await displayName(owner),'Knight_7');
 await assert.rejects(setUsername('bob','KNIGHT_7'));
 await assert.rejects(setUsername('alice','Bob'));
 await assert.rejects(auth('register',{name:'knight_7'},{}));
 assert.equal((await reservePuzzle('alice',['a','b'])).id,'a');
 assert.equal((await reservePuzzle('alice',['a','b'])).id,'b');
 assert.equal((await reservePuzzle('alice',['a','b'])).id,undefined);
 assert.deepEqual([1,.5,0].map(x=>eloDelta(900,1600,x)),[9,0,-9]);
});
