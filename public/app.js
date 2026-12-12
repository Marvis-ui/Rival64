'use strict';
const $=id=>document.getElementById(id);
const files='abcdefgh', glyph={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'};
const labels={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
let playback=null;
let id=new URL(location.href).searchParams.get('game'), game=null, local=new Chess(), displayed=local, selected=null, review=null, busy=false, loading=false, changing=false, generation=0, updated=performance.now(), clock=[10,0], key=id?localStorage.getItem('seat:'+id):null;
let playMode=id?'friend':'home', rotated=false, botTimer=null;
const offline=location.protocol==='file:';
const online=()=>Boolean(id);
function note(s){$(!$('timePicker').hidden?'pickerNotice':'notice').textContent=s;}
function clockText(ms){const sec=Math.ceil(Math.max(0,ms)/1000);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
function clocks(){if(!game)return;
 openingWarning(game.openingMs==null?null:game.openingMs-performance.now()+updated,game.turn===game.color,game.id+game.turn);
 const bottom=boardFlipped()?'b':'w';for(const [el,c] of [['bottomClock',bottom],['topClock',bottom==='w'?'b':'w']]){
 const ticking=game.phase==='playing'&&game.turn===c;
 const remaining=game.clocks[c]-(ticking?performance.now()-updated:0);if(ticking&&c===game.color&&remaining<=10000&&remaining>0&&!warnedClocks.has(game.id+c)){warnedClocks.add(game.id+c);chessCue('low');}
 $(el).textContent=clockText(remaining);$(el).classList.toggle('ticking',ticking);
}}
const warnedClocks=new Set();let pendingMove=null,localKey='';
function boardFlipped(){return game?((game.color==='b')!==rotated):rotated;}
function draw(){
 const flipped=boardFlipped(), history=game?.moves||local.history(), limit=review??history.length;
 const state960=game?.variant==='960'?replay960(game.seed,history.slice(0,limit)):null;
 castleControls(state960);
 displayed=state960?.board||new Chess(game?.startFen||local.header().FEN||undefined);
 if(!state960)for(const m of history.slice(0,limit))displayed.move(m);
 const last=displayed.history({verbose:true}).at(-1),legal=selected?displayed.moves({square:selected,verbose:true}).map(m=>m.to):[];
 const board=$('board'), focus=board.contains(document.activeElement)?document.activeElement.dataset.square:null;board.replaceChildren();
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const file=files[flipped?7-col:col],rank=flipped?row+1:8-row,sq=file+rank,p=canQueue()?projectedPiece(sq):displayed.get(sq),b=document.createElement('button');
  b.dataset.square=sq;b.className=['sq',(row+col)%2?'deep':'',sq===selected?'selected':'',queuedMoves().some(m=>m.from===sq||m.to===sq)?'premoved':'',p?.type==='k'&&p.color===displayed.turn()&&displayed.in_check()?'checkedKing':'',(canQueue()&&selected?possiblePremove(selected,sq):legal.includes(sq))?'target':'',p?'occupied':'',[last?.from,last?.to].includes(sq)?'last':''].join(' ');
  b.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'white ':'black ')+labels[p.type]:' empty'));
  if(p)b.append(pieceArt(p.type,p.color));
  const order=review===null?queuedMoves().map((m,i)=>m.to===sq?i+1:null).filter(Boolean):[];
  if(order.length){const badge=document.createElement('span');badge.className='queueOrder';badge.textContent=order.join(',');b.append(badge);b.setAttribute('aria-label',b.getAttribute('aria-label')+', premove '+badge.textContent);}
  for(const [show,cls,value] of [[col===0,'rank',rank],[row===7,'file',file]])if(show){const tag=document.createElement('small');tag.className=cls;tag.textContent=value;b.append(tag);}
  b.onclick=()=>choose(sq);board.append(b);
 }
 if(focus)board.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
 const list=$('moves');list.replaceChildren();if(!history.length){const p=document.createElement('div');p.className='empty';p.textContent='Moves appear here as you play.';list.append(p);}
 for(let i=0;i<history.length;i+=2){const row=document.createElement('div');row.className='moveRow';for(const s of [i/2+1+'.',history[i],history[i+1]||'']){const n=i+row.children.length,clickable=row.children.length>0&&!!s,item=document.createElement(clickable?'button':'span');item.textContent=s;if(clickable){item.onclick=()=>{stopPlayback();seek(n);};if(n===limit)item.setAttribute('aria-current','step');}row.append(item);}list.append(row);}
 if(history.length&&review===null)list.scrollTop=list.scrollHeight;else {const row=list.querySelector('[aria-current]')?.parentElement;if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight/2;}
 const ended=online()?game?.phase==='finished':finishedLocal();
 const worth={p:1,n:3,b:3,r:5,q:9,k:0},taken={w:'',b:''};
 for(const m of displayed.history({verbose:true}))if(m.captured)taken[m.color]+=({p:'♟',n:'♞',b:'♝',r:'♜',q:'♛'})[m.captured];
 const balance=displayed.board().flat().reduce((v,p)=>p?v+worth[p.type]*(p.color==='w'?1:-1):v,0);
 for(const [where,c] of [['top',flipped?'w':'b'],['bottom',flipped?'b':'w']]){
  const el=$(where+'Taken'),lead=c==='w'?balance:-balance;
  el.textContent=taken[c]+(lead>0?' +'+lead:'');el.title='Captured '+(taken[c]||'none')+' · Material '+lead;
  const icon=el.parentElement.querySelector('.avatar');icon.classList.toggle('dark',c==='b');icon.textContent=c==='b'?'♞':'♘';
 }
 saveQueue();showTurn();$('clearPending').hidden=!pendingMove;
 const signed=n=>n>0?'+'+n:String(n);
 const actual=game?.rating&&game.color?(game.color==='w'?1:-1)*game.rating.delta:null;
 $('forecast').textContent=game?.forecast?'Estimated rating · '+game.forecast.map((n,i)=>['Win','Draw','Loss'][i]+' '+signed(n)).join(' / '):actual!==null?'Rating change '+signed(actual):game?.result==='Game aborted'?'No rating change':'';
 $('forecast').hidden=!$('forecast').textContent;
 $('deadline').hidden=!game||game.openingMs==null;
 const localActive=!online()&&!ended&&(playMode==='pass'||playMode==='bot'&&botStarted);
 $('localResign').hidden=$('localDraw').hidden=!localActive;
 $('review').hidden=!history.length&&!pendingMove;
 $('first').disabled=!limit;$('last').disabled=limit===history.length;
 $('replayLive').disabled=limit===history.length;
 $('replayLive').textContent=playback?'Ⅱ':'▶';
 $('replayLive').setAttribute('aria-label',playback?'Pause replay':'Replay to latest');
 $('prev').disabled=limit===0&&!pendingMove;
 $('prev').title=pendingMove?'Cancel last premove':'Previous position';$('next').disabled=limit===history.length;$('ply').textContent=limit+' / '+history.length+(review!==null?' · Replay':'');
 if(!online()){const human=botColor;for(const [el,color] of [['topName',rotated?'w':'b'],['bottomName',rotated?'b':'w']])$(el).textContent=(color==='w'?'White':'Black')+(playMode==='bot'?(color===human?' · You':' · '+$('difficulty').selectedOptions[0].textContent.split(' · ')[0]):'');$('mode').textContent=finishedLocal()?'Game finished':history.length?'Playing':'Local board';if(finishedLocal()&&review===null){const reason=showGameResult(local,flagResult,playMode==='bot'?(botColor):null,'local:'+history.length,true);note(reason);$('mode').textContent=reason;}else if(!finishedLocal()&&local.in_check())$('mode').textContent+=' · Check';if(playMode==='bot')botPanel();return;}
 $('setup').hidden=true;$('room').hidden=false;if(!game)return;$('leaveQueue').hidden=!(game.queue&&game.phase==='waiting'&&game.color);$('copy').hidden=!!game.queue&&game.phase==='waiting';$('copy').textContent=game.phase==='waiting'?'Copy invite link':'Copy spectator link';
 $('title').textContent=state960?'Chess960 #'+game.seed:game.variant==='hill'?'King of the Hill':game.rated?'Rated match':game.queue?'Online match':'Friend match';$('mode').textContent=game.seconds/60+' + '+game.increment+(!game.color&&game.phase!=='waiting'?' · Spectating':'');
 const bottom=flipped?'b':'w',top=flipped?'w':'b';for(const [el,c] of [['bottomName',bottom],['topName',top]])$(el).textContent=(matchLabels[game.names?.[c]]||game.names?.[c]||(c==='w'?'White':'Black'))+(game.color===c?' · You':'');
 $('fullReview').hidden=!(ended&&history.length);
 $('panelTitle').textContent=game.phase==='finished'?'Game finished':game.phase==='waiting'?'Waiting for a player':'Live match';
 $('status').textContent=game.phase==='finished'?[game.result,game.abortReason].filter(Boolean).join(' · '):game.phase==='waiting'&&game.queue?(game.estimatedWait?'Typical wait · '+game.estimatedWait+' s on this clock':'Searching · Too few recent matches to estimate wait'):game.phase==='waiting'?(game.color?'Share the link to start the clock.':'Join as Black to start the game.'):('Match in progress'+(displayed.in_check()?' · Check':''));
 $('join').hidden=!!game.color||game.phase!=='waiting';$('resign').hidden=!game.color||game.phase!=='playing';$('rematch').hidden=!game.color||game.phase!=='finished';
 const incoming=game.drawOffer&&game.drawOffer!==game.color;
 $('drawChoice').hidden=$('resign').hidden;
 $('drawChoice').textContent=incoming?'Accept draw':game.drawOffer?'Withdraw draw offer':'Offer draw';
 $('drawChoice').onclick=()=>action(incoming?'acceptDraw':game.drawOffer?'withdrawDraw':'offerDraw');
 $('declineDraw').hidden=$('resign').hidden||!incoming;$('declineDraw').onclick=()=>action('declineDraw');
 $('rematch').disabled=game.offer===game.color;$('rematch').textContent=game.offer===game.color?'Rematch offered':game.offer?'Accept rematch':'Offer rematch';clocks();
 if(ended&&review===null&&!game.result.startsWith('Search')){$('status').textContent=showGameResult(displayed,game.result,game.color,id,true);}
}
async function request(path,body){const opt={headers:{authorization:key?'Bearer '+key:''}};if(body){opt.method='POST';opt.headers['content-type']='application/json';opt.body=JSON.stringify(body);}const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),body?12000:4000);let r;try{r=await fetch('/api/rooms'+path,{...opt,cache:'no-store',signal:controller.signal});}finally{clearTimeout(timer);}if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.error||'Could not reach the game.');}return r.json();}
const matchLabels=Object.create(null);
function adopt(g){
 if(g.queue&&g.color&&g.phase==='finished'&&['Search cancelled','Search expired'].includes(g.result)){
  const params=new URLSearchParams({play:'online',clock:[g.seconds/60,g.increment].join(','),variant:g.variant||'standard',rated:g.rated?'1':'0',result:g.result==='Search expired'?'expired':'cancelled'});
  if(history.state?.custom)params.set('custom','1');
  location.replace('/?'+params);return;
 }
 if(!game)restoreQueue(g);
 const names=Object.values(g.names||{}).filter(n=>n&&!(n in matchLabels));
 if(names.length){for(const n of names)matchLabels[n]=n;call('labels',{names}).then(r=>{Object.assign(matchLabels,r.labels);if(game?.id===g.id)draw();}).catch(()=>{});}
 if(g.key){key=g.key;localStorage.setItem('seat:'+g.id,key);}if(g.next&&g.color){localStorage.setItem('seat:'+g.next,key);location.replace('?game='+g.next);return;}
 const changed=!game||game.moves.length!==g.moves.length||game.phase!==g.phase||game.color!==g.color||game.offer!==g.offer||game.drawOffer!==g.drawOffer;
 const singlePly=game?.id===g.id&&g.moves.length===game.moves.length+1;
 if(singlePly&&g.phase!=='finished')moveCue(g.moves.at(-1));
 if(g.phase!=='playing')pendingMove=null;
 if(pendingMove&&g.turn===g.color&&review!==null){stopPlayback();review=null;}
 if(g.phase==='finished'&&game?.phase!=='finished'){stopPlayback();review=null;}
 game=g;updated=performance.now();if(changed){if(g.phase!=="playing"||!g.color)selected=null;draw();if(selected&&projectedPiece(selected)?.color!==g.color){selected=null;draw();}if(singlePly&&review===null)glide(displayed.history({verbose:true}).at(-1));}clocks();if(pendingMove&&g.turn===g.color&&g.phase==='playing')queueMicrotask(runPremove);}
let retryAt=0;
const networkSamples=[];
function networkQuality(ms){
 networkSamples.push(ms);if(networkSamples.length>20)networkSamples.shift();
 const good=networkSamples.filter(Number.isFinite).sort((a,b)=>a-b);
 const failed=networkSamples.length-good.length;
 const median=good[Math.floor(good.length/2)];
 return (failed>=2?'Unstable':median<250?'Good':median<700?'Delayed':'Slow')+' · '+Math.round(ms)+' ms · '+failed+'/'+networkSamples.length+' checks failed';
}
async function refresh(){if(Date.now()<retryAt)return;if(!id||loading||changing)return;loading=true;const epoch=generation,started=performance.now();try{const g=await request('/'+id);if(epoch===generation){const elapsed=performance.now()-started;let indicator=$('connectionTime');if(!indicator){indicator=document.createElement('small');indicator.id='connectionTime';indicator.title='Recent server round-trip time including processing';$('reconnecting').after(indicator);}indicator.textContent=networkQuality(elapsed);retryAt=0;$('reconnecting').hidden=true;adopt(g);if($('notice').dataset.network){note('');delete $('notice').dataset.network;}}}catch(e){if(epoch===generation){networkQuality(null);if($('connectionTime'))$('connectionTime').textContent='Reconnecting…';retryAt=Date.now()+650;note(e.message);$('notice').dataset.network='1';}}finally{loading=false;}}
async function action(name,body={}){if(changing)return;changing=true;generation++;try{if(name==='move'&&!body.castle&&$('premoves').checked){const type=displayed.get(body.from)?.type;sendingMove={...body,type:type==='p'&&/[18]$/.test(body.to)?body.promotion:type};paintQueue();}const response=await request('/'+id+'/'+name,body);sendingMove=null;adopt(response);note('');}catch(e){sendingMove=null;if(name==='move')cancelQueuedMove();note(e.message);}finally{changing=false;if(pendingMove&&game?.turn===game?.color)queueMicrotask(runPremove);refresh();}}
async function choose(sq){if(playMode==="bot"&&!botStarted)return;if(canQueue()&&(!changing||sendingMove)){await queuePremove(sq);return;}if(playMode==='home'||(!id&&['friend','queue'].includes(playMode))||playMode==='bot'&&local.turn()!==botColor||busy||changing||review!==null||online()&&(!game||game.phase!=='playing'||game.color!==game.turn)||!online()&&finishedLocal())return;
 const legal=selected?displayed.moves({square:selected,verbose:true}).filter(m=>m.to===sq):[];
 if(legal.length){busy=true;try{const move={from:selected,to:sq};if(legal[0].promotion){move.promotion=await promote();if(!move.promotion)return;}selected=null;if(id){await action('move',{...move,ply:game.moves.length});return;}else {if(!playLocalMove(move))return;scheduleBot();}draw();glide(move);}finally{busy=false;}return;}
 const p=displayed.get(sq);selected=selected!==sq&&p?.color===displayed.turn()?sq:null;draw();
}
function promote(side=playerSide()){if($("autoQueen").checked)return Promise.resolve("q");return new Promise(resolve=>{const dlg=$('promotion');$('choices').replaceChildren();for(const type of ['q','r','b','n']){const b=document.createElement('button');b.setAttribute('aria-label',labels[type]);b.append(pieceArt(type,side));b.onclick=()=>dlg.close(type);$('choices').append(b);}dlg.returnValue='';dlg.addEventListener('close',()=>resolve(dlg.returnValue),{once:true});dlg.showModal();});}
function clockValue(){
 return $('customClock').checked?[Number($('clockMinutes').value),Number($('clockExtra').value)]:clock;
}
function clockLabel([m,i]){return i?m+' + '+i:m+' min';}
function clockStorage(key){
 try{return JSON.parse(localStorage.getItem('r64-clock-'+key)||'[]').filter(v=>typeof v==='string'&&/^\d{1,3},\d{1,2}$/.test(v)&&v.split(',')[0]>=1&&v.split(',')[0]<=180&&v.split(',')[1]<=60).slice(0,3);}
 catch{return [];}
}
function saveClockList(key,list){
 try{localStorage.setItem('r64-clock-'+key,JSON.stringify([...new Set(list)].slice(0,3)));}catch{note('Clock preferences unavailable on this device.');}
}
function recentClocks(){
 const pins=clockStorage('pins'),recent=clockStorage('recent');
 const choices=[...new Set([...pins,...recent,'5,0','1,1','3,2'])].slice(0,3);
 $('recentLabel').textContent=pins.length?'Pinned & recent':recent.length?'Recent':'Popular';
 $('recentTimes').replaceChildren();
 for(const value of choices){
  const button=document.createElement('button');button.dataset.recent=value;
  button.textContent=(pins.includes(value)?'★ ':'')+clockLabel(value.split(',').map(Number));
  button.onclick=()=>selectClock(value);$('recentTimes').append(button);
 }
}
function selectClock(value,custom=false){
 const pair=value.split(',').map(Number);
 const preset=[...document.querySelectorAll('[data-clock]')].some(b=>b.dataset.clock===value);
 if((custom||!preset)&&pair.length===2&&Number.isInteger(pair[0])&&pair[0]>=1&&pair[0]<=180&&Number.isInteger(pair[1])&&pair[1]>=0&&pair[1]<=60){
  $('clockMinutes').value=pair[0];$('clockExtra').value=pair[1];$('customClock').checked=true;
 }else{clock=preset?pair:[5,0];$('customClock').checked=false;}
 clockSummary();
}
function clockSummary(){
 const custom=$('customClock').checked;
 const [min,inc]=clockValue(),value=[min,inc].join(',');
 for(const b of document.querySelectorAll('[data-clock],[data-recent]')){
  const active=b.dataset.recent?b.dataset.recent===value:!custom&&b.dataset.clock===value;
  b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
 }
 $('customFields').hidden=!custom;
 if($('timePicker').hidden)return;
 const valid=!custom||($('clockMinutes').checkValidity()&&$('clockExtra').checkValidity());
 const type=min<3?'Bullet':min<10?'Blitz':min<60?'Rapid':'Classical';
 $('clockSummary').textContent=valid?clockLabel([min,inc])+' ('+type+')':'Choose a valid time';
 $('clockToggle').title=min+' minutes each, '+inc+' seconds added per move';
 for(const side of ['topClock','bottomClock'])$(side).textContent=valid?min+':00':'—';
 const pinned=clockStorage('pins').includes(value);
 $('pinClock').setAttribute('aria-pressed',String(pinned));$('pinClock').disabled=!valid;
 $('pinClock').textContent=pinned?'★ Unpin':'☆ Pin';
}
for(const button of document.querySelectorAll('[data-clock]'))button.onclick=()=>selectClock(button.dataset.clock);
function openClockPicker(params){
 playMode='queue';$('home').hidden=true;$('match').hidden=true;$('timePicker').hidden=false;
 const arena=document.querySelector('#match .arena');
 $('timePicker').prepend(arena);$('board').inert=true;
 draw();$('topName').textContent='Opponent';$('bottomName').textContent='You';
 const gear=document.createElement('button');gear.id='pickerGear';gear.textContent='⚙';gear.setAttribute('aria-label','Board preferences');
 gear.onclick=()=>$('matchSettings').click();$('topClock').after(gear);
 profile().then(a=>{if(!id&&a.username)$('bottomName').textContent=a.username;}).catch(()=>{});
 const setup=$('setup'),grid=setup.querySelector('.clockGroups');
 $('ratedWrap').hidden=false;$('ratedWrap').lastChild.textContent='Rated';
 $('ratedWrap').append($('rated'));$('rated').setAttribute('role','switch');
 $('variantOptions').append($('variant').parentElement,$('hillRules'),$('ratedWrap'));
 $('timeChoices').append(grid,$('customClock').parentElement,$('customFields'));
 $('startActions').append($('create'));$('create').textContent='Start Game';
 $('clockToggle').onclick=()=>{
  const closed=$('timeChoices').hidden=!$('timeChoices').hidden;
  $('clockToggle').setAttribute('aria-expanded',String(!closed));$('clockToggle').lastElementChild.textContent=closed?'⌄':'⌃';
 };
 $('pinClock').onclick=()=>{
  const key=clockValue().join(','),pins=clockStorage('pins');
  saveClockList('pins',pins.includes(key)?pins.filter(k=>k!==key):[key,...pins]);recentClocks();clockSummary();
 };
 $('friendClock').onclick=()=>{
  const timing=clockValue();
  if($('customClock').checked&&(!$('clockMinutes').reportValidity()||!$('clockExtra').reportValidity()))return;
  location.href='/?play=friend&clock='+timing.join(',')+'&variant='+$('variant').value;
 };
 for(const name of ['newGame','games','players'])$(name+'Tab').onclick=()=>playTabView(name);
 $('variant').value=['hill','960'].includes(params.get('variant'))?params.get('variant'):'standard';
 $('rated').checked=params.get('rated')==='1';$('variant').onchange();
 $('playSetup').addEventListener('input',clockSummary);$('playSetup').addEventListener('change',clockSummary);
 recentClocks();selectClock(params.get('clock')||clockStorage('pins')[0]||clockStorage('recent')[0]||'5,0',params.has('custom'));
 if(params.has('result'))note(params.get('result')==='expired'?'Search expired. Try another clock.':'Search canceled. Your settings are ready.');
 document.title='Play online · Rival64';
}
async function playTabView(name){
 for(const tab of ['newGame','games','players'])$(tab+'Tab').setAttribute('aria-pressed',String(tab===name));
 $('playSetup').hidden=name!=='newGame';$('playBrowse').hidden=name==='newGame';
 const box=document.createElement('div');$('playBrowse').replaceChildren(box);
 if(name==='newGame')return;
 if(name==='games'){
  elem('h2','Live games',box);const games=elem('div',null,box);
  async function showGames(offset=0){
   const data=await call('watch',{offset});
   for(const g of data.games)link(games,g.w+' vs '+g.b+' · '+g.mode,'/?game='+g.id);
   if(data.next!=null){const more=btn(games,'More games',async()=>{await showGames(data.next);more.remove();});}
   else if(!games.querySelector('a'))elem('p','No public games in progress.',games);
  }
  try{await showGames();}catch{elem('p','Live games are unavailable right now.',games);}
  link(box,'My game history →','/?tab=profile');return;
 }
 elem('h2','Find a player',box);
 const form=elem('form',null,box),field=input(form,'Username'),submit=elem('button','Search',form),results=elem('div',null,box);
 field.required=true;field.maxLength=24;results.role='status';
 form.onsubmit=async e=>{
  e.preventDefault();submit.disabled=true;results.replaceChildren();
  try{const {list}=await call('directory',{term:field.value.trim()});
   if(!list.length)elem('p','No matching players.',results);
   for(const n of list)link(results,n,'/?tab=profile&player='+encodeURIComponent(n));
  }catch(err){elem('p',err.message,results);}finally{submit.disabled=false;}
 };
 link(box,'My friends →','/?tab=profile');
}
$('variant').onchange=()=>{
 const hill=$('variant').value!=='standard';
 $('hillRules').textContent=$('variant').value==='960'?'Random starting array. Use the castle buttons on your turn.':'Win by checkmate or by bringing your king safely to d4, e4, d5 or e5.';
 $('hillRules').hidden=!hill;$('rated').disabled=hill;
 if(hill)$('rated').checked=false;
};
$('create').onclick=async()=>{if($('create').disabled)return;
 $('create').disabled=true;note('');try{const timing=$('customClock').checked?[Number($('clockMinutes').value),Number($('clockExtra').value)]:clock;if($('customClock').checked&&(!$('clockMinutes').reportValidity()||!$('clockExtra').reportValidity()))return;const picking=!$('timePicker').hidden;
 if(picking){$('clockPanel').inert=true;note('Starting search…');}
 const g=await request('',{variant:$('variant').value,minutes:timing[0],increment:timing[1],preference:$("queueSide").value,queue:playMode==='queue',rated:playMode==='queue'&&document.getElementById('rated').checked});id=g.id;rotated=false;
 if(picking){
  saveClockList('recent',[timing.join(','),...clockStorage('recent')]);
  $('pickerGear').remove();$('board').inert=false;
  document.querySelector('#match .layout').prepend(document.querySelector('#timePicker .arena'));
  $('timePicker').hidden=true;$('match').hidden=false;$('localActions').hidden=true;
  document.title='Play online · Rival64';window.scrollTo(0,0);
 }
 history[picking?'replaceState':'pushState']({custom:$('customClock').checked},'','?game='+id);adopt(g);draw();
 }catch(e){note(e.message);}finally{$('clockPanel').inert=false;$('create').disabled=false;}};
$('join').onclick=()=>action('join');$('rematch').onclick=()=>action('rematch');$('resign').onclick=()=>$('confirm').showModal();$('cancel').onclick=()=>$('confirm').close();$('yes').onclick=()=>{$('confirm').close();action('resign');};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);note('Invite link copied.');}catch{$('manual').hidden=false;$('manual').value=location.href;$('manual').select();note('Copy this link to invite your opponent.');}};
function stopPlayback(){clearInterval(playback);playback=null;}
function seek(n){
 const length=game?.moves.length??local.history().length;
 review=n>=length?null:Math.max(0,n);selected=null;
 if(review===null)stopPlayback();
 draw();
}
function step(d){stopPlayback();seek((review??game?.moves.length??local.history().length)+d);}
$('prev').onclick=()=>{
 const q=queuedMoves();if(!q.length)return step(-1);
 if(q.length===1)return cancelQueuedMove();
 delete q[q.length-2].next;selected=null;draw();
};
$('next').onclick=()=>step(1);
$('first').onclick=()=>{stopPlayback();seek(0);};
$('last').onclick=()=>seek(Infinity);
$('replayLive').onclick=()=>{
 if(playback)stopPlayback();
 else if(review!==null)playback=setInterval(()=>seek(review+1),520);
 draw();
};
function endLocal(drawOffer){tickBot();if(finishedLocal())return;
 const side=playMode==='bot'?botColor:local.turn();
 if(!confirm(drawOffer?(playMode==='bot'?'The practice bot accepts draws. End as a draw?':'Do both players agree to a draw?'):'Resign as '+(side==='w'?'White':'Black')+'?'))return;
 tickBot();if(finishedLocal())return;
 stopBot();stopPlayback();review=null;pendingMove=null;selected=null;
 if(botClock?.running){botClock[botClock.running]=remainingBot(botClock.running);botClock.running=null;}
 flagResult=drawOffer?'Draw by agreement':(side==='w'?'Black':'White')+' wins by resignation';
 saveLocal();draw();
}
$('localDraw').onclick=()=>endLocal(true);
$('localResign').onclick=()=>endLocal(false);


// Only finished games belong in history. Never restore a live local board.
try{localStorage.removeItem('rival64-local');}catch{}
function saveLocal(){
 if(['pass','bot'].includes(playMode)&&finishedLocal())try{rememberFinishedLocal();}catch{}
}
function activeBot(){return !id&&playMode==='bot'&&botStarted&&!finishedLocal();}
function forfeitBot(){
 if(!activeBot())return;
 stopBot();stopPlayback();pendingMove=null;selected=null;
 if(botClock)botClock.running=null;
 flagResult=(botColor==='w'?'Black':'White')+' wins by forfeit';
 saveLocal();
}
function leaveBoard(){
 if(activeBot()&&!confirm('Leave this match? You will forfeit and cannot resume it.'))return false;
 forfeitBot();return true;
}
addEventListener('beforeunload',event=>{if(activeBot()){event.preventDefault();event.returnValue=true;}});
addEventListener('pagehide',()=>{forfeitBot();stopBot();});
addEventListener('pageshow',event=>{if(event.persisted&&!id&&['bot','pass'].includes(playMode))location.replace('/');});
function homeScreen(){stopPlayback();
  stopBot();
  playMode='home';$('home').hidden=false;$('match').hidden=true;
  for(const button of document.querySelectorAll('.network'))button.hidden=offline;
}
function enter(mode,saved){stopPlayback();
 pendingMove=null;
  stopBot();announcedResult="";playMode=mode;document.getElementById('ratedWrap').hidden=mode!=='queue';review=null;selected=null;rotated=Boolean(saved?.rotated);localKey=saved?.localKey||crypto.randomUUID();local=new Chess(saved?.fen||undefined);
  for(const m of saved?.moves||[])if(!local.move(m))break;
  botColor=saved?.botColor||saved?.fen?.split(' ')[1]||'w';if(saved?.sideChoice)$('botSide').value=saved.sideChoice;
  botStarted=mode==='bot'&&Boolean(saved?.botStarted??saved?.moves?.length);
  botClock=botStarted?saved?.botClock||null:null;flagResult=saved?.flagResult||'';
  if(saved?.clockChoice)$('botClock').value=saved.clockChoice;
  $('botSetup').hidden=mode!=='bot';$('restart').hidden=false;$('mode').classList.remove('liveBot');
  for(const el of ['topClock','bottomClock']){$(el).textContent='—';$(el).classList.remove('ticking');}
  if(saved)$('difficulty').value=saved.level||'1';
  const network=mode==='friend'||mode==='queue';if(network){$('variant').value='standard';$('variant').onchange();networkSamples.length=0;}
  $('home').hidden=true;$('match').hidden=false;$('setup').hidden=!network||!!id;
  $('room').hidden=!id;$('localActions').hidden=network;$('levelLabel').hidden=mode!=='bot';
  $('title').textContent={pass:'Pass and play',bot:'Play a bot',friend:'Friend match',queue:'Play online'}[mode];
  $('panelTitle').textContent={pass:'Pass and play',bot:'Bot match',friend:'Challenge a friend',queue:'Find an opponent'}[mode];
  $('status').textContent={pass:'Take turns on this board. White moves first.',bot:'You play White. Select a piece to see its legal moves.',friend:'Pick a clock and send a game link.',queue:'Choose a clock to find another player searching for the same game.'}[mode];
  $('create').textContent=mode==='queue'?'Find a player':'Create game link';
  note('');draw();scheduleBot();
}
for(const button of document.querySelectorAll('[data-start]'))button.onclick=()=>{
 if(leaveBoard())enter(button.dataset.start);
};
$('flip').onclick=()=>{rotated=!rotated;saveLocal();draw();};
$('difficulty').onchange=()=>draw();
$('restart').onclick=()=>{if((!local.history().length&&!botStarted)||finishedLocal()||confirm(activeBot()?'Forfeit this match and start over?':'Start a new game?')){forfeitBot();enter(playMode);saveLocal();}};

$('leaveQueue').onclick=()=>action('cancel');
function goHome(){if(id||!$('timePicker').hidden){location.assign(location.pathname);return;}if(leaveBoard())homeScreen();}
$('homeButton').onclick=goHome;document.querySelector('.brand').onclick=e=>{e.preventDefault();goHome();};
window.addEventListener('popstate',()=>location.reload());
if(id){enter('friend');refresh();}else homeScreen();
let lastPoll=0;
setInterval(()=>{const now=performance.now(),delay=liveEvents?.readyState===1?(pendingMove?270:1200):pendingMove?90:game?.phase==='playing'&&game?.color&&game.color!==game.turn?180:850;if(now-lastPoll>=delay&&!document.hidden&&game?.next==null&&!(game?.phase==='finished'&&!game?.color)){lastPoll=now;refresh();}},90);
setInterval(()=>{clocks();const el=$('reconnecting');el.hidden=!id||!retryAt;if(!el.hidden)el.textContent='Connection interrupted · Retrying in '+Math.max(0,Math.ceil((retryAt-Date.now())/1000))+'s';},120);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){retryAt=0;refresh();}});
addEventListener('pageshow',()=>{retryAt=0;refresh();});
addEventListener('online',()=>{retryAt=0;refresh();});




$('focusBoard').onclick=()=>{const on=$('match').classList.toggle('focused');$('focusBoard').textContent=on?'Exit focus':'Focus board';$('focusBoard').setAttribute('aria-pressed',String(on));};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('match').classList.contains('focused'))$('focusBoard').click();
 if(!e.target.matches('#board [data-square]'))return;
 const squares=[...$('board').children],i=squares.indexOf(e.target),next={ArrowUp:i-8,ArrowDown:i+8,ArrowLeft:i%8?i-1:i,ArrowRight:i%8===7?i:i+1}[e.key];
 if(next!==undefined){e.preventDefault();squares[next]?.focus();}
});


let liveEvents=null,liveRoom='',wakePending=false;
function syncEvents(){
 const room=!document.hidden&&game?.phase==='playing'&&game.color?id:'';
 if(room===liveRoom)return;
 liveEvents?.close();liveEvents=null;liveRoom=room;
 if(!room||!window.EventSource)return;
 liveEvents=new EventSource('/api/rooms/'+encodeURIComponent(room)+'?events=1');
 liveEvents.onmessage=()=>{wakePending=true;wakeRoom();};
}
function wakeRoom(){
 if(!wakePending||!liveRoom)return;
 if(loading||changing){setTimeout(wakeRoom,30);return;}
 wakePending=false;refresh();
}
document.addEventListener('visibilitychange',syncEvents);
addEventListener('pagehide',()=>{liveEvents?.close();liveRoom='';});
setInterval(syncEvents,800);

