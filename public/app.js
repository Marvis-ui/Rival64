'use strict';
const $=id=>document.getElementById(id);
const files='abcdefgh', glyph={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'};
const labels={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
let id=new URL(location.href).searchParams.get('game'), game=null, local=new Chess(), displayed=local, selected=null, review=null, busy=false, loading=false, changing=false, generation=0, updated=performance.now(), clock=[10,0], key=id?localStorage.getItem('seat:'+id):null;
let playMode=id?'friend':'home', rotated=false, botTimer=null;
const offline=location.protocol==='file:';
const online=()=>Boolean(id);
function note(s){$('notice').textContent=s;}
function clockText(ms){const sec=Math.ceil(Math.max(0,ms)/1000);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
function clocks(){if(!game)return;const bottom=boardFlipped()?'b':'w';for(const [el,c] of [['bottomClock',bottom],['topClock',bottom==='w'?'b':'w']]){
 const ticking=game.phase==='playing'&&game.turn===c;
 const remaining=game.clocks[c]-(ticking?performance.now()-updated:0);if(ticking&&c===game.color&&remaining<=10000&&remaining>0&&!warnedClocks.has(game.id+c)){warnedClocks.add(game.id+c);chessCue('low');}
 $(el).textContent=clockText(remaining);$(el).classList.toggle('ticking',ticking);
}}
const warnedClocks=new Set();let pendingMove=null,localKey='';
function boardFlipped(){return game?((game.color==='b')!==rotated):rotated;}
function draw(){
 const flipped=boardFlipped(), history=game?.moves||local.history(), limit=review??history.length;
 displayed=new Chess(game?.startFen||local.header().FEN||undefined);for(const m of history.slice(0,limit))displayed.move(m);
 const last=displayed.history({verbose:true}).at(-1),legal=selected?displayed.moves({square:selected,verbose:true}).map(m=>m.to):[];
 const board=$('board'), focus=board.contains(document.activeElement)?document.activeElement.dataset.square:null;board.replaceChildren();
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const file=files[flipped?7-col:col],rank=flipped?row+1:8-row,sq=file+rank,p=displayed.get(sq),b=document.createElement('button');
  b.dataset.square=sq;b.className=['sq',(row+col)%2?'deep':'',sq===selected?'selected':'',pendingMove&&[pendingMove.from,pendingMove.to].includes(sq)?'premoved':'',p?.type==='k'&&p.color===displayed.turn()&&displayed.in_check()?'checkedKing':'',legal.includes(sq)?'target':'',p?'occupied':'',[last?.from,last?.to].includes(sq)?'last':''].join(' ');
  b.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'white ':'black ')+labels[p.type]:' empty'));
  if(p)b.append(pieceArt(p.type,p.color));
  for(const [show,cls,value] of [[col===0,'rank',rank],[row===7,'file',file]])if(show){const tag=document.createElement('small');tag.className=cls;tag.textContent=value;b.append(tag);}
  b.onclick=()=>choose(sq);board.append(b);
 }
 if(focus)board.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
 const list=$('moves');list.replaceChildren();if(!history.length){const p=document.createElement('div');p.className='empty';p.textContent='Moves appear here as you play.';list.append(p);}
 for(let i=0;i<history.length;i+=2){const row=document.createElement('div');row.className='moveRow';for(const s of [i/2+1+'.',history[i],history[i+1]||'']){const item=document.createElement('span');item.textContent=s;row.append(item);}list.append(row);}
 if(history.length&&review===null)list.scrollTop=list.scrollHeight;
 const ended=online()?game?.phase==='finished':local.game_over();
 $('clearPending').hidden=!pendingMove;
 $('review').hidden=!ended;$('prev').disabled=limit===0;$('next').disabled=limit===history.length;$('ply').textContent=limit+' / '+history.length;
 if(!online()){const human=local.header().FEN?.split(' ')[1]||'w';for(const [el,color] of [['topName',rotated?'w':'b'],['bottomName',rotated?'b':'w']])$(el).textContent=(color==='w'?'White':'Black')+(playMode==='bot'?(color===human?' · You':' · '+$('difficulty').selectedOptions[0].textContent.split(' · ')[0]):'');$('mode').textContent=local.game_over()?'Game finished':history.length?(local.turn()==='w'?'White':'Black')+' to move':'Local board';if(local.game_over()&&review===null){const reason=showGameResult(local,'',playMode==='bot'?(local.header().FEN?.split(' ')[1]||'w'):null,'local:'+history.length,true);note(reason);$('mode').textContent=reason;}else if(!local.game_over()&&local.in_check())$('mode').textContent+=' · Check';return;}
 $('setup').hidden=true;$('room').hidden=false;if(!game)return;$('leaveQueue').hidden=!(game.queue&&game.phase==='waiting'&&game.color);$('copy').hidden=!!game.queue&&game.phase==='waiting';$('copy').textContent=game.phase==='waiting'?'Copy invite link':'Copy spectator link';
 $('title').textContent=game.rated?'Rated match':game.queue?'Online match':'Friend match';$('mode').textContent=game.seconds/60+' + '+game.increment+(!game.color&&game.phase!=='waiting'?' · Spectating':'');
 const bottom=flipped?'b':'w',top=flipped?'w':'b';for(const [el,c] of [['bottomName',bottom],['topName',top]])$(el).textContent=(game.names?.[c]||(c==='w'?'White':'Black'))+(game.color===c?' · You':'');
 $('fullReview').hidden=!(ended&&history.length);
 $('panelTitle').textContent=game.phase==='finished'?'Game finished':game.phase==='waiting'?'Waiting for a player':'Live match';
 $('status').textContent=game.phase==='finished'?game.result:game.phase==='waiting'&&game.queue?'Looking for another player on this clock.':game.phase==='waiting'?(game.color?'Share the link to start the clock.':'Join as Black to start the game.'):((game.turn==='w'?'White':'Black')+' to move'+(displayed.in_check()?' · Check':''));
 $('join').hidden=!!game.color||game.phase!=='waiting';$('resign').hidden=!game.color||game.phase!=='playing';$('rematch').hidden=!game.color||game.phase!=='finished';
 $('rematch').disabled=game.offer===game.color;$('rematch').textContent=game.offer===game.color?'Rematch offered':game.offer?'Accept rematch':'Offer rematch';clocks();
 if(ended&&review===null&&!game.result.startsWith('Search')){$('status').textContent=showGameResult(displayed,game.result,game.color,id,true);}
}
async function request(path,body){const opt={headers:{authorization:key?'Bearer '+key:''}};if(body){opt.method='POST';opt.headers['content-type']='application/json';opt.body=JSON.stringify(body);}const r=await fetch('/api/rooms'+path,opt);if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.error||'Could not reach the game.');}return r.json();}
function adopt(g){if(g.key){key=g.key;localStorage.setItem('seat:'+g.id,key);}if(g.next&&g.color){localStorage.setItem('seat:'+g.next,key);location.replace('?game='+g.next);return;}
 const changed=!game||game.moves.length!==g.moves.length||game.phase!==g.phase||game.color!==g.color||game.offer!==g.offer;
 const singlePly=game?.id===g.id&&g.moves.length===game.moves.length+1;
 if(singlePly&&g.phase!=='finished')moveCue(g.moves.at(-1));
 if(g.phase!=='playing')pendingMove=null;
 game=g;updated=performance.now();if(changed){selected=null;draw();if(singlePly&&review===null)glide(displayed.history({verbose:true}).at(-1));}clocks();if(pendingMove&&g.turn===g.color&&g.phase==='playing')queueMicrotask(runPremove);}
async function refresh(){if(!id||loading||changing)return;loading=true;const epoch=generation;try{const g=await request('/'+id);if(epoch===generation){adopt(g);if($('notice').dataset.network){note('');delete $('notice').dataset.network;}}}catch(e){if(epoch===generation){note(e.message);$('notice').dataset.network='1';}}finally{loading=false;}}
async function action(name,body={}){if(changing)return;changing=true;generation++;try{adopt(await request('/'+id+'/'+name,body));note('');}catch(e){note(e.message);}finally{changing=false;refresh();}}
async function choose(sq){if(game?.phase==='playing'&&game.color&&game.turn!==game.color&&!changing&&review===null){await queuePremove(sq);return;}if(playMode==='home'||(!id&&['friend','queue'].includes(playMode))||playMode==='bot'&&local.turn()===(local.header().FEN?.split(' ')[1]==='b'?'w':'b')||busy||changing||review!==null||online()&&(!game||game.phase!=='playing'||game.color!==game.turn)||!online()&&local.game_over())return;
 const legal=selected?displayed.moves({square:selected,verbose:true}).filter(m=>m.to===sq):[];
 if(legal.length){busy=true;try{const move={from:selected,to:sq};if(legal[0].promotion){move.promotion=await promote();if(!move.promotion)return;}selected=null;if(id){await action('move',{...move,ply:game.moves.length});return;}else {const played=local.move(move);if(!local.game_over())moveCue(played.san);saveLocal();scheduleBot();}draw();glide(move);}finally{busy=false;}return;}
 const p=displayed.get(sq);selected=selected!==sq&&p?.color===displayed.turn()?sq:null;draw();
}
function promote(){return new Promise(resolve=>{const dlg=$('promotion');$('choices').replaceChildren();for(const type of ['q','r','b','n']){const b=document.createElement('button');b.textContent=labels[type];b.onclick=()=>dlg.close(type);$('choices').append(b);}dlg.returnValue='';dlg.addEventListener('close',()=>resolve(dlg.returnValue),{once:true});dlg.showModal();});}
for(const b of document.querySelectorAll('[data-clock]'))b.onclick=()=>{$('customClock').checked=false;$('customFields').hidden=true;clock=b.dataset.clock.split(',').map(Number);document.querySelector('.presets .active')?.classList.remove('active');b.classList.add('active');};
$('create').onclick=async()=>{$('create').disabled=true;try{const timing=$('customClock').checked?[Number($('clockMinutes').value),Number($('clockExtra').value)]:clock;if($('customClock').checked&&(!$('clockMinutes').reportValidity()||!$('clockExtra').reportValidity()))return;const g=await request('',{minutes:timing[0],increment:timing[1],queue:playMode==='queue',rated:playMode==='queue'&&document.getElementById('rated').checked});id=g.id;rotated=false;history.pushState(null,'','?game='+id);adopt(g);draw();}catch(e){note(e.message);}finally{$('create').disabled=false;}};
$('join').onclick=()=>action('join');$('rematch').onclick=()=>action('rematch');$('resign').onclick=()=>$('confirm').showModal();$('cancel').onclick=()=>$('confirm').close();$('yes').onclick=()=>{$('confirm').close();action('resign');};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);note('Invite link copied.');}catch{$('manual').hidden=false;$('manual').value=location.href;$('manual').select();note('Copy this link to invite your opponent.');}};
function step(d){const length=game?.moves.length??local.history().length;review=Math.max(0,Math.min(length,(review??length)+d));draw();}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);


function savedGame() {
  try {return JSON.parse(localStorage.getItem('rival64-local') || 'null');} catch {return null;}
}
function saveLocal() {
  if(!['pass','bot'].includes(playMode))return;
  try {localStorage.setItem('rival64-local',JSON.stringify({localKey,mode:playMode,moves:local.history(),fen:local.header().FEN,level:$('difficulty').value,rotated,finished:local.game_over()}));if(local.game_over())rememberFinishedLocal();} catch {}
}
function scheduleBot(){
  clearTimeout(botTimer);
  if(playMode!=='bot'||local.turn()!==(local.header().FEN?.split(' ')[1]==='b'?'w':'b')||local.game_over())return;
  botTimer=setTimeout(()=>{
    const level=Number($('difficulty').value);
    const moves=local.moves({verbose:true});
    const values={p:1,n:3,b:3,r:5,q:9,k:100};
    let best=null,high=-Infinity;
    for(const move of moves){
      let score=Math.random()*(level===0?8:0.9)+(values[move.captured]||0)+(move.promotion?8:0);
      if(move.san.includes('#'))score+=1000;
      else if(move.san.includes('+'))score+=level===1?1.5:0.3;
      score+=('de'.includes(move.to[0])&&'45'.includes(move.to[1]))?0.65:0;
      if(level>0){
        local.move(move);
        const counters=local.moves({verbose:true});
        const danger=Math.max(0,...counters.map(counter=>counter.san.includes('#')?1000:values[counter.captured]||0));
        score-=danger*(level===2?1.6:1);
        local.undo();
      }
      if(score>high){high=score;best=move;}
    }
    if(best){local.move(best);if(!local.game_over())moveCue(best.san);}saveLocal();draw();glide(best);
  },260);
}
function homeScreen(){
  clearTimeout(botTimer);
  playMode='home';$('home').hidden=false;$('match').hidden=true;
  const saved=savedGame();$('resume').hidden=!saved?.moves?.length;
  for(const button of document.querySelectorAll('.network'))button.hidden=offline;
}
function enter(mode,saved){
  clearTimeout(botTimer);announcedResult="";playMode=mode;document.getElementById('ratedWrap').hidden=mode!=='queue';review=null;selected=null;rotated=Boolean(saved?.rotated);localKey=saved?.localKey||crypto.randomUUID();local=new Chess(saved?.fen||undefined);
  for(const m of saved?.moves||[])if(!local.move(m))break;
  if(saved)$('difficulty').value=saved.level||'1';
  const network=mode==='friend'||mode==='queue';
  $('home').hidden=true;$('match').hidden=false;$('setup').hidden=!network||!!id;
  $('room').hidden=!id;$('localActions').hidden=network;$('levelLabel').hidden=mode!=='bot';
  $('title').textContent={pass:'Pass and play',bot:'Play a bot',friend:'Friend match',queue:'Play online'}[mode];
  $('panelTitle').textContent={pass:'Pass and play',bot:'Bot match',friend:'Challenge a friend',queue:'Find an opponent'}[mode];
  $('status').textContent={pass:'Take turns on this board. White moves first.',bot:'You play White. Select a piece to see its legal moves.',friend:'Pick a clock and send a game link.',queue:'Choose a clock to find another player searching for the same game.'}[mode];
  $('create').textContent=mode==='queue'?'Find a player':'Create game link';
  note('');draw();scheduleBot();
}
for(const button of document.querySelectorAll('[data-start]'))button.onclick=()=>{
 const saved=savedGame();enter(button.dataset.start,saved?.mode===button.dataset.start&&!saved.finished?saved:null);
};
$('flip').onclick=()=>{rotated=!rotated;saveLocal();draw();};
$('difficulty').onchange=()=>{saveLocal();scheduleBot();};
$('restart').onclick=()=>{if(!local.history().length||local.game_over()||confirm('Start a new game?')){enter(playMode);saveLocal();}};
$('resume').onclick=()=>{const saved=savedGame();if(saved)enter(saved.mode,saved);};
$('leaveQueue').onclick=()=>action('cancel');
function goHome(){if(id){location.assign(location.pathname);return;}homeScreen();}
$('homeButton').onclick=goHome;document.querySelector('.brand').onclick=e=>{e.preventDefault();goHome();};
window.addEventListener('popstate',()=>location.reload());
if(id){enter('friend');refresh();}else homeScreen();
setInterval(()=>{if(!document.hidden&&game?.next==null&&!(game?.phase==='finished'&&!game?.color))refresh();},2000);
setInterval(clocks,120);

