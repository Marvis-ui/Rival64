import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {EventEmitter} from 'node:events';
import hub from '../api/hub.mjs';
import game from '../api/game.mjs';
import {change,useLocalStore,uuid} from '../lib/store.mjs';
import {fresh} from '../lib/rooms.mjs';
useLocalStore(mkdtempSync(join(tmpdir(),'r64-live-')));
async function invoke(fn,body,cookie='',query={}){
 const res={setHeader(k,v){if(k.toLowerCase()==='set-cookie')this.cookie=String(v).split(';')[0]},status(code){this.code=code;return this},json(value){this.value=value}};
 await fn({method:'POST',headers:{cookie},query,body},res);return res;
}
test('sync isolation, private standings, independent appeals and live notifications',async()=>{
 const register=async name=>(await invoke(hub,{action:'register',name})).cookie;
 const a=await register('alice'),b=await register('bobby'),m=await register('reviewone'),n=await register('reviewtwo');
 const act=(cookie,action,body={})=>invoke(hub,{action,...body},cookie);
 await act(a,'learning',{changes:{'learn:1w':'mastered'}});
 assert.equal((await act(a,'learning')).value.values['learn:1w'],'mastered');
 assert.deepEqual((await act(b,'learning')).value.values,{});
 const id=uuid(),room=fresh(300,0,uuid(),uuid());room.names={w:'alice',b:'bobby'};room.rated=room.queue=true;
 await change('rooms/'+id,()=>room);
 await change('competition/ratings',()=>({players:{alice:{blitz:1200},bobby:{blitz:1200}},games:{}}));
 await act(a,'visibility',{listed:true,broadcast:true});
 assert.equal((await act(a,'standings')).value.players.length,1);
 const stream=new EventEmitter(),events=[];stream.setHeader=()=>{};stream.write=x=>events.push(x);
 const listening=game({method:'GET',query:{route:id,events:'1'}},stream);
 try{
  await new Promise(r=>setTimeout(r,300));
  const initial=events.length;
  await change('rooms/'+id,g=>({...g,externalRevision:1}));
  await new Promise(r=>setTimeout(r,650));
  assert.ok(events.length>initial,'shared storage update reaches stream without local notification');
  const move=await invoke(game,{from:'e2',to:'e4',ply:0},a,{route:id+'/move'});
  assert.equal(move.code,200);assert.ok(events.includes('data: refresh\n\n'));
 }finally{stream.emit('close');await listening;}
 assert.equal((await act(a,'watch')).value.games.length,0);
 await act(b,'visibility',{listed:true,broadcast:true});
 assert.equal((await act(a,'watch')).value.games.length,1);
 const reply=await invoke(game,{from:'e7',to:'e5',ply:1},b,{route:id+'/move'});
 assert.equal(reply.code,200);
 const readGame=async cookie=>{
  const res={setHeader(){},status(){return this},json(value){this.value=value}};
  await game({method:'GET',headers:{cookie},query:{route:id}},res);return res.value;
 };
 const white=await readGame(a),black=await readGame(b);
 assert.deepEqual(white.moves,['e4','e5']);assert.deepEqual(white.moves,black.moves);
 assert.equal(white.color,'w');assert.equal(black.color,'b');
 assert.ok(Math.abs(white.clocks.w-black.clocks.w)<1000);
 await invoke(game,{},a,{route:id+'/resign'});
 assert.equal((await readGame(a)).result,'Black wins by resignation');
 assert.equal((await readGame(b)).result,'Black wins by resignation');
 assert.equal((await act(a,'standings')).value.players.find(x=>x.username==='bobby').weekly,2);
 process.env.RIVAL64_MODERATORS='reviewone,reviewtwo';
 await act(a,'report',{id,reason:'Fair play'});
 const item=(await act(m,'cases')).value.items[0];
 const decide=(who,status)=>act(who,'case-update',{id:item.id,status,message:'Review notes'});
 assert.equal((await decide(m,'Upheld')).code,200);
 assert.equal((await invoke(game,{minutes:3,increment:0,queue:true,rated:true},b)).code,403);
 assert.equal((await invoke(game,{},a,{route:id+'/rematch'})).code,403);
 assert.equal((await decide(b,'Appealed')).code,200);
 assert.equal((await decide(m,'Dismissed')).code,403);
 assert.equal((await decide(n,'Dismissed')).code,200);
});
