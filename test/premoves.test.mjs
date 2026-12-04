import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {Chess} from '../lib/rules.mjs';
const source=readFileSync(new URL('../public/match-tools.js',import.meta.url),'utf8');
function setup(){
 const data=new Map(),board=new Chess();board.move('e4');
 const ctx={displayed:board,local:board,playMode:'bot',botColor:'w',botStarted:true,game:null,review:null,changing:false,selected:null,pendingMove:null,
  $:()=>({checked:true}),finishedLocal:()=>board.game_over(),draw(){},note(){},glide(){},scheduleBot(){},playLocalMove:m=>board.move(m),
  sessionStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
 vm.runInNewContext(source.slice(source.indexOf('function playerSide'),source.indexOf('let announcedMatch'))+source.slice(source.indexOf('function saveQueue')),ctx);
 ctx.paintQueue=()=>ctx.saveQueue();return ctx;
}
test('projected knight can be queued again and executes one move per turn',async()=>{
 const c=setup();
 for(const s of ['g1','f3','f3','g5'])await c.queuePremove(s);
 assert.equal(c.projectedPiece('g5').type,'n');
 assert.equal(c.queuedMoves().length,2);
 c.local.move('e5');await c.runPremove();assert.equal(c.local.history().at(-1),'Nf3');
 c.local.move('Nc6');await c.runPremove();assert.equal(c.local.history().at(-1),'Ng5');
});
test('illegal reply clears later moves without moving a piece',async()=>{
 const c=setup();
 for(const s of ['e4','d5','g1','f3'])await c.queuePremove(s);
 c.local.move('e5');await c.runPremove();assert.equal(c.pendingMove,null);assert.equal(c.local.history().length,2);
});
test('reload restores a queue only on the matching game line and seat',async()=>{
 const c=setup();await c.queuePremove('g1');await c.queuePremove('f3');
 c.game={id:'one',phase:'playing',moves:['e4'],color:'w',turn:'b'};c.saveQueue();c.pendingMove=null;
 c.restoreQueue({...c.game,moves:['d4']});assert.equal(c.pendingMove,null);
 c.restoreQueue({...c.game,color:'b'});assert.equal(c.pendingMove,null);
 c.restoreQueue({...c.game,moves:['e4','e5'],turn:'w'});assert.equal(c.pendingMove.to,'f3');
});

for(const takes of [true,false])test('conditional recapture, opponent takes = '+takes,async()=>{
 const c=setup();
 c.local.move('d5');c.local.move('exd5');c.local.move('Qxd5');c.local.move('d4');
 for(const s of ['d1','d4','g1','f3'])await c.queuePremove(s);
 assert.equal(c.queuedMoves().length,2);
 c.local.move(takes?'Qxd4':'Nc6');await c.runPremove();
 assert.equal(c.local.get('d4').type,takes?'q':'p');
 assert.equal(c.queuedMoves().length,takes?1:0);
 assert.equal(c.local.turn(),takes?'b':'w');
});

test('accept three replies while the previous online move awaits acknowledgement',async()=>{
 const c=setup();c.local.undo();
 c.game={id:'delayed',phase:'playing',color:'w',turn:'w',moves:[]};
 vm.runInNewContext("sendingMove={from:'e2',to:'e4',type:'p'}",c);
 assert.ok(c.canQueue());
 for(const s of ['e4','e5','g1','f3','b1','c3'])await c.queuePremove(s);
 assert.equal(c.queuedMoves().length,3);
 assert.equal(c.projectedPiece('e5').type,'p');
});
