'use strict';
const query=new URLSearchParams(location.search);
const hub=$('hubBody'),noticeHub=t=>{$('hubStatus').textContent=t||'';};
let account=null, activeBoard=null, puzzleList=null, sessionReview=null, syncTimer=null,engineJob=0;
function elem(tag,txt,parent,cls){const node=document.createElement(tag);if(txt!==null&&txt!==undefined)node.textContent=txt;if(cls)node.className=cls;if(parent)parent.append(node);return node;}
function panel(title,parent=hub){const p=elem('section',null,parent,'hubpanel');if(title)elem('h2',title,p);return p;}
function input(parent,label,type='text'){const l=elem('label',label,parent);return elem(type==='textarea'?'textarea':'input',null,l,type==='textarea'?'textArea':'field');}
function btn(parent,title,fn){const b=elem('button',title,parent);b.onclick=async()=>{b.disabled=true;noticeHub('');try{await fn();}catch(e){noticeHub(e.message);}finally{b.disabled=false;}};return b;}
function link(parent,title,url){const a=elem('a',title,parent);a.href=url;return a;}
function actions(p){return elem('div',null,p,'actions');}
function select(p,label,options){const l=elem('label',label,p),s=elem('select',null,l);for(const opt of options)elem('option',opt,s);return s;}
function show(title){clearInterval(syncTimer);engineJob++;hub.replaceChildren();$('home').hidden=true;$('match').hidden=true;$('hub').hidden=false;$('hubTitle').textContent=title;noticeHub('');}
function bad(t){throw Error(t);}
async function call(action,details={}){const r=await fetch('/api/hub',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,...details})});const d=await r.json();if(!r.ok)bad(d.error||'Please retry.');return d;}
async function profile(){account=await call('profile');document.querySelector('.profileLink').textContent=account.username||account.name||'Account';return account;}
async function share(url,parent){try{await navigator.clipboard.writeText(url);noticeHub('Link copied.');}catch{const t=input(parent,'Copy this link');t.value=url;t.select();}}
function signin(p){link(p,'Sign in or create an account','/?tab=profile&back='+encodeURIComponent(location.search));}
function replayData(pgn){
 const c=new Chess();if(!c.load_pgn(pgn,{sloppy:true})||!c.history().length)bad('Paste a PGN containing at least one legal move.');
 const hist=c.history(),fen=c.header().FEN||new Chess().fen();return {pgn,moves:hist,fen};
}
function gamePgn(g){const c=new Chess(g.startFen||undefined);for(const m of g.moves)c.move(m);return c.pgn();}
async function googleButton(parent,account,done){
 if(!account.googleClientId)return;
 if(account.googleLinked){elem('p','Google account linked',parent);return;}
 const holder=elem('div',null,parent);
 try {
   const {nonce}=await call('google-start');
   if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{
     const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.onload=resolve;script.onerror=reject;document.head.append(script);
   });
   google.accounts.id.initialize({client_id:account.googleClientId,nonce,auto_select:false,button_auto_select:false,callback:async response=>{
     try {await call('google-login',{credential:response.credential});done();}catch(e){noticeHub(e.message);}
   }});
   holder.className='googleChoice';
   if(account.name)elem('span','Link your Google account',holder);
   const googleControl=elem('div',null,holder,'googleControl');
   google.accounts.id.renderButton(googleControl,{type:'standard',theme:'outline',size:'large',width:196,shape:'rectangular',text:'signin_with'});
 } catch {holder.textContent='Google sign-in could not load. Try again in your browser.';}
}
async function accountScreen(){
 show('Your account');const deviceGames=readLocalArchive(),a=await profile();
 function deviceHistory(){
  if(!deviceGames.length)return;
  const localPanel=panel('Finished on this device');
  for(const g of deviceGames){
   const row=elem('article',null,localPanel,'deviceGame'),details=elem('div',null,row);
   elem('strong',g.title,details);elem('div',g.result,details);
   const c=new Chess();c.load_pgn(g.pgn,{sloppy:true});
   elem('small',Math.ceil(c.history().length/2)+' moves · '+new Date(g.at).toLocaleDateString(),details);
   if(c.history().length)link(row,'Review','/?tab=review&localId='+encodeURIComponent(g.id)).className='reviewLink';
  }
 }
 if(!a.name)deviceHistory();if(!a.name){const p=panel('Player sign-in'),name=input(p,'Username');name.autocomplete='username';name.maxLength=24;
 const code=input(p,'Sign-in key');code.type='password';code.autocomplete='current-password';
 const back=query.get('back');const done=()=>{location.href=back?.startsWith('?')&&back.length<300?'/'+back:'/?tab=profile';};
 googleButton(p,a,done);
 const row=actions(p);btn(row,'Sign in',async()=>{await call('login',{name:name.value,code:code.value});done();});
 btn(row,'Create account',async()=>{const r=await call('register',{name:name.value});p.replaceChildren();elem('h2','Save your sign-in key',p);elem('p','Keep this private. Use your username and this key to sign in on another device.',p);elem('strong',r.code,p,'privateCode');btn(p,'I saved my key',done);});return;}
 const p=panel(a.username||a.name),field=input(p,'Username');field.value=a.username||a.name;field.maxLength=24;field.autocomplete='nickname';
 elem('small','3–24 letters, numbers or underscores. Previous names stay reserved for your account.',p);
 const feedback=elem('p','',p);feedback.role='status';
 btn(p,'Save username',async()=>{try{await call('username',{username:field.value});location.reload();}catch(e){feedback.textContent=e.message;}});
 googleButton(p,a,()=>location.reload());for(const [pool,score] of Object.entries(a.ratings))elem('div',pool[0].toUpperCase()+pool.slice(1)+' · '+score,p,'scoreline');btn(p,'Sign out',async()=>{await call('logout');location.reload();});
 const history=panel('Game history'),items=elem('div',null,history,'archiveRows');
 const key='favorites:'+a.name,stars=new Set(JSON.parse(localStorage.getItem(key)||'[]'));
 const filter=input(history,'Search players or results');items.before(filter.parentElement);
 const fav=btn(history,'Favorites only',()=>{only=!only;fav.textContent=only?'Show all games':'Favorites only';render();});
 items.before(fav);
 let only=false,limit=5;const games=[];
 const more=btn(history,'View all games',async()=>{limit=limit===5?Infinity:5;render();});
 function render(){
  items.replaceChildren();
  const matches=games.filter(g=>(!only||stars.has(g.id))&&(g.w+' '+g.b+' '+g.result).toLowerCase().includes(filter.value.trim().toLowerCase()));
  more.hidden=matches.length<=5;more.textContent=limit===5?'View all games':'Show fewer';
  if(!matches.length)elem('p',games.length?'No matching games.':'No completed games yet.',items);
  for(const g of matches.slice(0,limit)){
   const row=elem('article',null,items,'archiveGame'),winner=g.result.startsWith('White')?'w':g.result.startsWith('Black')?'b':null;
   const outcome=!winner?'Draw':winner===g.side?'Win':'Loss';
   const clock=elem('strong',g.minutes+(g.inc?' + '+g.inc:' min'),row,'archiveClock');
   clock.title=g.result;
   const players=elem('div',null,row,'archivePlayers');
   for(const side of ['w','b']){
    const line=elem('div',null,players);
    elem('span',side==='w'?'♙':'♟',line,'archiveAvatar');
    elem('strong',g[side]+(g.ratings?.[side]?' ('+g.ratings[side]+')':''),line);
    elem('b',winner?winner===side?'1':'0':'½',line);
   }
   const details=elem('div',null,row,'archiveDetails');
   elem('strong',outcome,details,'result'+outcome);
   elem('small',g.result,details);elem('small',g.count+' moves · '+new Date(g.at).toLocaleDateString(),details);
   if(g.count)link(row,'Review','/?tab=review&gameId='+g.id).className='reviewLink';else elem('small','No moves',row);
   const heart=btn(row,stars.has(g.id)?'♥':'♡',()=>{stars.has(g.id)?stars.delete(g.id):stars.add(g.id);localStorage.setItem(key,JSON.stringify([...stars]));render();});
   heart.setAttribute('aria-label','Favorite game');heart.setAttribute('aria-pressed',String(stars.has(g.id)));
  }
 }
 filter.oninput=render;let offset=0;more.hidden=true;
 do{const page=await call('history',{offset});games.push(...page.rows);offset=page.next;}while(offset!==null);
 games.sort((a,b)=>b.at-a.at);render();
 deviceHistory();for(const id of a.imported)link(history,'Saved review · '+id.slice(0,6),'/?tab=review&archive='+id);
}
function mini(parent,chess,onMove,flipped=false){
 const board=elem('div',null,parent,'miniBoard');let selected=null;
 board.onkeydown=e=>{
  const i=[...board.children].indexOf(e.target),n={ArrowLeft:i%8?i-1:i,ArrowRight:i%8===7?i:i+1,ArrowUp:i-8,ArrowDown:i+8}[e.key];
  if(n!==undefined){e.preventDefault();board.children[n]?.focus();}
 };
 const render=()=>{const focus=[...board.children].indexOf(document.activeElement);board.replaceChildren();const targets=selected?chess.moves({square:selected,verbose:true}):[];
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){
  const sq=files[flipped?7-f:f]+(flipped?r+1:8-r),p=chess.get(sq);
  const b=elem('button',null,board,'sq '+((r+f)%2?'deep ':'')+(sq===selected?'selected ':'')+(targets.some(m=>m.to===sq)?'target ':'')+(p?'occupied':''));
  b.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'white ':'black ')+labels[p.type]:' empty'));
  if(p)b.append(pieceArt(p.type,p.color));
  if(f===0)elem('small',String(flipped?r+1:8-r),b,'rank');if(r===7)elem('small',files[flipped?7-f:f],b,'file');
  b.onclick=async()=>{if(!onMove)return;const moves=targets.filter(m=>m.to===sq);if(moves.length){const promotion=moves[0].promotion?await promote(chess.turn()):undefined;if(moves[0].promotion&&!promotion)return;
   const move=moves.find(m=>m.promotion===promotion)||moves[0];selected=null;try{await onMove(move);}catch(e){noticeHub(e.message);}
  }else selected=p?.color===chess.turn()&&selected!==sq?sq:null;render();};
 }board.children[focus]?.focus({preventScroll:true});};
 render();return render;
}
function uci(c,move){return c.move({from:move.slice(0,2),to:move.slice(2,4),promotion:move.slice(4)||'q'});}
function engine(){
 const worker=new Worker('/engine/stockfish.js');let result,resolve,reject,timeout;
 worker.onmessage=e=>{const line=String(e.data),m=/score (cp|mate) (-?\d+)/.exec(line);
 if(m)result={score:m[1]==='mate'?Math.sign(+m[2]||-1)*10000:+m[2],mate:m[1]==='mate'?+m[2]:null};
 if(line.startsWith('bestmove')&&resolve){clearTimeout(timeout);resolve({...result,best:line.split(' ')[1]});resolve=null;}};
 worker.onerror=()=>{clearTimeout(timeout);reject?.(Error('Analysis engine could not start.'));};
 return {evaluate(fen,limit="depth 8"){return new Promise((ok,no)=>{resolve=ok;reject=no;result={score:0};timeout=setTimeout(()=>no(Error('Engine timed out. Retry analysis.')),20000);worker.postMessage('position fen '+fen);worker.postMessage('go '+limit);});},end:()=>worker.terminate()};
}
async function reviewScreen(){
 show('Game review');if(query.has('localId')){const g=readLocalArchive().find(g=>g.id===query.get('localId'));if(!g)bad('Game unavailable on this device.');return reviewGame(g.pgn);}if(query.get('shared')){sessionReview=query.get('shared');const r=await call('review-get',{id:sessionReview});await reviewGame(r.pgn,r.ply,r.fen);return;}
 if(query.get('archive')){const r=await call('archived',{id:query.get('archive')});return reviewGame(r.pgn);}
 if(query.get('gameId')){const r=await fetch('/api/rooms/'+encodeURIComponent(query.get('gameId')));const g=await r.json();if(g.phase!=='finished')bad('Review opens after the game finishes.');return reviewGame(gamePgn(g));}
 const duel=query.get('duel')==='1';const p=panel(duel?'Set up a position duel':'Import a finished game');if(duel){elem('p','Choose a move from a finished game, then challenge a friend to play that position. The rematch swaps colors.',p);btn(p,'Use a sample game',()=>reviewGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. c3 d6 9. h3 Nb8 10. d4 Nbd7',18));}const source=input(p,'Chess.com share link or PGN','textarea');
 const fallback=elem('div',null,p);fallback.hidden=true;const player=input(fallback,'One player’s Chess.com username'),month=input(fallback,'Month played');month.type='month';
 btn(p,'Open review',async()=>{let value=source.value.trim();if(/^https?:/.test(value)){const d=await call('import',{url:value,player:player.value,month:month.value});if(d.details){fallback.hidden=false;noticeHub('Add a player and month to locate this game in the public archive.');return;}value=d.pgn;}await reviewGame(value);});
 const saved=savedGame();if(saved?.moves?.length){btn(p,'Review last local game',()=>reviewGame(gamePgn({moves:saved.moves,startFen:saved.fen})));}link(p,' My saved games','/?tab=profile');
}
async function reviewGame(pgn,initial=0,variation=null){
 const data=replayData(pgn);const requested=Number(query.get('ply'));if(!sessionReview&&Number.isInteger(requested)&&requested>0&&requested<=data.moves.length)initial=requested;show(sessionReview?'Review together':'Game review');const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel('Moves',wrap),c=new Chess(data.fen);let ply=initial,showBoard,syncStamp=0,marks=[];
 const readPly=()=>{c.load(data.fen);for(const san of data.moves.slice(0,ply))c.move(san);};readPly();if(variation)c.load(variation);
 const label=elem('p','',left), place=elem('div',null,left),row=actions(left),line=elem('p','',left);
 let paintReport=()=>{};function paint(){showBoard();paintReport();reviewArrow(place,c.history({verbose:true}).at(-1));list.selectedIndex=ply;for(const sq of marks)place.querySelector('[aria-label^='+sq+']')?.classList.add('reviewMark');label.textContent='Move '+Math.ceil(ply/2)+' · '+(data.moves[ply-1]||'Starting position');}
 async function send(){if(sessionReview){const r=await call('review-set',{id:sessionReview,ply,fen:c.fen(),marks});syncStamp=r.last;}}
 showBoard=mini(place,c,async m=>{c.move(m);line.textContent='Variation · '+m.san;paint();reviewArrow(place,m);await send();});
 async function go(n){ply=Math.max(0,Math.min(n,data.moves.length));readPly();line.textContent='';paint();await send();}
 btn(row,'Previous',()=>go(ply-1));btn(row,'Next',()=>go(ply+1));btn(row,'Reset variation',()=>go(ply));
 const list=select(right,'Jump to a move',['Start',...data.moves.map((s,i)=>(i+1)+'. '+s)]);list.onchange=()=>go(list.selectedIndex);
 place.addEventListener('contextmenu',async e=>{const cell=e.target.closest('.sq');if(!cell)return;e.preventDefault();const sq=cell.getAttribute('aria-label').slice(0,2);marks=marks.includes(sq)?marks.filter(x=>x!==sq):[...marks.slice(-7),sq];paint();await send();});
 const tools=actions(right);btn(tools,'Review together',async()=>{const r=sessionReview?{id:sessionReview}:await call('review-new',{pgn});if(!sessionReview){sessionReview=r.id;await send();}const url=location.origin+'/?tab=review&shared='+r.id;history.replaceState(null,'',url);startSync();await share(url,right);});
 btn(tools,'Play a friend from here',async()=>{const r=await call('position',{fen:c.fen()});localStorage.setItem('seat:'+r.id,r.key);location.href='/?game='+r.id;});
 btn(tools,'Play a bot from here',()=>{if(c.game_over())bad('Choose an earlier, playable move.');$('hub').hidden=true;clearInterval(syncTimer);engineJob++;enter('bot',{fen:c.fen(),level:'1',rotated:c.turn()==='b'});saveLocal();});
 btn(tools,'Save to account',async()=>{await call('archive',{pgn});noticeHub('Saved in your game history.');});
 paintReport=mountReview(right,place,data,go,()=>ply,row=>{
   c.load(row.fen);c.move(row.best.san);paint();reviewArrow(place,row.best);line.textContent='Engine alternative · '+row.best.san;
   for(const cell of place.querySelectorAll('[data-grade]')){delete cell.dataset.grade;cell.classList.remove('reviewMark');}
   for(const sq of [row.best.from,row.best.to])place.querySelector('[aria-label^="'+sq+' "]')?.classList.add('reviewMark');
 });
 btn(tools,'Save best move as puzzle',async()=>{if(!ply)bad('Select a move first.');const pos=new Chess(data.fen);for(const san of data.moves.slice(0,ply-1))pos.move(san);const e=engine();try{const r=await e.evaluate(pos.fen()),fen=pos.fen(),san=uci(pos,r.best).san;await call('practice',{fen,san});noticeHub('Saved in your personal puzzles.');}finally{e.end();}});
 function startSync(){clearInterval(syncTimer);syncTimer=setInterval(async()=>{try{const r=await call('review-get',{id:sessionReview});if(r.last>syncStamp){syncStamp=r.last;ply=r.ply;marks=r.marks||[];c.load(r.fen);paint();}}catch{}},2200);}
 if(sessionReview)startSync();paint();
}
function puzzleGuide(parent,chess){
 const side=chess.turn()==='w'?'White':'Black';
 const banner=elem('div',null,parent,'puzzleTurn');
 banner.dataset.turn=chess.turn();
 const heading=elem('strong',side+' to move',banner);
 const instruction=elem('span','You play '+side+'. Complete the puzzle.',banner);
 const verdict=elem('div','',parent,'puzzleVerdict');verdict.setAttribute('role','status');
 let attempt=0,worker;
 return (move,correct,done,failed=false)=>{
  const token=++attempt,fen=chess.fen();
  heading.textContent=failed?'Run finished':done?'Puzzle solved':side+' to move';
  instruction.textContent=failed?'No lives left.':done?'You completed the line as '+side+'.':correct?'Continue the combination as '+side+'.':'Try another move as '+side+'.';
  verdict.textContent=move.san+' · '+(correct?'Correct':'Outside the puzzle line')+' · Analyzing…';
  worker?.end();const current=worker=engine();
  (async()=>{
   const before=await current.evaluate(fen),board=new Chess(fen),best=uci(new Chess(fen),before.best);
   board.move(move);
   const score=board.game_over()?(board.in_checkmate()?10000:0):-(await current.evaluate(board.fen())).score;
   if(token!==attempt||!verdict.isConnected)return;
   const loss=move.san===best?.san?0:Math.max(0,expectedScore(before.score)-expectedScore(score));
   let grade=gradeMove(board,move,best?.san,loss,false,score,null);
   if(grade==='Best'&&board.in_checkmate()&&new Chess(fen).moves().filter(s=>s.endsWith('#')).length===1)grade='Great';
   verdict.style.color=grades[grade][1];
   verdict.textContent=grades[grade][0]+' '+move.san+' · '+grade+' · '+(correct?'Correct':'Outside the puzzle line');
  })().catch(()=>{if(token===attempt)verdict.textContent=move.san+' · '+(correct?'Correct':'Try again')+' · Analysis unavailable';}).finally(()=>current.end());
 };
}
let puzzleEpoch=0;
addEventListener('pageshow',e=>{if(e.persisted&&query.get('tab')==='puzzles')location.reload();});
async function freshMate(){
 for(let attempt=0;;attempt++){
  if(attempt%24===0)await new Promise(r=>setTimeout(r,0));
  const side=Math.random()<.5?'w':'b',enemy=side==='w'?'b':'w',c=new Chess();c.clear();
  const squares=Array.from({length:64},(_,i)=>'abcdefgh'[i%8]+(1+Math.floor(i/8)));
  for(const [type,color] of [['k',enemy],['k',side],['q',side],['r',side],['n',enemy]]){
   const sq=squares.splice(Math.floor(Math.random()*squares.length),1)[0];c.put({type,color},sq);
  }
  const placement=c.fen().split(' ')[0],fen=placement+' '+side+' - - 0 1';
  if(new Chess(placement+' '+enemy+' - - 0 1').in_check())continue;
  const mates=new Chess(fen).moves({verbose:true}).filter(m=>m.san.endsWith('#'));
  if(mates.length!==1)continue;
  let hash=2166136261;for(const ch of fen)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
  return ['mate_'+(hash>>>0),fen,'- '+mates[0].from+mates[0].to,null];
 }
}
async function freshPuzzle(){
 const take=async()=>{
  const seen=new Set(JSON.parse(localStorage.getItem('r64-seen-v1')||'[]'));
  let rows=puzzleList.filter(r=>!seen.has(r[0]));
  for(let i=rows.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]];}
  for(;;){
   if(!rows.length){const generated=await freshMate();if(seen.has(generated[0]))continue;rows=[generated];}
   const pick=await call('next-puzzle',{choices:rows.map(r=>r[0])});
   const row=pick.guest?rows[0]:rows.find(r=>r[0]===pick.id);
   if(row){seen.add(row[0]);localStorage.setItem('r64-seen-v1',JSON.stringify([...seen]));return row;}
   rows=[];
  }
 };
 return navigator.locks?navigator.locks.request('r64-next-puzzle',take):take();
}
async function puzzleScreen(survival=false){
 show(survival?'Survival Run':'Puzzles');puzzleList??=await (await fetch('/puzzles.json')).json();const owner=await profile(),retryKey='r64-retries:'+(owner.name||'guest');
 const retries=()=>JSON.parse(localStorage.getItem(retryKey)||'{}');
 let run=0,lives=3;const epoch=++puzzleEpoch;
 async function puzzle(repeat=null){
  const fresh=Array.isArray(repeat)?repeat:await freshPuzzle();if(epoch!==puzzleEpoch)return;
  hub.replaceChildren();const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel(survival?'Survival Run':'Tactics',wrap);
  const [id,fen,moves,rating]=fresh,sequence=moves.split(' '),c=new Chess(fen);if(sequence[0]!=='-')uci(c,sequence[0]);let i=1,over=false;
  const practicing=Array.isArray(repeat);let missed=false;const gradeAttempt=puzzleGuide(left,c),info=elem('small',rating?'Puzzle rating '+rating:'Generated · Mate in one',left),status=elem('p','Find the best move.',right),stats=elem('p','',right);
  const score=()=>stats.textContent=survival?'Solved '+run+' · Lives '+lives:'Puzzle '+id;score();
  mini(left,c,async m=>{if(over)return;const u=m.from+m.to+(m.promotion||'');if(u!==sequence[i]&&!(m.san.endsWith('#')&&i===sequence.length-1)){missed=true;const saved=retries();saved[id]={row:fresh,level:0,due:Date.now()};localStorage.setItem(retryKey,JSON.stringify(saved));
   gradeAttempt(m,false,false,survival&&lives===1);status.textContent='Try a different move.';if(survival&&!--lives){over=true;status.textContent='Run finished. You solved '+run+'.';btn(right,'New run',()=>puzzleScreen(true));}score();return;}
   gradeAttempt(m,true,i+2>=sequence.length);moveCue(m.san);c.move(m);i++;if(i<sequence.length){uci(c,sequence[i++]);}
   if(i>=sequence.length){over=true;run++;status.textContent='Solved.';
    if(practicing){const saved=retries(),level=missed?0:Math.min(4,(saved[id]?.level||0)+1),days=[1,2,4,7,14][level];saved[id]={row:fresh,level,due:Date.now()+days*86400000};localStorage.setItem(retryKey,JSON.stringify(saved));status.textContent='Solved. Practice again in '+days+' day'+(days===1?'':'s')+'.';}
    btn(right,'Next fresh puzzle',()=>puzzle());}else status.textContent='Continue the combination.';score();
  },c.turn()==='b');
  if(!survival){
   if(practicing)elem('strong','Retry practice',right);
   btn(right,'Practice missed tactics',()=>{
    const due=Object.values(retries()).filter(x=>x.due<=Date.now()).sort((a,b)=>a.due-b.due);
    if(!due.length){noticeHub('No missed tactics are due on this device.');return;}
    noticeHub('');return puzzle(due[0].row);
   });
   btn(right,'My game puzzles',async()=>{const a=await profile();if(!a.practice?.length)bad('Save a turning point after analyzing one of your games while signed in.');const p=a.practice[Math.floor(Math.random()*a.practice.length)],cc=new Chess(p.fen);hub.replaceChildren();const pane=panel('From your games');const gradePersonal=puzzleGuide(pane,cc);let solved=false;mini(pane,cc,m=>{if(solved)return;gradePersonal(m,m.san===p.san,m.san===p.san);if(m.san!==p.san){noticeHub('Try another move.');return;}cc.move(m);solved=true;noticeHub('Solved.');},cc.turn()==='b');btn(pane,'Back to tactics',()=>puzzle());});btn(right,'Skip puzzle',()=>puzzle());btn(right,'Start Survival Run',()=>puzzleScreen(true));}else link(right,'Back to puzzles','/?tab=puzzles');
 }return puzzle();
}
async function community(){
 show('Clubs & tournaments');await profile();if(!account.name){signin(panel('Join your club'));return;}
 const id=query.get('club'),event=query.get('event');
 if(!id){const p=panel('Your clubs'),list=elem('div',null,p,'rows');
  await Promise.all(account.clubs.map(async id=>{const c=await call('club-get',{club:id});link(list,c.title,'/?tab=clubs&club='+id);}));
  const title=input(p,'Club name');btn(p,'Create club',async()=>{const c=await call('club-new',{title:title.value});location.href='/?tab=clubs&club='+c.id;});return;
 }
 const act=(action,b={})=>call(action,{club:id,event,...b});const c=await act('club-get');$('hubTitle').textContent=c.title;
 if(c.join){btn(panel('Club invitation'),'Join club',async()=>{await act('club-join');location.reload();});return;}
 const labels={};for(let i=0;i<c.members.length;i+=100)Object.assign(labels,(await call('labels',{names:c.members.slice(i,i+100)})).labels);
 const display=n=>labels[n]||n;
 if(!event){for(const [year,completed] of Object.entries(c.seasons||{}).reverse()){const season=panel(year+' season');const scores=new Map();for(const e of Object.values(completed)){elem('p',e.title+' · '+e.table.filter(x=>x.points===e.table[0].points).map(x=>display(x.name)).join(' & '),season);for(const row of e.table)scores.set(row.name,(scores.get(row.name)||0)+row.points);}for(const [name,pts] of [...scores].sort((a,b)=>b[1]-a[1]))elem('div',display(name)+' · '+pts+' season points',season,'scoreline');}
 const p=panel('Club members');elem('p',c.members.map(display).join(', '),p);btn(p,'Copy club invite',()=>share(location.href,p));
  const events=panel('Events'),items=elem('div',null,events,'rows');for(const e of c.events)link(items,e.title,'/?tab=clubs&club='+id+'&event='+e.id);
  if(c.host===account.name){const form=panel('Organize an event'),title=input(form,'Event name'),type=select(form,'Competition',['Club championship','Best of five','Survival Arena']),format=select(form,'Board',['Online','Physical boards']);btn(form,'Create event',async()=>{const e=await act('event-new',{title:title.value,type:type.value,physical:format.value==='Physical boards'});location.href='/?tab=clubs&club='+id+'&event='+e.id;});}return;
 }
 async function refreshEvent(){const e=await act('event-get');hub.replaceChildren();$('hubTitle').textContent=e.title;
  const p=panel(e.type);elem('p',e.format==='online'?'Online boards':'Physical boards · Both players confirm the result',p);const buttons=actions(p);
  if(e.type==='Survival Arena')elem('p','Three lives. Each loss costs a life. Clocks get faster each round; highest score wins after nine rounds.',p);if(!e.rounds.length&&!e.players.includes(account.name))btn(buttons,'Enter event',async()=>{await act('event-join');await refreshEvent();});
  if(c.host===account.name&&!e.finished)btn(buttons,e.rounds.length?'Advance round':'Start first round',async()=>{await act('event-round');await refreshEvent();});
  btn(buttons,'Refresh standings',refreshEvent);btn(buttons,'Copy event link',()=>share(location.href,p));
  const table=panel(e.finished?'Final standings':'Standings');e.table.forEach((v,i)=>elem('div',(i+1)+'. '+display(v.name)+' · '+v.points+' points'+(e.type==='Survival Arena'?' · '+Math.max(0,3-v.losses)+' lives':''),table,'scoreline'));
  for(let i=e.rounds.length-1;i>=0;i--){const round=panel('Round '+(i+1));
   btn(round,'Print pairings',()=>{
    const sheet=document.createElement('section');sheet.className='pairingPrint';
    elem('h1',(c.title||'Rival64')+' · Round '+(i+1),sheet);
    const table=elem('table',null,sheet);
    const head=elem('tr',null,table);for(const title of ['Board','White','Black','Result'])elem('th',title,head);
    e.rounds[i].forEach((m,n)=>{const row=elem('tr',null,table);for(const value of [String(n+1),display(m.w),display(m.b)||'Bye',m.outcome||'________'])elem('td',value,row);});
    document.querySelector('.pairingPrint')?.remove();document.body.append(sheet);
    window.addEventListener('afterprint',()=>sheet.remove(),{once:true});window.print();
   });for(const [n,m] of e.rounds[i].entries()){
   const line=elem('div',null,round,'scoreline');elem('strong','Board '+(n+1)+' · '+display(m.w)+' vs '+(display(m.b)||'bye'),line);elem('p',m.outcome||'Awaiting result',line);
   if(m.b&&[m.w,m.b].includes(account.name)&&!m.outcome){
    if(e.format==='online')btn(line,'Take your seat',async()=>{const r=await act('event-play',{game:m.game});location.href='/?game='+r.game;});
    else{const score=select(line,'Result',['white','black','draw']);if(m.votes?.[account.name])elem('p','You reported '+m.votes[account.name],line);btn(line,'Confirm result',async()=>{await act('event-report',{game:m.game,outcome:score.value});await refreshEvent();});}
   }else if(m.outcome&&m.b&&e.format==='online')link(line,'Review this board','/?tab=review&gameId='+m.game);
  }}
 }await refreshEvent();
}
const selectedTab=query.get('tab');
if(!selectedTab){
 const report=btn($('room'),'Report a game issue',async()=>{if(!game?.color)bad('Join a game first.');const reason=prompt('Reason: Fair play, Abuse, or Game issue','Game issue');if(!reason)return;try{await call('report',{id,reason});note('Your report was recorded.');}catch(e){note(e.message);}});report.style.fontSize='.85rem';report.hidden=true;setInterval(()=>{report.hidden=!(game?.color&&game.names?.[game.color]);},500);
}
if(selectedTab){
 const screens={profile:accountScreen,review:reviewScreen,puzzles:()=>puzzleScreen(query.get("survival")==="1"),clubs:community};
 (screens[selectedTab]||accountScreen)().catch(e=>{noticeHub(e.message);});
}
$('homeButton').addEventListener('click',()=>{if(selectedTab)location.href='/';});
document.querySelector('.brand').addEventListener('click',()=>{if(selectedTab)location.href='/';});
$('fullReview').onclick=()=>{location.href='/?tab=review&gameId='+id;};
if(!selectedTab)setInterval(()=>{if(game?.expected&&game.phase==='waiting')$('status').textContent='Waiting for both assigned players to take their seats.';},500);


