import {readFileSync} from 'node:fs';
import {read,change,fail,uuid} from './store.mjs';
import {displayName} from './accounts.mjs';
import {Chess} from './rules.mjs';
let bank;
export async function battle(action,b,name){
 if(!name)fail('Sign in to play a puzzle battle.',401);
 bank??=JSON.parse(readFileSync(new URL('../public/puzzles.json',import.meta.url),'utf8'));
 const seat=()=>({index:0,ply:1,score:0,answers:[]});
 if(action==='battle-create'){
  const id=uuid(),indices=new Set();while(indices.size<5)indices.add(Math.floor(Math.random()*bank.length));
  await change('battles/'+id,()=>({indices:[...indices],players:[name],seats:[seat()]}));return {id};
 }
 if(!/^[a-f0-9-]{36}$/.test(b.id))fail('Invalid invite.');
 const key='battles/'+b.id;
 const g=action==='battle-get'?(await read(key))?.value:await change(key,g=>{
  if(!g)fail('Battle not found.',404);
  if(action==='battle-join'&&!g.players.includes(name)&&g.players.length===1){g.players.push(name);g.seats.push(seat());return g;}
  const me=g.seats[g.players.indexOf(name)];
  if(!me)fail('Both seats are taken.');
  if(action==='battle-join')return g;
  if(g.players.length!==2||me.index>=5||b.index!==me.index||b.ply!==me.ply)fail('Position changed. Refresh the battle.');
  const line=bank[g.indices[me.index]][2].split(' ');
  const move=String(b.move||'');if(move!=='skip'&&!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))fail('Invalid move.');
  me.answers[me.index]??=[];me.answers[me.index].push(move);
  if(move===line[me.ply]){me.ply+=2;if(me.ply<line.length)return g;me.score++;}
  me.index++;me.ply=1;return g;
 });
 if(!g)fail('Battle not found.',404);
 const side=g.players.indexOf(name),me=g.seats[side],done=g.seats.length===2&&g.seats.every(s=>s.index===5);
 const view={side,done,players:await Promise.all(g.players.map(displayName)),scores:g.seats.map(s=>s.score)};
 if(!me)return view;
 if(done)view.comparison=g.seats.map(s=>s.answers);
 if(g.players.length===2&&me.index<5){
  const [,fen,line]=bank[g.indices[me.index]],c=new Chess(fen);
  for(const u of line.split(' ').slice(0,me.ply))c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});
  Object.assign(view,{fen:c.fen(),index:me.index,ply:me.ply});
 }
 return view;
}