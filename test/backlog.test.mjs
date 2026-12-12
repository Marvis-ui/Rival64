import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {Chess} from '../lib/rules.mjs';
import {change,useLocalStore,read} from '../lib/store.mjs';
import {roomAction,newRoom} from '../lib/rooms.mjs';
import {score} from '../lib/accounts.mjs';
import {clubs} from '../lib/clubs.mjs';
import {subscribe,publish} from '../lib/broker.mjs';
useLocalStore(mkdtempSync(join(tmpdir(),'r64-variants-')));
const {game960,rank960}=vm.runInNewContext(readFileSync('public/chess960.js','utf8')+';({rank960,game960})',{Chess});
const ranks=Array.from({length:960},(_,i)=>rank960(i));
test('960 unique starts, opposite bishops and king between rooks',()=>{
 assert.equal(new Set(ranks).size,960);assert.equal(ranks[518],'RNBQKBNR');
 for(const rank of ranks){assert.match(rank,/R.*K.*R/);assert.notEqual(rank.indexOf('B')%2,rank.lastIndexOf('B')%2);}
});
test('Chess960 swap, stationary rook or king, blocked, check, transit, revealed attack and lost rights',()=>{
 const setup=(n,r,top='k7')=>game960(n,top+'/8/8/8/8/8/8/'+r+' w - - 0 1');
 for(const [suffix,fen] of [['KR.','5KR1'],['.KR','6KR'],['KR..','4KR2']]){
  const n=ranks.findIndex(r=>new RegExp(suffix+'$').test(r));
  const game=setup(n,fen);assert.ok(game.castle(true),ranks[n]);assert.match(game.board.fen(),/5RK1 b/);
 }
 assert.equal(game960(518).castle(true),false);
 for(const top of ['k3r3','k4r2','k5r1'])assert.equal(setup(518,'4K2R',top).castle(true),false);
 assert.equal(setup(ranks.findIndex(r=>r.indexOf('R')===1&&r.indexOf('K')===4),'rR2K3').castle(false),false);
 const g=setup(518,'4K2R');for(const m of ['Rh2','Kb7','Rh1','Ka8'])assert.ok(g.play(m));assert.equal(g.castle(true),false);
 const black=game960(518,'r3k3/8/8/8/8/8/8/7K b - - 0 1');assert.ok(black.castle(false));assert.match(black.board.fen(),/^2kr4.* w - - 1 2/);
});
const find=(name,variant,preference='auto')=>newRoom({minutes:5,increment:0,queue:true,variant,preference},name);
test('separate casual hill pool, king reaches center, rematch retains rules',async()=>{
 const a=await find(null,'hill','w'),b=await find(null,'standard'),c=await find(null,'hill','b');
 assert.notEqual(a.id,b.id);assert.equal(a.id,c.id);
 await assert.rejects(newRoom({minutes:5,increment:0,rated:true,queue:true,variant:'hill'},'alice'));
 let state,ply=0;
 for(const move of ['e2e4','a7a6','e1e2','a6a5','e2e3','b7b6','e3d4']){
  state=await roomAction(a.id,'move',{from:move.slice(0,2),to:move.slice(2),ply},ply%2?c.key:a.key,null);ply++;
 }
 assert.equal(state.result,'White wins on the hill');
 await roomAction(a.id,'rematch',{},a.key,null);
 const next=await roomAction(a.id,'rematch',{},c.key,null);
 assert.equal((await read('rooms/'+next.next)).value.variant,'hill');
});
test('blocks protect pending queues and invitations',async()=>{
 const a=await find('anna','hill');
 await change('friends/anna-bill',()=>({blocked:'bill'}));
 assert.notEqual((await find('bill','hill')).id,a.id);
 const invite=await newRoom({minutes:1,increment:0},'anna');
 await assert.rejects(roomAction(invite.id,'join',{},null,'bill'),/unavailable/);
});
test('career promotion requires another win and scoring is idempotent',async()=>{
 const g={phase:'finished',rated:true,seconds:300,names:{w:'anna',b:'bill'},result:'White wins'};
 for(let i=1;i<=4;i++)await score('id'+i,g);
 const career=async()=>(await read('competition/ratings')).value.leagues.anna;
 assert.equal((await career()).progress,8);
 await score('id5',{...g,result:'Draw'});assert.equal((await career()).tier,0);
 await score('id6',g);await score('id6',g);assert.equal((await career()).history.length,1);
});
test('series branding and organizer-only commentary',async()=>{
 const club=(await clubs('club-new',{title:'Vienna'},'host')).id;
 await clubs('club-join',{club},'guest');
 const event=(await clubs('event-new',{club,weeks:2,date:'2027-01-03',title:'Winter',accent:'#55ccaa'},'host')).id;
 const b={club,event,text:'Round one starts now'};
 await assert.rejects(clubs('event-comment',b,'guest'));
 const e=await clubs('event-comment',b,'host');
 assert.equal(e.series,event);assert.equal(e.accent,'#55ccaa');assert.equal(e.comments[0].text,b.text);
});
test('broker consumes fragmented invalidations only for subscribed room',async t=>{
 const old={...process.env};process.env.UPSTASH_REDIS_REST_URL='https://mock.invalid';process.env.UPSTASH_REDIS_REST_TOKEN='test';
 t.after(()=>{for(const key of ['UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN'])if(old[key])process.env[key]=old[key];else delete process.env[key];});
 const requests=[];t.mock.method(globalThis,'fetch',async url=>{
  requests.push(url);
  return new Response(new ReadableStream({start(c){for(const s of ['data: message,r64-other,refresh\n','data: mess','age,r64-abc,refresh\r\n'])c.enqueue(new TextEncoder().encode(s));c.close();}}));
 });
 let calls=0;await subscribe('abc',()=>calls++);await publish('abc');assert.equal(calls,1);assert.match(requests[1],/publish\/r64-abc\/refresh/);
});
import hub from '../api/hub.mjs';
import {auth} from '../lib/accounts.mjs';
import {uuid} from '../lib/store.mjs';
async function session(name){
 let cookie;
 await auth('register',{name},{setHeader(k,v){cookie=v.split(';')[0];}});
 return async(action,fields={})=>{
  const res={setHeader(){},status(code){this.code=code;return this;},json(x){this.data=x;}};
  await hub({method:'POST',headers:{cookie},body:{action,...fields},query:{}},res);
  return res;
 };
}
test('legacy import requires staff, validates seats and preserves existing cases',async t=>{
 const old=process.env.RIVAL64_MODERATORS;
 t.after(()=>{if(old===undefined)delete process.env.RIVAL64_MODERATORS;else process.env.RIVAL64_MODERATORS=old;});
 const staff=await session('reviewer'),player=await session('chessfan');
 process.env.RIVAL64_MODERATORS='reviewer';
 const room=uuid();
 await change('rooms/'+room,()=>({names:{w:'chessfan',b:'other'}}));
 for(const from of ['chessfan','outsider'])await change('reports/'+room+'-'+from,()=>({room,from,reason:'Fair play',time:Date.now()}));
 assert.equal((await player('case-import')).code,403);
 assert.equal((await staff('case-import')).data.added,1);
 assert.equal((await staff('case-import')).data.added,0);
 assert.equal((await staff('cases')).data.items[0].subject,'other');
});
test('recall counts the first attempt after seven days only',async()=>{
 const act=await session('student'),fen=new Chess().fen();
 await act('practice',{fen,san:'e4'});
 await change('users/student',a=>{a.practice[0].saved-=8*86400000;return a;});
 await act('recall',{fen,san:'d4'});await act('recall',{fen,san:'e4'});
 const p=(await act('profile')).data.practice[0];
 assert.equal(p.recall,false);assert.equal(p.tries,1);assert.equal(p.wins,0);
});
test('casual broadcasts require both opt-ins and listing, including older pages',async()=>{
 const a=await session('streama'),b=await session('streamb'),id=uuid();
 await change('rooms/'+id,()=>({names:{w:'streama',b:'streamb'},queue:true,phase:'playing',turn:'w',moves:['e4','e5'],clocks:{w:60000},since:Date.now()}));
 await change('competition/live',()=>[...Array.from({length:20},()=>({id:uuid()})),{id}]);
 const opt={listed:true,broadcast:true,casual:true};
 await a('visibility',opt);await b('visibility',{...opt,casual:false});
 assert.equal((await a('watch')).data.next,20);
 assert.equal((await a('watch',{offset:20})).data.games.length,0);
 await b('visibility',opt);
 assert.equal((await a('watch',{offset:20})).data.games[0].id,id);
});

test('Chess960 server handles both castles, full replay, queue isolation and rematch',async()=>{
 const a=await find(null,'960','w'),b=await find(null,'960','b');
 assert.equal(a.id,b.id);assert.equal(a.seed,b.seed);
 await change('rooms/'+a.id,g=>({...g,seed:518}));
 const send=(ply,body)=>roomAction(a.id,'move',{ply,...body},ply%2?b.key:a.key,null);
 await assert.rejects(send(0,{castle:'short'}),/Illegal/);
 const line=['e2e4','e7e5','g1f3','g8f6','f1c4','f8c5','O-O','O-O','d2d3','d7d6'];
 const orthodox=new Chess();let state;
 for(const [ply,uci] of line.entries()){
  const body=uci==='O-O'?{castle:'short'}:{from:uci.slice(0,2),to:uci.slice(2)};
  orthodox.move(uci==='O-O'?uci:body);state=await send(ply,body);
  const replay=globalThis.RivalReplay960(518,state.moves,Chess);
  assert.equal(replay.board.fen().split(' ')[0],orthodox.fen().split(' ')[0]);
  assert.deepEqual(replay.board.history(),state.moves);
 }
 await roomAction(a.id,'resign',{},a.key,null);
 await roomAction(a.id,'rematch',{},a.key,null);
 const next=await roomAction(a.id,'rematch',{},b.key,null);
 assert.equal((await read('rooms/'+next.next)).value.seed,518);
});
test('weekly insights exclude aborted and unrelated games',async()=>{
 const act=await session('weeklyreader');
 const ids=[uuid(),uuid(),uuid()];
 for(const [i,id] of ids.entries())await change('rooms/'+id,()=>({
  phase:'finished',finishedAt:Date.now(),names:{w:i===2?'other':'weeklyreader',b:'otherplayer'},
  moves:['e4','e5','Qh5'],result:i===1?'Game aborted':'Black wins on time'
 }));
 await change('users/weeklyreader',a=>({...a,games:ids}));
 const r=(await act('weekly-insights')).data;
 assert.equal(r.timeouts,1);assert.equal(r.earlyQueen,1);assert.equal(r.games,1);
});
test('blocked players cannot start an online club fixture together',async()=>{
 const club=(await clubs('club-new',{title:'Blitz'},'alice1')).id;
 await clubs('club-join',{club},'bob1');
 const event=(await clubs('event-new',{club,title:'Club match'},'alice1')).id;
 await clubs('event-join',{club,event},'bob1');
 await change('friends/alice1-bob1',()=>({blocked:'alice1'}));
 await assert.rejects(clubs('event-round',{club,event},'alice1'),/restriction/);
 assert.equal((await clubs('event-get',{club,event},'alice1')).rounds.length,0);
});
test('a rook capture followed by equal material recovery is not a sacrifice',async()=>{
 const source=readFileSync('public/coach.js','utf8');
 const verify=vm.runInNewContext(source.slice(source.indexOf('const points='),source.indexOf('function gradeMove'))+';verifyOffer',{Chess});
 const board=new Chess('4k3/8/2p5/3p4/3R4/8/8/3RK3 w - - 0 1');
 const move=board.move('Rxd5');
 assert.equal(await verify({evaluate:async()=>({score:0})},board,move,0),true);
 const even=new Chess('4k3/8/2r5/2p5/2R5/8/8/2R1K3 w - - 0 1');
 const m=even.move('Rxc5');
 assert.equal(await verify({evaluate:async()=>({score:0})},even,m,0),false);
});