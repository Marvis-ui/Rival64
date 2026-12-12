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
const courses=[
 ['Italian Game','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+','Build a pawn center and aim at f7.','Meet central pressure by developing with tempo.'],
 ['Sicilian Defense','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5','Open the center and develop both knights.','Trade a flank pawn for a central pawn and prepare queenside play.'],
 ['French Defense','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4','Hold the advanced pawn chain.','Attack its base on d4.'],
 ['Caro-Kann','e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6','Use your extra space and castle.','Develop the bishop before closing the pawn chain.'],
 ['Queen’s Gambit','d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6','Pressure d5 and develop the queenside.','Support d5 and get the king to safety.'],
 ['Ruy Lopez','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6','Keep the bishop and reinforce e4.','Gain queenside space while developing.'],
 ['King’s Indian','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5','Build a broad pawn center.','Fianchetto the bishop and challenge the center with e5.'],
 ['London System','d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6','Develop the bishop outside the pawn chain.','Pressure d4 and challenge the bishop on f4.'],
 ['Back-rank mate','Re8#','Use the open file. The enemy pawns block their king’s escape.','','6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1'],
 ['Queen and king mate','Qg7#','Use your king to protect the mating square.','','7k/8/5KQ1/8/8/8/8/8 w - - 0 1'],
 ['Win the promotion race','a8=Q h2 Qh1','Promote and stop the opposing pawn on its final square.','','8/P7/8/1k6/8/7p/5K2/8 w - - 0 1']
];
function lessonWhy(board,san){
 const m=new Chess(board.fen()).move(san);
 const idea={
 'e4':'Claim central space and open the diagonal for the bishop.',
 'e5':'Occupy the center and control d4 and f4.',
 'd4':'Claim space and control e5.','d5':'Contest the center and control e4.',
 'c5':'Challenge d4 with a flank pawn.','c4':'Put pressure on d5.',
 'c3':'Support d4 with the c-pawn.','c6':'Prepare or reinforce d5.',
 'e6':'Support d5 and open the dark-squared bishop’s diagonal.',
 'e3':'Reinforce d4 and open the light-squared bishop’s diagonal.',
 'd6':'Control e5 and free the c8 bishop.','Nf3':'Develop a knight toward d4 and e5.',
 'Nf6':'Bring a knight toward e4 and d5.','Nc3':'Add control over d5 and e4.',
 'Nc6':'Increase pressure on d4 and support e5.','Bc4':'Aim the bishop at f7.',
 'Bc5':'Aim the bishop at f2.','Bb5':'Pressure the knight on c6.',
 'Bb4+':'Give check and force White to respond.','Ba4':'Keep pressure on c6 while avoiding the pawn attack.',
 'Bb3':'Keep the bishop on the diagonal toward f7.','a6':'Take b5 away from White’s minor pieces.',
 'b5':'Gain space and attack the bishop on a4.','Bf4':'Develop the bishop before playing e3.',
 'Bf5':'Get the bishop outside the pawn chain before e6.','Bg5':'Pressure the knight on f6.',
 'Be7':'Clear the way for kingside castling.','Be2':'Prepare to castle.',
 'Bd3':'Point the bishop toward h7.','Bd6':'Challenge White’s bishop on f4.',
 'Be3':'Develop and support the knight on d4.','Qb6':'Pressure b2 and d4.',
 'g6':'Make room for the bishop on g7.','Bg7':'Control the long diagonal.',
 'O-O':'Move the king to safety and activate the rook.','Re1':'Support the e4 pawn.',
 'h6':'Ask the bishop on g5 to move or exchange.','Nbd2':'Develop without blocking the c-pawn.',
 'Qh1':'Block promotion before the pawn can become a queen.',
 'h2':'Bring the pawn one step from promotion.'
 };
 if(san.includes('#'))return 'Checkmate. The king has no legal escape.';
 if(m.promotion)return 'Promote to a queen for long-range control.';
 if(m.captured)return 'Capture on '+m.to+' and contest the center with the '+({p:'pawn',n:'knight',b:'bishop',q:'queen'})[m.piece]+'.';
 return idea[san]||'Develop toward the center.';
}

function openingLab(){return study(Number(query.get('line'))||0,query.get('side')==='b'?'b':'w',query.get('mode')||'guide');}
function study(index,side,mode,start=0){
 if(!courses[index])index=0;
 const [name,line,white,black,fen]=courses[index],moves=line.split(' ');
 if(fen)side='w';
 show(name);link(hub,'‹ Learn','/?tab=learn');
 const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel(mode==='test'?'Recall challenge':'Guided practice',wrap);
 const c=new Chess(fen||undefined),key='learn:'+index+side;
 const picker=select(right,'Lesson',courses.map(x=>x[0]));picker.selectedIndex=index;
 picker.onchange=()=>study(picker.selectedIndex,side,mode);
 if(!fen){const color=select(right,'Your pieces',['White','Black']);color.value=side==='w'?'White':'Black';color.onchange=()=>study(index,color.value==='White'?'w':'b',mode);}
 elem('p',side==='w'?white:black,right);
 if(!fen){
  const pin='repertoire:'+index+side;
  const save=btn(right,learned(pin)?'Remove from repertoire':'Save to repertoire',()=>{
   if(learned(pin))saveLearning(pin,'removed');else saveLearning(pin,'1');
   save.textContent=learned(pin)?'Remove from repertoire':'Save to repertoire';
  });
 }
 if(fen){
  const verification=elem('p',null,right);verification.role='status';
  left.addEventListener?.('click',()=>verification.textContent='');
  btn(right,'Check with Lichess tablebase',async()=>{
   const snapshot=c.fen();
   if(c.game_over()){verification.textContent=c.in_checkmate()?'Checkmate':'Draw';return;}
   if(snapshot.split(' ')[0].replace(/[^a-z]/gi,'').length>7){verification.textContent='Tablebases cover up to seven pieces.';return;}
   clean=false;
   verification.textContent='Checking this position…';
   try{
    const response=await fetch('https://tablebase.lichess.ovh/standard?fen='+encodeURIComponent(snapshot),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    const result=await response.json();
    if(snapshot!==c.fen()){verification.textContent='Position changed. Check again.';return;}
    if(!result.category||result.category==='unknown'||!result.moves?.[0]?.san)throw Error();
    verification.textContent='Side to move · '+result.category+' · Best move '+result.moves[0].san+' · Lichess tablebase';
   }catch{verification.textContent='Tablebase unavailable. This position is unverified.';}
  });
 }
 const bar=elem('progress',null,right);bar.max=moves.length;bar.style.width='100%';
 const count=elem('small','',right,'lessonCount'),prompt=elem('h3','',right),why=elem('p','',right),feedback=elem('p','',right),tools=actions(right),log=elem('ol',null,right,'lessonLog');
 prompt.role='status';feedback.role='status';
 let locked=false,clean=true;
 if(window.speechSynthesis)btn(right,'Read lesson aloud',()=>{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance([prompt.textContent,why.textContent,feedback.textContent].join('. ')));});
 const paint=mini(left,c,async m=>{
  if(locked||c.history().length>=moves.length)return;
  const expected=moves[c.history().length];
  if(m.san!==expected&&!(fen&&expected.endsWith('#')&&m.san.endsWith('#'))){clean=false;feedback.textContent=m.san+' is legal. Try another move for this lesson.';return;}
  locked=true;play(m.san);feedback.textContent='Good. '+m.san+' follows the plan.';prompt.textContent='Opponent to move';
  await new Promise(r=>setTimeout(r,480));advance();
 },side==='b');
 function play(san){
  const reason=lessonWhy(c,san),m=c.move(san);paint();
  const item=elem('li',null,null);elem('strong',(m.color===side?'You':'Opponent')+' · '+san,item);elem('div',reason,item);log.prepend(item);
  if(m.color!==side)feedback.textContent='Opponent played '+san+'. '+reason;
 }
 function advance(){
  if(c.turn()!==side&&moves[c.history().length])play(moves[c.history().length]);
  const n=c.history().length,next=moves[n];bar.value=n;tools.replaceChildren();locked=false;
  count.textContent=(side==='w'?'White':'Black')+' · '+Math.ceil((n-(side==='b'?1:0))/2)+' of '+Math.ceil(moves.length/2)+' moves played';
  if(!next){
   locked=true;prompt.textContent='Lesson complete';why.textContent=mode==='test'&&clean?'Perfect recall. You found every move without help.':'Now try the line without hints or keep playing from here.';
   try{saveLearning(key,mode==='test'&&clean?'mastered':learned(key)||'complete');}catch{}
   btn(tools,'Test my memory',()=>study(index,side,'test'));
   if(!c.game_over())btn(tools,'Continue against coach',()=>coachBoard(c,side));
   if(!fen)btn(tools,'Play the other side',()=>study(index,side==='w'?'b':'w','guide'));
   btn(tools,'Next lesson',()=>study((index+1)%courses.length,side,'guide'));return;
  }
  const reveal=()=>{const m=new Chess(c.fen()).move(next);prompt.textContent='Play '+next+' · '+m.from+' → '+m.to;why.textContent=lessonWhy(c,next);
   for(const cell of left.querySelectorAll('[aria-label]'))if([m.from,m.to].includes(cell.getAttribute('aria-label').slice(0,2)))cell.classList.add('hintSquare');};
  if(mode==='guide'&&!fen)reveal();else{prompt.textContent='Your move';why.textContent='Find the continuation on the board.';btn(tools,'Show move',()=>{clean=false;reveal();});}
  btn(tools,'Restart',()=>study(index,side,mode));
  if(!fen){
   btn(tools,'Explore from here',()=>coachBoard(c,side));
   if(n>0)for(const [j,[other,path,,,end]] of courses.entries()){
    if(end||j===index)continue;
    const branch=path.split(' ');
    if(branch[n]!==next&&branch.slice(0,n).join(' ')===c.history().join(' ')){
     btn(tools,'Compare branches · '+next+' / '+branch[n],async()=>{
      const worker=engine(),fen=c.fen(),summary=elem('p','Comparing positions…',tools);summary.role='status';
      try{
       const scores=[];
       for(const san of [next,branch[n]]){
        const copy=new Chess(fen);if(!copy.move(san))continue;
        const result=await worker.evaluate(copy.fen(),'depth 10');
        const reply=result.best?uci(copy,result.best)?.san:null;
        scores.push(san+' · '+evalText((side==='w'?-1:1)*result.score)+(reply?' · reply '+reply:''));
       }
       summary.textContent='White evaluation · '+scores.join(' / ');
      }finally{worker.end();}
     });
     btn(tools,'Instead play '+branch[n]+' · '+other,()=>study(j,side,mode,n));
    }
   }
  }
 }
 for(const san of moves.slice(0,start))play(san);
 advance();
}
function styleMove(c,samples){
 const fen=c.fen().split(' ').slice(0,4).join(' '),moves=c.moves({verbose:true});
 const seen=samples.filter(x=>x.fen===fen);
 const rate=fn=>samples.filter(fn).length/samples.length;
 const best=moves.map(m=>({m,score:seen.filter(x=>x.san===m.san).length*20+
  rate(x=>x.piece===m.piece)*3+(m.captured?rate(x=>x.capture)*5:0)+(/[+#]/.test(m.san)?rate(x=>x.check)*6:0)+
  (m.san.endsWith('#')?100000:0)+(m.promotion==='q'?3:0)+Math.random()})).sort((a,b)=>b.score-a.score)[0].m;
 return c.move(best);
}
function coachBoard(c=new Chess(),side='w',group=false,samples=null,opponent=''){
 show(group?'Position classroom':'Play against coach');link(hub,'‹ Learn','/?tab=learn');
 const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel(group?'Set up your position':'Practice game',wrap);
 if(samples){
  $('hubTitle').textContent=opponent?'Prepare for '+opponent:'Play your style';
  const pct=fn=>Math.round(100*samples.filter(fn).length/samples.length);
  elem('p',samples.length+' sampled moves · '+pct(x=>x.capture)+'% captures · '+pct(x=>x.check)+'% checks',right);
  if(!opponent)elem('p','The bot repeats familiar positions and favors your usual pieces and tactics. It does not reproduce your rating.',right);
 }
 const msg=elem('p','',right),history=elem('p','',right);msg.role='status';let busy=false;
 const paint=mini(left,c,async m=>{if(busy||c.game_over()||!group&&c.turn()!==side)return;c.move(m);paint();await update();},side==='b');
 async function think(){
  const worker=engine();try{return (await worker.evaluate(c.fen(),'depth 10')).best;}finally{worker.end();}
 }
 async function update(){
  history.textContent=c.history().join(' ');
  if(c.game_over()){msg.textContent=c.in_checkmate()?'Checkmate':'Draw';return;}
  if(group){msg.textContent='Move both sides to reach a position. Invite friends to submit their own continuations.';return;}
  if(c.turn()===side){msg.textContent='Your move';return;}
  busy=true;msg.textContent='Coach is thinking…';
  try{const m=samples?styleMove(c,samples):uci(c,await think());paint();await update();msg.textContent='Coach played '+m.san+'. '+msg.textContent;}catch(e){msg.textContent=e.message;btn(right,'Retry',update);}finally{busy=false;}
 }
 if(group)btn(right,'Create classroom invite',()=>startClass(c));
 else{
  btn(right,'Ask coach',async()=>{if(busy||c.game_over())return;busy=true;try{const m=uci(new Chess(c.fen()),await think());msg.textContent='Try '+m.san+' ('+m.from+' → '+m.to+').';}finally{busy=false;}});
  btn(right,'Review this game',()=>{if(!c.history().length)bad('Play a move first.');return reviewGame(c.pgn());});
  btn(right,'New game as '+(side==='w'?'Black':'White'),()=>coachBoard(new Chess(),side==='w'?'b':'w',false,samples,opponent));
 }
 btn(right,'Undo',()=>{if(busy)return;c.undo();if(!group&&c.turn()!==side)c.undo();paint();return update();});
 update();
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

