import {read,change,uuid,fail} from './store.mjs';
import {remember} from './accounts.mjs';
import {fresh,roomKey,roomAction} from './rooms.mjs';
const types=['Club championship','Swiss','Survival Arena','Best of five'];
const check=(v)=>{if(!/^[a-f0-9-]{36}$/.test(v||''))fail('Invalid invite.');return v;};
const title=s=>{if(typeof s!=='string'||!s.trim()||s.length>70)fail('Enter a title of 1–70 characters.');return s.trim();};
export async function clubs(action,b,name){
 if(!name)fail('Sign in to enter a club.',401);
 const id=action==='club-new'?uuid():check(b.club),key='clubs/'+id;
 if(action==='club-new'){await change(key,()=>({id,title:title(b.title),host:name,members:[name],events:[]}));await remember(name,'clubs',id);}
 if(action==='club-join'){await change(key,c=>{if(!c)fail('Unknown club.',404);if(c.members.includes(name))return;c.members.push(name);return c;});await remember(name,'clubs',id);}
 const club=(await read(key))?.value;if(!club)fail('Unknown club.',404);
 if(!club.members.includes(name))return {id,title:club.title,join:true};
 if(action==='event-new'){
  if(club.host!==name)fail('Only the organizer can create events.',403);
  const event={id:uuid(),club:id,title:title(b.title),type:types.includes(b.type)?b.type:types[0],format:b.physical?'physical':'online',players:[name],rounds:[],finished:false};
  event.accent=typeof b.accent==='string'&&/^#[a-f0-9]{6}$/i.test(b.accent)?b.accent:'#ff986f';
  if([2,4,8].includes(b.weeks)){event.series=event.id;event.seriesTitle=event.title;}
  const count=[2,4,8].includes(b.weeks)?b.weeks:1,dates=[];
  if(count>1&&!/^\d{4}-\d\d-\d\d$/.test(b.date||''))fail('Choose the first event date.');
  for(let i=0;i<count;i++){
   const date=count===1?'':new Date(Date.parse(b.date)+604800000*i).toISOString().slice(0,10);
   const next={...event,id:i?uuid():event.id,date,title:date?event.title+' · '+date:event.title};
   await change('events/'+next.id,()=>next);dates.push({id:next.id,date,title:next.title});
  }
  await change(key,c=>{c.events.unshift(...dates);return c;});return event;
 }
 if(!action.startsWith('event-'))return club;
 const eventId=check(b.event),ek='events/'+eventId;
 async function snapshot(){
  const event=(await read(ek))?.value;if(!event||event.club!==id)fail('Unknown event.',404);
  const table=Object.fromEntries(event.players.map(p=>[p,{name:p,points:0,losses:0}]));
  await Promise.all(event.rounds.flat().map(async m=>{
   if(!m.b){m.outcome='bye';table[m.w].points++;return;}
   delete m.live;if(event.format==='online'&&!m.outcome){
    const row=(await read(roomKey(m.game)))?.value;
    if(row){const g=await roomAction(m.game,null,{},null,null);if(g.phase==='playing')m.live={line:g.moves,startFen:g.startFen,moves:g.moves.length,last:g.moves.at(-1)||'Opening'};if(g.phase==='finished'&&g.black!==null&&g.result&&g.result!=='Game aborted')m.outcome=g.result.startsWith('White')?'white':g.result.startsWith('Black')?'black':'draw';}
   }
   if(!m.outcome)return;
   if(m.outcome==='draw'){table[m.w].points+=0.5;table[m.b].points+=0.5;}
   else{const [w,l]=m.outcome==='white'?[m.w,m.b]:[m.b,m.w];table[w].points++;table[l].losses++;}
  }));
  return {...event,table:Object.values(table).sort((a,b)=>b.points-a.points||a.losses-b.losses||a.name.localeCompare(b.name))};
 }
 const before=await snapshot();
 if(action==='event-comment'){
  if(club.host!==name)fail('Only the organizer can post commentary.',403);
  const text=String(b.text||'').trim();
  if(!text||text.length>280)fail('Enter 1–280 characters.');
  await change(ek,e=>{
   if(e.finished||e.club!==id)fail('Commentary closed.');
   e.comments=[{text,at:Date.now()},...(e.comments||[])].slice(0,30);return e;
  });
  return snapshot();
 }
 if(action==='event-team'){
  if(name!==club.host)fail('Organizer only.',403);
  await change(ek,e=>{
   if(!e||e.club!==id||e.rounds.length||!e.players.includes(b.player))fail('Assign registered players before round one.');
   e.teams=(e.teams||[]).filter(x=>x.player!==b.player);
   if(b.team?.trim())e.teams.push({player:b.player,team:title(b.team)});
   return e;
  });
 }
 if(action==='event-join'){await change(ek,e=>{if(e.players.includes(name))return;if(e.rounds.length||e.players.length>=(e.type==='Best of five'?2:16))fail('Registration is closed.');e.players.push(name);return e;});}
 if(action==='event-round'){
  if(name!==club.host)fail('Organizer access required.',403);
  if(before.finished||before.players.length<2||before.rounds.flat().some(m=>!m.outcome))fail('Complete the current round first.');
  const round=before.rounds.length,p=before.players.slice(),pairs=[];
  if(before.type==='Best of five'&&p.length!==2)fail('A rivalry needs exactly two players.');
  if(before.type==='Swiss'&&round>=Math.ceil(Math.log2(p.length))||before.type==='Best of five'&&(before.table[0].points>=3||round===5)||before.type==='Club championship'&&round>=(p.length%2?p.length:p.length-1)||before.type==='Survival Arena'&&(before.table.filter(x=>x.losses<3).length<=1||round>=9)){
   await change(ek,e=>{e.finished=true;return e;});
   await change(key,c=>{c.seasons??={};const season=String(new Date().getUTCFullYear());c.seasons[season]??={};c.seasons[season][eventId]={title:before.title,table:before.table,series:before.series,seriesTitle:before.seriesTitle};return c;});return snapshot();
  }
  if(before.type==='Swiss')pairs.push(...swissPairs(before.table,before.rounds));
  else if(before.type==='Best of five')pairs.push(round%2?[p[1],p[0]]:p);
  else if(before.type==='Club championship'){
   if(p.length%2)p.push(null);for(let n=0;n<round;n++)p.splice(1,0,p.pop());
   for(let i=0;i<p.length/2;i++)pairs.push((i+round)%2?[p[p.length-1-i],p[i]]:[p[i],p[p.length-1-i]]);
  }else{const live=before.table.filter(x=>x.losses<3).map(x=>x.name);if(live.length>2){const shift=round%live.length;live.push(...live.splice(0,shift));}for(let i=0;i<live.length;i+=2)pairs.push([live[i],live[i+1]]);}
  const fixtures=pairs.map(([w,b])=>({w:w||b,b:w?b:null,game:uuid()}));
  if(before.format==='online')for(const {w,b} of fixtures){
   if(b&&(await read('friends/'+[w,b].sort().join('-')))?.value?.blocked)fail('A pairing is unavailable due to a contact restriction. No round was started.',409);
  }
  await change(ek,e=>{if(e.rounds.length!==round||e.players.length!==p.filter(Boolean).length&&e.type!=='Survival Arena')fail('Entrants changed. Refresh.',409);e.rounds=before.rounds;e.rounds.push(fixtures);return e;});
 }
 if(action==='event-play'||action==='event-report'){
  const m=before.rounds.flat().find(m=>m.game===b.game);if(!m||!m.b||![m.w,m.b].includes(name))fail('You are not assigned this board.',403);
  if(action==='event-report'){
   if(before.format!=='physical'||!['white','black','draw'].includes(b.outcome))fail('Invalid result.');
   await change(ek,e=>{const match=e.rounds.flat().find(x=>x.game===b.game);if(match.outcome)return;match.votes??={};match.votes[name]=b.outcome;if(match.votes[m.w]===match.votes[m.b])match.outcome=b.outcome;return e;});
  }else{
   if(before.format!=='online')fail('This is a physical board.');
   await change(roomKey(m.game),g=>{if(!g||g.result==='Game aborted'){g=fresh(before.type==='Survival Arena'?Math.max(60,300-30*(before.rounds.findIndex(r=>r.some(x=>x.game===m.game)))):300,0,uuid());g.expected={w:m.w,b:m.b};g.names={w:m.w,b:m.b};g.present=[];}
    if(g.present.includes(name))return;g.present.push(name);if(g.present.length===2){g.black=uuid();g.phase='playing';g.since=Date.now();}return g;});
   await remember(name,'games',m.game);return {game:m.game};
  }
 }
 return snapshot();
}

export function swissPairs(table,rounds){
 const past=rounds.flat(),players=table.map(x=>x.name),score=new Map(table.map(x=>[x.name,x.points]));
 if(players.length%2)players.push(null);
 const balance=n=>past.reduce((v,m)=>v+(m.b?(m.w===n?1:m.b===n?-1:0):0),0);
 const memo=new Map();
 function solve(mask){
  if(!mask)return {cost:0,pairs:[]};
  if(memo.has(mask))return memo.get(mask);
  const i=players.findIndex((_,k)=>mask&(1<<k)),a=players[i];let best;
  for(let j=i+1;j<players.length;j++)if(mask&(1<<j)){
   const b=players[j],rest=solve(mask^(1<<i)^(1<<j));
   const repeat=past.some(m=>m.w===a&&m.b===b||m.w===b&&m.b===a);
   const cost=rest.cost+(repeat?100000:0)+(b===null?score.get(a)*1000+players.length-i:Math.abs(score.get(a)-score.get(b))*100-Math.abs(balance(a)-balance(b)));
   if(!best||cost<best.cost)best={cost,pairs:[b!==null&&balance(a)>balance(b)?[b,a]:[a,b],...rest.pairs]};
  }
  memo.set(mask,best);return best;
 }
 return solve((1<<players.length)-1).pairs;
}

