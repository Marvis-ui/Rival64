'use strict';
let botColor='w',botStarted=false,botClock=null,flagResult='',botSearch=null;
function finishedLocal(){return Boolean(flagResult)||local.game_over();}
function stopBot(){clearTimeout(botTimer);botSearch?.end();botSearch=null;}
function remainingBot(color){
 return botClock[color]-(botClock.running===color?Math.max(0,Date.now()-botClock.since):0);
}
const openingTicks=new Set();
function openingWarning(ms,mine,key){
 const box=$('deadline'),seconds=Math.max(0,Math.ceil(ms/1000));
 box.hidden=ms==null||seconds>5;
 if(box.hidden)return;
 const message=seconds?(mine?'Make your first move':'Waiting for opponent')+' · Auto-abort in '+seconds+'s':'Opening time expired';
 if(box.textContent!==message)box.textContent=message;
 box.setAttribute('role','status');
 const beat=key+'/'+seconds;
 if(mine&&seconds&&!openingTicks.has(beat)){openingTicks.add(beat);clockTick(seconds);}
}
function tickBot(){
 if(playMode!=='bot')return;
 for(const [el,color] of [['topClock',rotated?'w':'b'],['bottomClock',rotated?'b':'w']]){
  $(el).textContent=botClock?clockText(remainingBot(color)):'∞';
  $(el).classList.toggle('ticking',botClock?.running===color);
 }
 if(!botClock?.running){openingWarning(null);return;}
 const side=botClock.running,left=remainingBot(side);
 const opening=local.history().length<2?10000-(Date.now()-botClock.since):null;
 openingWarning(opening,side===botColor,localKey+side);
 if(opening!==null&&opening<=0){
  botClock[side]=Math.max(0,botClock[side]-10000);botClock.running=null;
  flagResult='Game aborted';stopBot();stopPlayback();review=null;selected=null;pendingMove=null;
  if($('promotion').open)$('promotion').close('');
  saveLocal();draw();return;
 }
 if(left<=10000&&left>0&&!warnedClocks.has(localKey+side)){warnedClocks.add(localKey+side);chessCue('low');}
 if(left>0)return;
 stopPlayback();review=null;botClock[side]=0;botClock.running=null;flagResult=(side==='w'?'Black':'White')+' wins on time';
 stopBot();selected=null;if($('promotion').open)$('promotion').close('');
 saveLocal();draw();
}
function playLocalMove(move){
 tickBot();if(finishedLocal())return null;
 const side=local.turn(),played=local.move(move);if(!played)return null;
 if(botClock){
  botClock[side]=Math.max(0,remainingBot(side))+botClock.extra;
  botClock.running=local.game_over()?null:local.turn();botClock.since=Date.now();
 }
 if(!local.game_over())moveCue(played.san);
 saveLocal();return played;
}
function startBotGame(){
 if(botStarted&&!finishedLocal())return;
 botColor=$('botSide').value==='auto'?(Math.random()<.5?'w':'b'):$('botSide').value;rotated=botColor==='b';botStarted=true;flagResult='';
 const [minutes,extra]=$('botClock').value.split(',').map(Number);
 botClock=minutes?{w:minutes*60000,b:minutes*60000,extra:extra*1000,running:local.turn(),since:Date.now()}:null;
 saveLocal();draw();scheduleBot();
}
function botPanel(){
 const active=botStarted&&!finishedLocal();
 $('botSetup').hidden=false;$('startBot').hidden=botStarted;
 $('botSide').disabled=$('difficulty').disabled=$('botClock').disabled=botStarted;
 $('restart').hidden=!botStarted;
 const human=botColor;
 $('mode').classList.toggle('liveBot',active);
 if(!botStarted){$('mode').textContent='Ready to play';$('status').textContent='Choose an opponent and a clock, then press Play. Leaving or refreshing forfeits the match.';}
 else if(active){
  $('mode').textContent='● Live · '+(local.turn()===human?'Your move':'Bot thinking')+(local.in_check()?' · Check':'');
  $('status').textContent='Game started. You play '+(human==='w'?'White':'Black')+'. '+(botClock?'The clock is running.':'Untimed game.')+' Leaving or refreshing forfeits this match.';
 }else $('status').textContent=flagResult||resultInfo(local,'',human).reason;
 tickBot();
}
// Scout looks at immediate threats. Raider mixes tactical search with human-scale errors.
function practicalMove(position,level,random=Math.random){
 const board=new Chess(position.fen()),options=board.moves({verbose:true});
 const mate=options.find(m=>m.san.endsWith('#'));
 if(mate)return mate;
 const ranked=options.map(m=>{
  board.move(m);
  const risk=Math.max(0,...board.moves({verbose:true}).map(r=>r.san.endsWith('#')?100:points[r.captured]||0));
  board.undo();
  const development=/^[bn]$/.test(m.piece)&&/[18]$/.test(m.from)?0.7:0;
  const center=/^[c-f][3-6]$/.test(m.to)?0.55:0;
  const value=(points[m.captured]||0)+(points[m.promotion]||0)+development+center+
   (m.san.includes('+')?.35:0)+(m.san.startsWith('O-O')?1.6:0);
  const overlook=random()<(level===0?.28:.07);
  return {m,score:value-risk*(risk>=100?1:overlook?.08:.9)+random()*(level===0?2.1:.85)};
 });
 return ranked.sort((a,b)=>b.score-a.score)[0].m;
}
function scheduleBot(){
 stopBot();
 if(playMode!=='bot'||!botStarted||finishedLocal()||local.turn()===(botColor))return;
 const pace=Number($('botPace').value)||1400;
 const wait=botClock?Math.min(pace,Math.max(100,remainingBot(local.turn())/10)):pace;
 const readyAt=performance.now()+wait;
 botTimer=setTimeout(async()=>{
  const level=Number($('difficulty').value),practical=level===0||(level===1&&Math.random()<.33),worker=practical?{end(){}}:engine();botSearch=worker;
  try{
   const budget=botClock?Math.max(50,Math.min(4000,Math.floor(remainingBot(local.turn())/24))):4000;
   const result=practical?practicalMove(local,level):await worker.evaluate(local.fen(),'depth '+[0,4,10,20][level]+' movetime '+Math.min(budget,[0,180,850,4000][level]));
   await new Promise(resolve=>setTimeout(resolve,Math.max(0,readyAt-performance.now())));
   if(worker!==botSearch)return;
   const san=result.best;
   const move=playLocalMove(practical?result:{from:san.slice(0,2),to:san.slice(2,4),promotion:san[4]||'q'});if(!move)return;
   if(finishedLocal()||local.get(selected||"")?.color!==botColor)selected=null;if(finishedLocal()){pendingMove=null;stopPlayback();review=null;}draw();if(review===null)glide(move);if(pendingMove)queueMicrotask(runPremove);
  }catch(error){if(worker===botSearch){note('Bot interrupted. Retry the move.');const retry=document.createElement('button');retry.textContent='Retry bot';retry.onclick=()=>{note('');scheduleBot();};$('notice').append(retry);}}
  finally{worker.end();if(worker===botSearch)botSearch=null;}
 },20);
}
document.getElementById('startBot').onclick=startBotGame;
setInterval(tickBot,125);

const openings=['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6','e4 e5 Nf3 Nf6 Nxe5 d6','e4 e5 f4 exf4','e4 e5 Nc3 Nf6','e4 e5 Nf3 d6','e4 c6 d4 d5 e5 Bf5','e4 c6 d4 d5 Nc3 dxe4 Nxe4','e4 e6 d4 d5 e5 c5','e4 e6 d4 d5 Nc3 Bb4','e4 d6 d4 Nf6 Nc3 g6','e4 Nf6 e5 Nd5','d4 Nf6 c4 g6 Nc3 d5','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6','d4 d5 c4 dxc4','d4 Nf6 c4 e6 Nf3 b6','d4 f5 c4 Nf6','d4 d5 Bf4 Nf6 e3','c4 c5 Nc3 Nc6','Nf3 Nf6 g3 d5','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6','e4 e5 Nf3 Nc6 Bc4 Nf6','e4 e5 Nf3 Nc6 d4 exd4','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','e4 c5 Nf3 Nc6','e4 e6 d4 d5','e4 c6 d4 d5','e4 d5 exd5 Qxd5','d4 d5 c4 e6 Nc3 Nf6','d4 d5 c4 c6','d4 d5 Nf3 Nf6 Bf4','d4 Nf6 c4 g6 Nc3 Bg7','d4 Nf6 c4 e6 Nc3 Bb4','c4 e5 Nc3','Nf3 d5 d4'];
const grades={Brilliant:['!!','#42d4bf'],Great:['!','#68bcff'],Miss:['×','#ff926e'],Best:['★','#9ad76a'],Excellent:['✓','#ade59c'],Good:['+','#a5ca9d'],Book:['▤','#d8b98c'],Inaccuracy:['?!','#ffce62'],Mistake:['?','#ff9859'],Blunder:['??','#ff7775']};
const points={p:1,n:3,b:3,r:5,q:9,k:0};
// Smooth out large engine swings when the outcome is already decisive.
function expectedScore(cp){return 1/(1+Math.exp(-cp/250));}
let knownOpenings;
function bookPosition(fen){
 const key=f=>f.split(' ').slice(0,4).join(' ');
 if(!knownOpenings){
  knownOpenings=new Set();
  for(const line of openings){const c=new Chess();for(const san of line.split(' ')){if(!c.move(san))break;knownOpenings.add(key(c.fen()));}}
 }
 return knownOpenings.has(key(fen));
}
async function verifyOffer(worker,board,move,score){
 if(score< -30||score>=500||points[move.piece]<3||move.promotion)return false;
 const captures=board.moves({verbose:true}).filter(r=>r.to===move.to&&r.captured&&points[r.captured]-(points[move.captured]||0)>=3);
 if(!captures.length)return false;
 for(const take of captures){
  const c=new Chess(board.fen());c.move(take);
  if(c.game_over()||c.moves({verbose:true}).some(m=>m.to===take.to&&points[m.captured]+(points[move.captured]||0)>=points[take.captured]))return false;
  const reply=await worker.evaluate(c.fen(),'depth 11');
  if(reply.score< -30||expectedScore(score)-expectedScore(reply.score)>.06)return false;
 }
 return true;
}
function gradeMove(board,move,best,loss,book,score,previous){
 if(book)return 'Book';
 const opportunity=previous&&previous.loss>=.1;
 if(move.san===best||loss<.02){
  if(opportunity){
   const prior=previous.side==='w'?-previous.before:previous.before;
   if((prior<=-160&&score>=-40)||(prior<110&&score>=180))return 'Great';
  }
  return move.san===best?'Best':'Excellent';
 }
 if(opportunity&&loss>=.1&&expectedScore(score)+loss>=.7&&score<100)return 'Miss';
 return loss<.05?'Good':loss<.1?'Inaccuracy':loss<.2?'Mistake':'Blunder';
}
function evalText(value){return Math.abs(value)>=9900?(value>0?'White mates':'Black mates'):(value>0?'+':'')+(value/100).toFixed(2);}
async function analyzeLine(data,progress){
 const key='r64-analysis-5:'+JSON.stringify(data);
 try{const cached=JSON.parse(sessionStorage.getItem(key));if(cached?.length===data.moves.length){cached.forEach(progress);return cached;}}catch{}
 const board=new Chess(data.fen),worker=engine(),rows=[];
 try{
  let before=await worker.evaluate(board.fen());
  for(let i=0;i<data.moves.length;i++){
   const fen=board.fen(),side=board.turn(),best=uci(new Chess(fen),before.best),move=board.move(data.moves[i]);
   const after=board.game_over()?{score:board.in_checkmate()?-10000:0}:await worker.evaluate(board.fen());
   const loss=move.san===best?.san?0:Math.max(0,expectedScore(before.score)-expectedScore(-after.score));
   const book=i<18&&data.fen===new Chess().fen()&&bookPosition(board.fen());
   let grade=gradeMove(board,move,best?.san,loss,book,-after.score,rows.at(-1)),alternative='';
   if(!book&&move.san===best?.san){
    const choices=new Chess(fen).moves({verbose:true}).filter(m=>m.san!==move.san);
    if(choices.length){
     const alt=await worker.evaluate(fen,'depth 8 searchmoves '+choices.map(m=>m.from+m.to+(m.promotion||'')).join(' '));
     const other=choices.find(m=>m.from+m.to+(m.promotion||'')===alt.best);
     if(other){alternative=' Next choice: '+other.san+' ('+evalText(side==='w'?alt.score:-alt.score)+').';
      if(expectedScore(before.score)-expectedScore(alt.score)>.17)grade='Great';}
     if(await verifyOffer(worker,board,move,-after.score))grade='Brilliant';
    }
   }
   const sign=side==='w'?1:-1;
   const row={i,side,fen,move,best,grade,alternative,loss,before:sign*before.score,after:-sign*after.score,reply:after.best?uci(new Chess(board.fen()),after.best)?.san:null};
   rows.push(row);progress(row);before=after;
  }
  try{sessionStorage.setItem(key,JSON.stringify(rows));}catch{}
  return rows;
 }finally{worker.end();}
}
async function summarizePosition(position,color,stamp){
 const box=$('highlights');box.replaceChildren();
 const moves=position.history();if(!moves.length)return;
 const caption=elem('p','Finding your strongest moves…',box,'summaryNote'),tiles=elem('div',null,box,'gradeTiles');
 const relevant=[];
 try{
  await analyzeLine({fen:position.header().FEN||new Chess().fen(),moves},row=>{
   if(stamp!==announcedResult)return;
   if(!color||row.side===color)relevant.push(row);
   caption.textContent='Reviewing move '+(row.i+1)+' of '+moves.length;
  });
  if(stamp!==announcedResult)return;
  const highlights=selectHighlights(relevant);
  for(const {grade,count,example} of highlights){
   const tile=elem('button',null,tiles);
   tile.style.color=grades[grade][1];
   elem('strong',grades[grade][0]+' '+count,tile);
   elem('small',grade,tile);
   tile.title='Review '+example.move.san;
   tile.setAttribute('aria-label',count+' '+grade+' · Review '+example.move.san);
   tile.onclick=()=>{
    if(!online())rememberFinishedLocal();
    const params=new URLSearchParams({tab:'review',ply:String(example.i+1)});
    params.set(online()?'gameId':'localId',online()?id:localKey);
    location.assign('/?'+params);
   };
  }
  const swing=relevant.reduce((top,row)=>!top||row.loss>top.loss?row:top,null);
  if(!swing){caption.textContent='Open Game Review to replay the position.';return;}
  const star=highlights[0].example;
  caption.textContent=swing.loss>=.05&&swing.best?'Take another look at '+swing.move.san+'. Stockfish preferred '+swing.best.san+'.':star.move.san+' earned '+star.grade+'. Select a highlight to see the position.';
 }catch{caption.textContent='Open Game Review to retry analysis.';}
}
function selectHighlights(rows){
 const groups=new Map();
 for(const row of rows){
  const group=groups.get(row.grade)||{grade:row.grade,count:0,example:row};
  group.count++;
  if(row.loss>=group.example.loss)group.example=row;
  groups.set(row.grade,group);
 }
 const values=[...groups.values()];
 const picked=[];
 function pick(group){if(group&&!picked.includes(group)&&picked.length<3)picked.push(group);}
 pick(groups.get('Brilliant'));
 pick(groups.get('Great'));
 const strongest=['Best','Excellent','Good'].find(name=>groups.has(name));
 pick(groups.get(strongest));
 const swing=values.filter(g=>g.example.loss>=.05).sort((a,b)=>b.example.loss-a.example.loss)[0];
 if(swing&&picked.length===3)picked.pop();
 pick(swing);
 for(const group of values.sort((a,b)=>b.count-a.count))pick(group);
 return picked;
}
function explainLine(row){
 const names={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
 function describe(m){
  if(!m)return '';
  if(m.san.startsWith('O-O'))return 'castles '+(m.san.startsWith('O-O-O')?'queenside':'kingside');
  return 'moves the '+names[m.piece]+' from '+m.from+' to '+m.to+(m.captured?', taking a '+names[m.captured]:'')+(m.promotion?', promoting to a '+names[m.promotion]:'')+(m.san.includes('#')?' with checkmate':m.san.includes('+')?' with check':'');
 }
 const board=new Chess(row.fen);board.move(row.move.san);
 const reply=row.reply?board.move(row.reply):null;
 return (row.best?'The engine '+describe(row.best)+'. ':'')+(reply?'After '+row.move.san+', the opponent '+describe(reply)+' with '+reply.san+'. ':'')+(row.loss>=.05?'Try this position again before revealing the answer.':'');
}
function mountReview(right,place,data,go,position,variation){
 const report=elem('section',null,null,'coachReport');right.prepend(report);
 const card=elem('div',null,report,'coachCard'),title=elem('strong','Game Review',card),detail=elem('p','Analyzing the game with Stockfish…',card);
 const controls=actions(report),rows=[],buttons=[];
 const exporter=btn(controls,'Download annotated PGN',()=>{
  const game=new Chess(data.fen||undefined);
  const tokens=data.moves.map((san,i)=>{
   const number=game.fen().split(' ')[5],prefix=game.turn()==='w'?number+'. ':i===0?number+'... ':'';
   game.move(san);const row=rows[i];
   return prefix+san+(row?' {'+row.grade+' | White '+evalText(row.after)+(row.best?' | Best '+row.best.san:'')+'}':'');
  });
  const headers='[Event "Rival64 review"]\n[Result "*"]\n'+(data.fen?'[SetUp "1"]\n[FEN "'+new Chess(data.fen).fen()+'"]\n':'');
  const url=URL.createObjectURL(new Blob([headers+'\n'+tokens.join(' ')+' *\n'],{type:'application/x-chess-pgn'}));
  const a=document.createElement('a');a.href=url;a.download='Rival64-review.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 });
 exporter.disabled=true;
 if(window.speechSynthesis)btn(controls,'Read explanation',()=>{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(detail.textContent));});
 const practice=elem('section',null,report);
 const side=select(practice,'Train',['White','Black']);
 const drill=elem('div',null,practice);
 btn(practice,'Retry biggest mistake',()=>{
  const row=rows.filter(x=>x.best&&x.side===side.value[0].toLowerCase()&&x.move.san!==x.best.san).sort((a,b)=>b.loss-a.loss)[0];
  drill.replaceChildren();
  if(!row){elem('p','No alternative found in the moves analyzed so far.',drill);return;}
  const msg=elem('p','Find the engine move for '+side.value+'.',drill);msg.role='status';
  const board=new Chess(row.fen);
  const paint=mini(drill,board,m=>{
   if(m.san!==row.best.san){msg.textContent=m.san+' is legal. Try another move.';return;}
   board.move(m);paint();msg.textContent='Correct! '+m.san+'. '+explainLine(row);
  },row.side==='b');
  btn(drill,'Reveal answer',()=>msg.textContent=row.best.san+' · '+explainLine(row));
  btn(drill,'Save to my puzzles',async()=>{await call('practice',{fen:row.fen,san:row.best.san});noticeHub('Saved to My game puzzles.');});
 });
 btn(practice,'Play the refutation',()=>{
  const row=rows[position()-1];
  drill.replaceChildren();
  if(!row?.reply){elem('p','Select an analyzed move with a legal reply.',drill);return;}
  const board=new Chess(row.fen);board.move(row.move.san);
  const msg=elem('p','Find the strongest reply to '+row.move.san+'.',drill);msg.role='status';
  let solved=false;
  mini(drill,board,m=>{
   if(solved)return;
   if(m.san!==row.reply){msg.textContent=m.san+' is legal. Look for another reply.';return;}
   solved=true;board.move(m);msg.textContent='Correct! '+explainLine(row);
  },board.turn()==='b');
  btn(drill,'Show reply',()=>msg.textContent=row.reply+' · '+explainLine(row));
 });
 btn(practice,'Save missed moves',async()=>{
  const candidates=rows.filter(x=>x.best&&x.side===side.value[0].toLowerCase()&&x.loss>=.05&&x.best.san!==x.move.san);

  const source=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([data.fen,data.moves])))),n=>n.toString(16).padStart(2,'0')).join('');
  const repeated=candidates.sort((a,b)=>b.loss-a.loss).slice(0,5);
  if(!repeated.length){noticeHub('No significant missed moves found for this side so far.');return;}
  for(const row of repeated)await call('practice',{fen:row.fen,san:row.best.san,source});
  noticeHub('Practice these '+repeated.length+' positions in Learn → From your games.');
 });
 const bestButton=btn(controls,'Show best move',()=>{
  const row=rows[position()-1];if(!row?.best)return;variation(row);
 });
 const turning=btn(controls,'Key moment',()=>{if(rows.length)go(rows.reduce((a,b)=>a.loss>b.loss?a:b).i+1);});
 const progress=elem('small','Starting Stockfish…',report);
 const moves=elem('div',null,report,'gradedMoves');
 const graph=elem('div',null,report,'evalGraph');
 data.moves.forEach((san,i)=>buttons.push(btn(moves,(Math.floor(i/2)+1)+(i%2?'… ':'. ')+san,()=>go(i+1))));
 const bar=elem('div',null,place,'evalRail'),fill=elem('div',null,bar);
 place.classList.add('reviewBoard');
 const foot=elem('details',null,report);elem('summary','How Rival64 grades moves',foot);
 elem('p','Stockfish depth 8. Scores favor White when positive. Book marks a line in our opening list. Brilliant recognizes a strong material offer. Great rewards a critical recovery or conversion. Miss flags a lost winning chance after an opponent’s error. Rival64 estimates the impact of other moves from the evaluation swing without adjusting for player rating.',foot);
 function paint(){
  const ply=position(),row=rows[ply-1];
  buttons.forEach((b,i)=>b.classList.toggle('currentPly',i===ply-1));
  bestButton.disabled=!row?.best;turning.disabled=!rows.length;
  const score=row?.after??rows[0]?.before??0;
  fill.style.height=(50+47*Math.tanh(score/400))+'%';bar.title=evalText(score);
  if(!row){title.textContent=ply?'Analyzing this move…':'Starting position';detail.textContent=rows.length?'Select a move or jump to the biggest swing.':'Stockfish is working through the moves.';return;}
  title.textContent=grades[row.grade][0]+' '+row.move.san+' · '+row.grade;
  detail.textContent='White evaluation '+evalText(row.before)+' → '+evalText(row.after)+'. '+(row.best?.san===row.move.san?'Stockfish also chose this move.':'Stockfish preferred '+row.best?.san+'.')+(row.reply?' The strongest reply is '+row.reply+'.':'')+(row.alternative||'')+' '+explainLine(row);
  const cell=place.querySelector('[aria-label^="'+row.move.to+' "]');if(cell){cell.classList.add('reviewMark');cell.dataset.grade=grades[row.grade][0];cell.style.setProperty('--grade',grades[row.grade][1]);}
 }
 analyzeLine(data,row=>{
  rows.push(row);exporter.disabled=rows.length!==data.moves.length;const [symbol,color]=grades[row.grade],b=buttons[row.i];b.textContent+='  '+symbol+' '+row.grade;b.style.color=color;
  const point=btn(graph,'',()=>go(row.i+1));point.title=row.move.san+' · '+evalText(row.after);point.setAttribute('aria-label',point.title);
  point.style.height=(50+47*Math.tanh(row.after/400))+'%';point.style.borderColor=color;
  progress.textContent=rows.length===data.moves.length?'Review complete · Stockfish 10':rows.length+' / '+data.moves.length+' moves analyzed';
  paint();
 }).catch(()=>{progress.textContent='Analysis interrupted. Reload to retry.';});
 return paint;
}



function reviewArrow(place,move){
 const board=place.querySelector('.miniBoard');
 board.querySelector('.moveArrow')?.remove();
 if(!move)return;
 const center=s=>[(s.charCodeAt(0)-97)*100+50,(8-Number(s[1]))*100+50];
 const [x,y]=center(move.from),[u,v]=center(move.to);
 const angle=Math.atan2(v-y,u-x),length=Math.hypot(v-y,u-x);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 800 800');svg.setAttribute('aria-hidden','true');svg.classList.add('moveArrow');
 const arrow=document.createElementNS(svg.namespaceURI,'path');
 arrow.setAttribute('transform','translate('+x+' '+y+') rotate('+(angle*180/Math.PI)+')');
 arrow.setAttribute('d','M12 -8 H'+(length-36)+' V-22 L'+length+' 0 L'+(length-36)+' 22 V8 H12 Z');
 svg.append(arrow);board.append(svg);
}


