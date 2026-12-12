import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {change,useLocalStore,read} from '../lib/store.mjs';
import {auth,profile,user,score} from '../lib/accounts.mjs';
import {newRoom,roomAction} from '../lib/rooms.mjs';
import {clubs} from '../lib/clubs.mjs';
useLocalStore(mkdtempSync(join(tmpdir(),'rival64-test-')));
test('accounts, two-player rated game, scoring once and reconnect',async()=>{
 const tokens={};for(const name of ['testwhite','testblack']){
  const r={setHeader:(k,v)=>tokens[name]=v.split(';')[0]};const created=await auth('register',{name},r);await auth('login',{name,code:created.code},r);assert.equal(await user({headers:{cookie:tokens[name]}}),name);
 }
 const w=await newRoom({minutes:3,increment:2,queue:true,rated:true,preference:'w'},'testwhite');
 const b=await newRoom({minutes:3,increment:2,queue:true,rated:true},'testblack');assert.equal(b.id,w.id);
 for(const [i,[from,to]] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']].entries())await roomAction(w.id,'move',{from,to,ply:i},null,i%2?'testblack':'testwhite');
 for(let i=0;i<2;i++)assert.equal((await roomAction(w.id,null,{},null,'testwhite')).result,'Black wins by checkmate');
 assert.equal((await profile('testblack')).ratings.blitz,1209);assert.equal((await profile('testwhite')).ratings.blitz,1191);assert.ok((await profile('testwhite')).games.includes(w.id));
});
test('physical tournament requires both reports; final scores survive refresh',async()=>{
 const c=await clubs('club-new',{title:'Vienna Chess'},'testwhite');await clubs('club-join',{club:c.id},'testblack');
 const e=await clubs('event-new',{club:c.id,title:'Sunday',physical:true},'testwhite'),args={club:c.id,event:e.id};
 await clubs('event-join',args,'testblack');const r=await clubs('event-round',args,'testwhite');const game=r.rounds[0][0].game;
 const report={...args,game,outcome:'black'};await clubs('event-report',report,'testwhite');let t=await clubs('event-report',report,'testblack');assert.equal(t.table[0].points,1);
 t=await clubs('event-round',args,'testwhite');assert.equal(t.finished,true);
});

