async function createBattle(){
 if(!account?.name){location.href='/?tab=profile&back='+encodeURIComponent('?tab=puzzles');return;}
 const r=await call('battle-create');location.href='/?tab=puzzles&battle='+r.id;
}
async function battleScreen(id){
 show('Puzzle battle');
 const box=panel('Five positions · One point per solution');
 elem('p','Both players solve the same five positions. A wrong move or skip ends that position. Compare your moves when both finish.',box);
 btn(box,'Copy invite link',()=>share(location.href,box));
 link(box,' Back to tactics','/?tab=puzzles');
 const scores=elem('h3','',box),area=elem('div',null,hub);
 let stamp='',busy=false;
 async function refresh(action='battle-get',extra={}){
  if(busy)return;busy=true;
  try{
   const g=await call(action,{id,...extra});
   scores.textContent=g.players.map((p,i)=>p+' · '+g.scores[i]).join('   /   ');
   const key=JSON.stringify([g.side,g.players,g.fen,g.index,g.done]);
   if(stamp===key)return;stamp=key;area.replaceChildren();
   if(g.side<0){clearInterval(syncTimer);if(g.players.length===1)btn(area,'Join battle',async()=>{await call('battle-join',{id});location.reload();});else elem('p','Both seats are taken.',area);return;}
   if(g.done){
    clearInterval(syncTimer);const [a,b]=g.scores;
    const result=panel(a===b?'Draw':g.players[a>b?0:1]+' wins',area);
    for(let i=0;i<5;i++){elem('h3','Position '+(i+1),result);const row=elem('div',null,result,'spread');g.players.forEach((p,j)=>elem('p',p+' · '+g.comparison[j][i].join(' → '),row));}
    btn(result,'New battle',async()=>{const r=await call('battle-create');location.href='/?tab=puzzles&battle='+r.id;});return;
   }
   if(!g.fen){elem('p',g.players.length===1?'Waiting for a friend to join. Share the invite link.':'Waiting for your opponent to finish.',area);return;}
   const c=new Chess(g.fen),board=panel('Position '+(g.index+1)+' of 5 · '+(c.turn()==='w'?'White':'Black')+' to move',area);
   board.style.maxWidth='660px';
   const play=move=>refresh('battle-move',{move,index:g.index,ply:g.ply});
   mini(board,c,m=>play(m.from+m.to+(m.promotion||'')),c.turn()==='b');
   btn(board,'Skip position',()=>play('skip'));
  }catch(e){noticeHub(e.message);}finally{busy=false;}
 }
 syncTimer=setInterval(()=>refresh(),2000);await refresh();
}
async function startClass(c){
 const r=await call('class-new',{fen:c.fen()});location.href='/?tab=learn&class='+r.id;
}
async function classroom(id){
 show('Position classroom');
 const initial=await call('class-get',{id}),c=new Chess(initial.fen);
 const wrap=elem('div',null,hub,'spread'),left=panel('Try a continuation',wrap),right=panel('Candidate moves',wrap);
 btn(right,'Copy classroom invite',()=>share(location.href,right));
 const summary=elem('p','',right),lines=elem('div',null,right),draft=elem('p','',left);
 let revealed=initial.open;
 const paint=mini(left,c,m=>{if(c.history().length>=12)return;c.move(m);draft.textContent=c.history().join(' ');},c.turn()==='b');
 btn(left,'Undo',()=>{c.undo();paint();draft.textContent=c.history().join(' ');});
 const submit=btn(left,'Submit privately',async()=>{await call('class-submit',{id,line:c.history()});await refresh();});
 const reveal=btn(right,'Reveal all lines',async()=>{await call('class-reveal',{id});await refresh();});
 async function refresh(){
  const r=await call('class-get',{id});revealed=r.open;submit.hidden=revealed;reveal.hidden=!r.host||revealed;
  summary.textContent=r.count+' submitted · '+(revealed?'Revealed':'Private until the host reveals all lines');
  lines.replaceChildren();lines.className='comparisonGrid';
  for(const entry of r.lines){
   const box=elem('section',null,lines);elem('strong',entry.player,box);elem('p',entry.line.join(' '),box);
   const board=new Chess(r.fen);for(const m of entry.line)board.move(m);mini(box,board,null,new Chess(r.fen).turn()==='b');
   btn(box,'Try this line',()=>{c.load(r.fen);for(const m of entry.line)c.move(m);paint();draft.textContent=entry.line.join(' ');});
  }
  if(revealed)clearInterval(syncTimer);
 }
 syncTimer=setInterval(()=>refresh().catch(e=>noticeHub(e.message)),3000);await refresh();
}
function openingLab(){
 show(query.get('opening')==='lesson'?'Opening lessons':'Opening lab');link(hub,'‹ All lessons','/?tab=learn');
 const lines={'Sicilian Defense':'e4 c5','French Defense':'e4 e6','Caro-Kann':'e4 c6','Queen’s Gambit':'d4 d5 c4','Italian Game':'e4 e5 Nf3 Nc6 Bc4','Ruy Lopez':'e4 e5 Nf3 Nc6 Bb5','King’s Indian':'d4 Nf6 c4 g6','London System':'d4 d5 Bf4'};
 const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel('Practice an opening',wrap);
 const opening=select(right,'Opening',Object.keys(lines)),side=select(right,'Play as',['White','Black']),status=elem('p','',right),history=elem('p','',right);
 let c,paint,worker,version=0;
 async function reply(){
  const stamp=version;
  history.textContent=c.history().join(' ');
  if(c.game_over()){status.textContent='Game finished';return;}
  status.textContent='Analyzing…';
  const fen=c.fen(),result=await worker.evaluate(fen,'depth 10');
  if(stamp!==version)return;
  if(c.turn()!==side.value[0].toLowerCase()){uci(c,result.best);paint();return reply();}
  status.textContent='Your move';return result;
 }
 let ready;
 function reset(){
  if(query.get('opening')==='lesson')return;
  version++;worker?.end();worker=engine();c=new Chess();for(const m of lines[opening.value].split(' '))c.move(m);
  left.replaceChildren();const stamp=version;
  paint=mini(left,c,async m=>{
   if(status.textContent!=='Your move')return;
   status.textContent='Checking…';const best=await ready;if(stamp!==version)return;
   const preferred=uci(new Chess(c.fen()),best.best);c.move(m);paint();
   feedback.textContent=m.san===preferred.san?'You found the engine choice.':'You played '+m.san+'. Compare '+preferred.san+'.';
   ready=reply();
  },side.value==='Black');feedback.textContent='';ready=reply();
 }
 const feedback=elem('p','',right);opening.onchange=side.onchange=reset;
 const lesson=elem('details',null,right);elem('summary','Learn this opening move by move',lesson);
 if(query.get('opening')==='lesson'){
  lesson.open=true;left.before(lesson);left.hidden=true;
  elem('p','Play the moves shown by this opening. Switch sides to practice the response.',lesson);
  link(lesson,'Play against Stockfish →','/?tab=learn&opening=play');
  const controls=document.createElement('div');lesson.append(controls);
  controls.append(opening.parentElement,side.parentElement);
  right.hidden=true;lesson.className='hubpanel guidedLesson';
 }
 const lessonBody=elem('div',null,lesson);
 function teach(){
  lessonBody.replaceChildren();
  const moves=lines[opening.value].split(' '),board=new Chess();
  const goals={'Sicilian Defense':'Black challenges d4 from the flank with the c-pawn.','French Defense':'Black prepares a central pawn push to d5.','Caro-Kann':'The c6 pawn supports d5 and leaves the light-squared bishop free.','Queen’s Gambit':'White offers the c-pawn to challenge Black’s central d5 pawn.','Italian Game':'The bishop on c4 points directly at f7.','Ruy Lopez':'White puts pressure on the knight defending e5.','King’s Indian':'Black prepares to develop the bishop on g7.','London System':'White develops the dark-squared bishop before closing the diagonal with e3.'};
  elem('p',goals[opening.value],lessonBody);
  const msg=elem('p','',lessonBody);msg.role='status';
  const paint=mini(lessonBody,board,m=>{
   const expected=moves[board.history().length];
   if(!expected)return;
   if(m.san!==expected){msg.textContent='That move leaves this line. Try again or reveal the next move.';return;}
   board.move(m);advance();
  },side.value==='Black');
  const branches=elem('div',null,lessonBody);
  function advance(){
   if(board.turn()!==side.value[0].toLowerCase()&&moves[board.history().length])board.move(moves[board.history().length]);
   branches.replaceChildren();const prefix=board.history().join(' ');const related=Object.entries(lines).filter(([name,line])=>name!==opening.value&&(!prefix||line.startsWith(prefix+' ')));if(related.length){elem('small','Other lines from here',branches);for(const [name] of related)btn(branches,name,()=>{opening.value=name;opening.onchange();});}
   paint();msg.textContent=board.history().join(' ')+' · '+(moves[board.history().length]?'Your move':'Line complete');
  }
  btn(lessonBody,'Reveal next move',()=>msg.textContent=moves[board.history().length]||'Line complete');
  btn(lessonBody,'Repeat lesson',teach);advance();
 }
 opening.onchange=side.onchange=()=>{reset();teach();};teach();
 btn(right,'Restart line',reset);btn(right,'Review this line',()=>{version++;worker.end();return reviewGame(c.pgn());});
 if(query.has('group'))elem('p','Choose your position and select Invite to classroom to create a shareable room.',right);btn(right,'Invite to classroom',()=>startClass(c));reset();
}

async function downloadPack(){
 const response=await fetch('/chess.js');if(!response.ok)throw Error('Could not load chess rules.');
 const rules=await response.text(),pool=puzzleList.slice(),pack=[];
 while(pack.length<50&&pool.length)pack.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0].slice(1,4));
 function offline(rows){
  let index=0;
  function start(){
   const [fen,line,rating]=rows[index],moves=line.split(' '),c=new Chess(fen);
   const play=u=>c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'});
   play(moves[0]);let i=1,from=null;
   const black=c.turn()==='b',status=document.querySelector('p'),board=document.querySelector('main');
   status.textContent=(black?'Black':'White')+' to move · '+rating+' · '+(index+1)+' / '+rows.length;
   function paint(){
    board.replaceChildren();
    for(let j=0;j<64;j++){
     const k=black?63-j:j,s='abcdefgh'[k%8]+(8-Math.floor(k/8)),p=c.get(s),b=document.createElement('button');
     b.textContent=p?(p.color==='w'?'♙♘♗♖♕♔':'♟♞♝♜♛♚')['pnbrqk'.indexOf(p.type)]:'';
     b.setAttribute('aria-label',s+' '+b.textContent);b.style.background=s===from?'#ffad77':(k%8+Math.floor(k/8))%2?'#80a4b6':'#e1eef1';
     b.onclick=()=>{
      if(i>=moves.length)return;
      if(p?.color===c.turn())from=s;
      else if(from){
       const u=moves[i];
       if(from+s!==u.slice(0,4)||(u.length===5&&prompt('Promote to q, r, b or n')?.toLowerCase()!==u[4]))status.textContent='Try again';
       else{play(u);i++;if(i<moves.length)play(moves[i++]);status.textContent=i>=moves.length?'Solved!':'Continue the combination';}
       from=null;
      }
      paint();
     };board.append(b);
    }
   }
   paint();
  }
  document.querySelector('#next').onclick=()=>{index=(index+1)%rows.length;start();};start();
 }
 const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Rival64 offline</title><style>body{background:#16191b;color:white;font:18px system-ui;max-width:640px;margin:auto;padding:12px}main{display:grid;grid-template-columns:repeat(8,1fr)}main button{aspect-ratio:1;border:0;padding:0;font-size:min(9vw,52px);color:black}#next{padding:12px;margin-top:16px}</style><h1>Rival64 · Offline tactics</h1><p role="status"></p><main></main><button id="next">Next puzzle</button><footer>Positions from the Lichess puzzle database · CC0</footer><script>'+rules+'<\/script><script>('+offline.toString()+')('+JSON.stringify(pack)+')<\/script>';
 const url=URL.createObjectURL(new Blob([html],{type:'text/html'})),a=document.createElement('a');a.href=url;a.download='Rival64-offline.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
