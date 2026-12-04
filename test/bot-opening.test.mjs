import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {Chess} from '../lib/rules.mjs';
const source=readFileSync(new URL('../public/coach.js',import.meta.url),'utf8');
test('opening ticks fire once per second and abort freezes the clock',()=>{
 const ticks=[],nodes={},noop=()=>{};
 const ctx={playMode:'bot',rotated:false,localKey:'test',botColor:'w',local:new Chess(),clockTick:n=>ticks.push(n),clockText:String,stopPlayback:noop,stopBot:noop,saveLocal:noop,draw:noop,Date:{now:()=>ctx.now},botClock:{w:300000,b:300000,since:0,running:'w'},$:id=>nodes[id]??={classList:{toggle:noop},setAttribute:noop},review:null,pendingMove:null,selected:null,flagResult:''};
 vm.runInNewContext(source.slice(source.indexOf('function remainingBot'),source.indexOf('function playLocalMove')),ctx);
 for(ctx.now=0;ctx.now<=11000;ctx.now+=125)ctx.tickBot();
 assert.deepEqual(ticks,[5,4,3,2,1]);assert.equal(ctx.flagResult,'Game aborted');assert.equal(ctx.botClock.w,290000);assert.equal(ctx.botClock.running,null);
});
test('Scout recognizes mate and selects legal moves',()=>{
 const ctx={Chess,points:{p:1,n:3,b:3,r:5,q:9,k:0}};
 vm.runInNewContext(source.slice(source.indexOf('function practicalMove'),source.indexOf('function scheduleBot')),ctx);
 const c=new Chess();assert.ok(c.moves().includes(ctx.practicalMove(c,0).san));
 for(const m of ['f3','e5','g4'])c.move(m);
 assert.equal(ctx.practicalMove(c,0).san,'Qh4#');
});
