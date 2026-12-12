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
async function profile(){account=await call('profile');document.querySelector('.profileLink').textContent=account.username||'Account';return account;}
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
  const localPanel=panel('Game history');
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
 elem('small','New account? Your username is permanent. Use 3–24 letters, numbers or underscores.',p);const back=query.get('back');const done=()=>{location.href=back?.startsWith('?')&&back.length<300?'/'+back:'/?tab=profile';};
 googleButton(p,a,done);
 const row=actions(p);btn(row,'Sign in',async()=>{await call('login',{name:name.value,code:code.value});done();});
 btn(row,'Create account',async()=>{if(!/^[a-z0-9_]{3,24}$/i.test(name.value.trim()))bad('Try a username like Marvis_Dev. Spaces and periods are not allowed.');if(!confirm('Keep '+name.value.trim()+' as your permanent username?'))return;const r=await call('register',{name:name.value});p.replaceChildren();elem('h2','Save your sign-in key',p);elem('p','Keep this private. Use your username and this key to sign in on another device.',p);elem('strong',r.code,p,'privateCode');btn(p,'I saved my key',done);});return;}
 const logout=parent=>btn(parent,'Sign out',async()=>{await call('logout');location.href='/'});
 if(a.needsName){
  $('hubTitle').textContent='Choose your username';
  const p=panel('Your name on Rival64'),field=input(p,'Permanent username');
  field.maxLength=24;field.placeholder='Marvis_Dev';
  const hint=elem('p','Use 3–24 letters, numbers or underscores. You cannot change this later.',p);hint.role='status';
  const save=btn(p,'Confirm username',async()=>{
   const username=field.value.trim();
   if(!confirm('Keep '+username+' permanently?'))return;
   try{await call('username',{username});location.reload();}catch(e){hint.textContent=e.message;}
  });
  field.oninput=()=>{save.disabled=!/^[a-z0-9_]{3,24}$/i.test(field.value.trim());hint.textContent=save.disabled?'Use 3–24 letters, numbers or underscores. No spaces or periods.':'Your permanent username will be '+field.value.trim()+'.';};
  save.disabled=true;logout(p);return;
 }
 $('hubTitle').textContent='';$('hubTitle').hidden=true;
 const target=query.get('player'),person=target?await call('player',{username:target}):a,own=!target||person.state==='self',card=person.card||{};
 const avatars={Knight:'n',Pawn:'p',Queen:'q',King:'k',Bishop:'b',Rook:'r'};
 const header=panel('');header.classList.add('playerHero');
 const avatar=elem('div',null,header,'portrait');avatar.append(pieceArt(avatars[card.avatar]||'n','w'));
 const summary=elem('div',null,header,'identity'),flag=card.flag?String.fromCodePoint(...[...card.flag].map(c=>127397+c.charCodeAt(0))):'';
 elem('h1',[person.username,flag,card.flair].filter(Boolean).join(' '),summary);
 if(card.status)elem('strong',card.status,summary);
 if(card.bio)elem('p',card.bio,summary);
 if(person.online)elem('small','🟢 Active recently',summary);
 if(person.joined)elem('small','Joined '+new Date(person.joined).toLocaleDateString(),summary);
 const controls=actions(header),tabs=elem('nav',null,header,'profileTabs');
 const ratings=elem('div',null,hub,'ratingCards');
 for(const [key,icon] of [['bullet','🚀'],['blitz','⚡'],['rapid','⏱']]){
  const box=elem('section',null,ratings);elem('span',icon,box);elem('small',key.toUpperCase(),box);elem('strong',person.ratings[key],box);
 }
 const playerUrl=n=>'/?tab=profile&player='+encodeURIComponent(n);
 if(!own){
  const social=(label,op)=>btn(controls,label,async()=>{await call('friend',{username:person.username,op});location.reload();});
  if(person.state==='unavailable'){elem('p','Contact unavailable',controls);return;}
  if(person.state==='blocked'){social('Unblock','remove');return;}
  social('Block requests','block');
  if(person.state==='none')social('Add friend','request');
  else{if(person.state==='received')social('Accept request','accept');social(({friends:'Remove friend',sent:'Cancel request',received:'Decline'})[person.state],'remove');}
  if(person.state==='friends'){
   const clock=select(controls,'Minutes per side',['1','3','5','10','15','30']);clock.value='5';
   btn(controls,'Challenge as White',async()=>{const r=await call('challenge',{username:person.username,minutes:clock.value});location.href='/?game='+r.room;});
  }
  link(tabs,'My profile','/?tab=profile');return;
 }
 const edit=panel('Edit profile');edit.hidden=true;
 btn(controls,'Edit profile',()=>{edit.hidden=!edit.hidden;if(!edit.hidden)edit.scrollIntoView({block:'nearest'});});
 elem('p','Other signed-in players can see your avatar, ratings, status, bio, flag and flair.',edit);
 const av=select(edit,'Avatar',Object.keys(avatars)),status=input(edit,'Status'),bio=input(edit,'Short bio','textarea'),country=input(edit,'Flag · optional two-letter country code'),flair=select(edit,'Flair',['None','🔥','⭐','🏆','⚡','💎']);
 av.value=card.avatar||'Knight';status.value=card.status||'';bio.value=card.bio||'';country.value=card.flag||'';flair.value=card.flair||'None';status.maxLength=50;bio.maxLength=100;country.maxLength=2;country.placeholder='AT';
 av.onchange=()=>avatar.replaceChildren(pieceArt(avatars[av.value],'w'));
 btn(edit,'Save profile',async()=>{if(country.value&&!/^[a-z]{2}$/i.test(country.value))bad('Use two letters or leave the flag blank.');await call('edit-profile',{avatar:av.value,status:status.value,bio:bio.value,flag:country.value.toUpperCase(),flair:flair.value});location.reload();}).className='primary';
 btn(edit,'Cancel',()=>location.reload());
 const layout=elem('div',null,hub,'profileLayout'),left=elem('div',null,layout),right=elem('aside',null,layout,'profileAside');
 const stats=panel('Results',left),friends=panel('Friends',right),clubs=panel('Clubs',right),settings=panel('Account settings',left);
 const levels=['Placement','Bronze','Silver','Gold','Diamond'],league=a.league||{tier:0,progress:0,history:[]};
 elem('h3',levels[league.tier]+' · Career league',summary);
 elem('p',league.tier===4?'Top division reached':league.progress===8?'Promotion match · Win your next rated game to reach '+levels[league.tier+1]+'. A loss or draw keeps your chance open.':league.progress+' / 8 points to a promotion match · Rated wins earn 2, draws earn 1.',summary);
 for(const step of league.history.slice().reverse())link(summary,levels[step.tier]+' · '+new Date(step.at).toLocaleDateString(),'/?game='+step.game);
 call('invites').then(({list})=>{for(const invite of list)link(friends,'Challenge from '+invite.from+' · '+invite.minutes+' min','/?game='+invite.id);}).catch(e=>noticeHub(e.message));
 const search=input(friends,'Find a player'),results=elem('div',null,friends);
 btn(friends,'Search players',async()=>{const {list}=await call('directory',{term:search.value});results.replaceChildren();if(!list.length)elem('p','No matches. Try their full username.',results);for(const n of list)link(results,n,playerUrl(n));});
 call('friends').then(({list})=>{
 for(const f of list.filter(x=>x.last).sort((a,b)=>b.last-a.last).slice(0,5))elem('p',f.username+' · '+f.result.toLowerCase()+' a rated game · '+new Date(f.last).toLocaleDateString(),friends);
 for(const f of list)link(friends,f.username+({sent:' · Pending',received:' · Accept request',friends:'',blocked:' · Blocked',unavailable:' · Unavailable'})[f.state],playerUrl(f.username));}).catch(e=>noticeHub(e.message));
 for(const club of a.clubs)call('club-get',{club}).then(c=>link(clubs,c.title,'/?tab=clubs&club='+club)).catch(()=>{});
 link(clubs,'Browse my clubs','/?tab=clubs');
 const language=select(settings,'Interface language (partial translations)',['English','Deutsch','Français','Español']);language.value=localStorage.getItem('navLanguage')||'English';language.onchange=()=>{localStorage.setItem('navLanguage',language.value);location.reload();};
 btn(settings,'Board & pieces',()=>$('preferences').click());logout(settings);
 const cases=elem('section',null,settings);
 async function showCases(body){
  const data=await call(body?'case-update':'cases',body||{});cases.replaceChildren();
  elem('h3',data.staff?'Moderation queue':'My reports and appeals',cases);
  if(data.staff)btn(cases,'Import historical reports',async()=>{
   let cursor=null,total=0;
   do{
    const page=await call('case-import',{cursor});total+=page.added;cursor=page.next;
   }while(cursor);
   await showCases();noticeHub(total+' historical reports imported.');
  });
  if(!data.items.length)elem('p','No cases yet.',cases);
  for(const x of data.items){
   const box=elem('article',null,cases,'hubpanel');
   link(box,x.reason+' · '+x.status,'/?game='+x.room);
   if(x.subject)elem('p','Reported player · '+x.subject,box);
   if(x.until)elem('p',x.until>Date.now()?'Rated play paused until '+new Date(x.until).toLocaleString()+'. Casual games remain available.':'Rated restriction ended.',box);
   if(x.message)elem('p',x.message,box);
   if(x.history)for(const step of x.history)elem('small',step.status+' · '+step.message,box);
   if(x.review||x.appeal){
    const reason=input(box,'Reason shared with both players','textarea');
    for(const status of x.review?['Upheld','Dismissed']:['Appealed'])btn(box,({Upheld:'Uphold report',Dismissed:'Dismiss report',Appealed:'Submit appeal'})[status],()=>showCases({id:x.id,status,message:reason.value}));
   }
  }
 }
 btn(settings,'Reports and appeals',()=>showCases());
 const controlsByKey={};
 for(const [key,title] of Object.entries({listed:'List my username in search and rated standings',broadcast:'Allow listed rated games in Watch live when both players agree',casual:'Also allow casual matchmaking broadcasts when both players agree',activity:'Share my latest rated result with friends',presence:'Show when I was recently active',alerts:'Show a reminder for pending requests and challenges on my profile'})){
  const l=elem('label',null,settings),box=elem('input',null,l);box.type='checkbox';box.checked=!!a.visibility?.[key];l.append(' '+title);controlsByKey[key]=box;
 }
 btn(settings,'Save social settings',async()=>{await call('visibility',Object.fromEntries(Object.entries(controlsByKey).map(([k,v])=>[k,v.checked])));location.reload();});
 if(a.visibility?.alerts)Promise.all([call('friends'),call('invites')]).then(([f,i])=>{const count=f.list.filter(x=>x.state==='received').length+i.list.length;if(count)btn(summary,count+' pending · View friends',()=>switchTab('Friends'));}).catch(()=>{});
 let linked=false;
 const sections={};
 function switchTab(tab){
  for(const [label,button] of Object.entries(sections))button.setAttribute('aria-pressed',String(label===tab));
  ratings.hidden=!['Overview','Stats'].includes(tab);stats.hidden=tab!=='Stats';history.hidden=!['Overview','Games'].includes(tab);settings.hidden=tab!=='Settings';
  friends.hidden=!['Overview','Friends'].includes(tab);clubs.hidden=!['Overview','Clubs'].includes(tab);
  left.hidden=stats.hidden&&history.hidden&&settings.hidden;right.hidden=friends.hidden&&clubs.hidden;layout.classList.toggle('single',left.hidden||right.hidden);
  for(const child of [...hub.children].slice([...hub.children].indexOf(layout)+1))child.hidden=!['Games','Overview'].includes(tab);
  if(tab==='Settings'&&!linked){linked=true;googleButton(settings,a,()=>location.reload());}
 }
 for(const label of ['Overview','Games','Stats','Friends','Clubs','Settings'])sections[label]=btn(tabs,label,()=>switchTab(label));
 const history=panel('Game history',left),items=elem('div',null,history,'archiveRows');
 switchTab('Overview');
 const key='favorites:'+a.name,stars=new Set(JSON.parse(localStorage.getItem(key)||'[]'));
 const migrated=key+':synced';
 const collection=await call('collection',{importIds:localStorage.getItem(migrated)?[]:[...stars]});
 stars.clear();collection.stars.forEach(id=>stars.add(id));localStorage.setItem(migrated,'1');
 const filter=input(history,'Search players or results');items.before(filter.parentElement);
 const fav=btn(history,'Favorites only',()=>{only=!only;fav.textContent=only?'Show all games':'Favorites only';render();});
 items.before(fav);
 let only=false,limit=5;
 const games=deviceGames.filter(g=>g.result!=='Game aborted').map(g=>{
  const c=new Chess();if(g.pgn)c.load_pgn(g.pgn,{sloppy:true});
  const player=side=>g.side===side?'You':g.side?g.bot:side==='w'?'White':'Black';
  return {...g,local:true,w:player('w'),b:player('b'),count:g.count??Math.ceil(c.history().length/2)};
 });
 const more=btn(history,'View all games',async()=>{limit=limit===5?Infinity:5;render();});
 function render(){
  items.replaceChildren();
  const matches=games.filter(g=>(!only||stars.has(g.id))&&(g.w+' '+g.b+' '+g.result+' '+(g.title||'')).toLowerCase().includes(filter.value.trim().toLowerCase()));
  more.hidden=matches.length<=5;more.textContent=limit===5?'View all games':'Show fewer';
  if(!matches.length)elem('p',games.length?'No matching games.':'No completed games yet.',items);
  for(const g of matches.slice(0,limit)){
   const row=elem('article',null,items,'archiveGame'),winner=g.result.startsWith('White')?'w':g.result.startsWith('Black')?'b':null;
   const outcome=!winner?'Draw':!g.side?(winner==='w'?'White won':'Black won'):winner===g.side?'Win':'Loss';
   const clock=elem('strong',g.local?(g.clock||g.title):g.minutes+(g.inc?' + '+g.inc:' min'),row,'archiveClock');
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
   elem('small',(g.local?g.title+' · ':'')+g.result,details);elem('small',g.count+(g.count===1?' move · ':' moves · ')+new Date(g.at).toLocaleDateString(),details);
   if(g.count)link(row,'Review','/?tab=review&'+(g.local?'localId':'gameId')+'='+encodeURIComponent(g.id)).className='reviewLink';else elem('small','No moves',row);
   const heart=btn(row,stars.has(g.id)?'♥':'♡',async()=>{await call('collection',{id:g.id,favorite:!stars.has(g.id)});stars.has(g.id)?stars.delete(g.id):stars.add(g.id);localStorage.setItem(key,JSON.stringify([...stars]));render();});
   heart.setAttribute('aria-label','Favorite game');heart.setAttribute('aria-pressed',String(stars.has(g.id)));
  }
 }
 filter.oninput=render;let offset=0;more.hidden=true;
 do{const page=await call('history',{offset});games.push(...page.rows);offset=page.next;}while(offset!==null);
 games.sort((a,b)=>b.at-a.at);render();
 for(const [i,pool] of ['bullet','blitz','rapid'].entries()){
  const series=games.filter(g=>g.ratings&&(g.minutes<3?'bullet':g.minutes<10?'blitz':'rapid')===pool).reverse().map(g=>g.ratings[g.side]);
  if(!series.length)continue;
  series.push(a.ratings[pool]);
  const lo=Math.min(...series),range=Math.max(...series)-lo||1,svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 200 42');svg.setAttribute('role','img');svg.setAttribute('aria-label',pool+' rating from '+series[0]+' to '+series.at(-1));
  const line=document.createElementNS(svg.namespaceURI,'polyline');line.setAttribute('points',series.map((v,j)=>[j*200/(series.length-1),38-(v-lo)*33/range].join(',')).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','#83dacd');line.setAttribute('stroke-width','2');svg.append(line);ratings.children[i].append(svg);
 }
 const scored=games.filter(g=>g.side),wins=scored.filter(g=>g.result.startsWith(g.side==='w'?'White':'Black')).length,draws=scored.filter(g=>g.result.startsWith('Draw')).length;
 history.querySelector('h2').textContent='Game history ('+games.length+')';
 elem('p',wins+' wins · '+draws+' draws · '+(scored.length-wins-draws)+' losses',stats);
 const rivals=new Map();
 for(const g of scored.filter(g=>!g.local)){
  const opponent=g.side==='w'?g.b:g.w,record=rivals.get(opponent)||[0,0,0];
  record[g.result.startsWith('Draw')?1:g.result.startsWith(g.side==='w'?'White':'Black')?0:2]++;
  rivals.set(opponent,record);
 }
 if(rivals.size){
  elem('h3','Head to head',stats);
  for(const [name,[w,d,l]] of rivals)elem('div',name+' · '+w+' wins · '+d+' draws · '+l+' losses',stats,'scoreline');
 }
 elem('small',games.length+' games · '+a.clubs.length+' clubs',summary);
 for(const id of a.imported)link(history,'Saved review · '+id.slice(0,6),'/?tab=review&archive='+id);switchTab(Object.keys(sections).find(k=>sections[k].getAttribute('aria-pressed')==='true')||'Overview');
}
function mini(parent,chess,onMove,flipped=false){
 const board=elem('div',null,parent,'miniBoard');let selected=null;
 board.onkeydown=e=>{
  const i=[...board.children].indexOf(e.target),n={ArrowLeft:i%8?i-1:i,ArrowRight:i%8===7?i:i+1,ArrowUp:i-8,ArrowDown:i+8}[e.key];
  if(n!==undefined){e.preventDefault();if(board.children[n]){e.target.tabIndex=-1;board.children[n].tabIndex=0;board.children[n].focus();}}
 };
 const render=()=>{const focus=[...board.children].indexOf(document.activeElement);board.replaceChildren();const targets=selected?chess.moves({square:selected,verbose:true}):[];
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){
  const sq=files[flipped?7-f:f]+(flipped?r+1:8-r),p=chess.get(sq);
  const b=elem('button',null,board,'sq '+((r+f)%2?'deep ':'')+(sq===selected?'selected ':'')+(targets.some(m=>m.to===sq)?'target ':'')+(p?'occupied':''));
  if(onMove)b.tabIndex=focus>=0?(focus===r*8+f?0:-1):(r===0&&f===0?0:-1);
  else b.tabIndex=-1;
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
function review960(g){
 show('Chess960 replay · #'+g.seed);
 const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel(g.result,wrap);
 const status=elem('p',null,right);status.role='status';
 const controls=actions(right),list=actions(right);let ply=g.moves.length;
 const go=n=>{
  ply=Math.min(g.moves.length,Math.max(0,n));
  const {board}=replay960(g.seed,g.moves.slice(0,ply));
  left.replaceChildren();mini(left,board,null,g.color==='b');
  status.textContent=ply+' / '+g.moves.length+' · '+(g.moves[ply-1]||'Starting position');
  [...list.children].forEach((b,i)=>b.setAttribute('aria-current',i===ply-1?'step':'false'));
 };
 btn(controls,'Start',()=>go(0));btn(controls,'Previous',()=>go(ply-1));btn(controls,'Next',()=>go(ply+1));btn(controls,'End',()=>go(g.moves.length));
 g.moves.forEach((m,i)=>btn(list,(i%2?'':(1+i/2)+'. ')+m,()=>go(i+1)));
 go(ply);
}
async function reviewScreen(){
 if(query.has('class'))return classroom(query.get('class'));
 if(query.has('opening'))return openingLab();
 show('Game review');if(query.has('localId')){const g=readLocalArchive().find(g=>g.id===query.get('localId'));if(!g)bad('Game unavailable on this device.');return reviewGame(g.pgn);}if(query.get('shared')){sessionReview=query.get('shared');const r=await call('review-get',{id:sessionReview});await reviewGame(r.pgn,r.ply,r.fen);return;}
 if(query.get('archive')){const r=await call('archived',{id:query.get('archive')});return reviewGame(r.pgn);}
 if(query.get('gameId')){const r=await fetch('/api/rooms/'+encodeURIComponent(query.get('gameId')));const g=await r.json();if(g.phase!=='finished')bad('Review opens after the game finishes.');if(g.variant==='960')return review960(g);return reviewGame(gamePgn(g));}
 const duel=query.get('duel')==='1';const p=panel(duel?'Set up a position duel':'Import a finished game');if(duel){elem('p','Choose a move from a finished game, then challenge a friend to play that position. The rematch swaps colors.',p);btn(p,'Use a sample game',()=>reviewGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. c3 d6 9. h3 Nb8 10. d4 Nbd7',18));}const source=input(p,'Chess.com share link or PGN','textarea');
 const fallback=elem('div',null,p);fallback.hidden=true;const player=input(fallback,'One player’s Chess.com username'),month=input(fallback,'Month played');month.type='month';
 btn(p,'Open review',async()=>{let value=source.value.trim();if(/^https?:/.test(value)){const d=await call('import',{url:value,player:player.value,month:month.value});if(d.details){fallback.hidden=false;noticeHub('Add a player and month to locate this game in the public archive.');return;}value=d.pgn;}await reviewGame(value);});
 const last=readLocalArchive().find(g=>g.pgn&&g.count!==0);if(last)link(p,'Review last local game','/?tab=review&localId='+encodeURIComponent(last.id));link(p,' My saved games','/?tab=profile');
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
 const tools=actions(right);btn(tools,'Start classroom here',()=>startClass(c));btn(tools,'Review together',async()=>{const r=sessionReview?{id:sessionReview}:await call('review-new',{pgn});if(!sessionReview){sessionReview=r.id;await send();}const url=location.origin+'/?tab=review&shared='+r.id;history.replaceState(null,'',url);startSync();await share(url,right);});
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
   if(grade==='Best'&&await verifyOffer(current,board,move,score))grade='Brilliant';
   if(token!==attempt||!verdict.isConnected)return;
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
async function puzzleScreen(survival=false,race=false){
 show(race?'3-minute puzzle race':survival?'Survival Run':'Puzzles');puzzleList??=await (await fetch('/puzzles.json')).json();const owner=await profile(),retryKey='r64-retries:'+(owner.name||'guest');
 const retries=()=>JSON.parse(localStorage.getItem(retryKey)||'{}');
 let run=0,lives=3,end=0,timer,finished=false;const epoch=++puzzleEpoch;
 let progress=null,serial=Promise.resolve();
 function paintProgress(){
  const box=hub.querySelector('.trainingProgress');if(!box||!progress)return;
  box.replaceChildren();elem('strong','Your puzzle rating · '+progress.rating,box);
  elem('p','Hints and wrong moves count as misses. Skips, races and retries are unrated.',box);
  const recent=progress.recent||[];
  if(recent.length){
   const days=new Set(recent.filter(x=>x.solved).map(x=>Math.floor(x.time/86400000)));
   let day=Math.floor(Date.now()/86400000),streak=0;if(!days.has(day))day--;
   while(days.has(day--))streak++;
   elem('strong',streak+' day solving streak · UTC',box);
   const total=recent.filter(x=>x.solved).length;
   if(total)elem('p','Achievements · '+[1,10,25,50,100].filter(n=>total>=n).map(n=>n+' solved').join(' · '),box);
   const week=recent.filter(x=>Date.now()-x.time<604800000);
   elem('h3','Last 7 days',box);
   elem('small','Based on your latest 100 rated attempts',box);
   if(week.length){
    const previous=recent.filter(x=>Date.now()-x.time>=604800000&&Date.now()-x.time<1209600000);
    if(previous.length)elem('p','Previous week · '+previous.filter(x=>x.solved).length+'/'+previous.length+' first try',box);
    const wins=week.filter(x=>x.solved),times=wins.map(x=>x.seconds).sort((a,b)=>a-b);
    elem('p',wins.length+'/'+week.length+' first try · '+Math.round(100*wins.length/week.length)+'%',box);
    if(times.length)elem('p','Median solve time · '+((times[Math.floor(times.length/2)]+times[Math.floor((times.length-1)/2)])/2)+'s',box);
    for(const band of [...new Set(week.map(x=>Math.floor(x.rating/200)*200))].sort((a,b)=>a-b)){
     const rows=week.filter(x=>x.rating>=band&&x.rating<band+200);
     elem('div',band+'–'+(band+199)+' · '+rows.filter(x=>x.solved).length+'/'+rows.length+' correct',box);
    }
   }else elem('p','No rated attempts this week.',box);
  }
  elem('h3','All-time themes',box);
  const weak=Object.entries(progress.themes).filter(([,t])=>t.attempts>=3).sort((a,b)=>a[1].solved/a[1].attempts-b[1].solved/b[1].attempts)[0];
  if(weak){
   const [theme,t]=weak;
   elem('h3','Your next training goal',box);
   elem('p',theme+' has your lowest first-try accuracy ('+t.solved+'/'+t.attempts+'). '+({Mate:'Before checking, count every escape square.',Capture:'Calculate the recapture before taking material.',Check:'Compare every legal check and the strongest reply.',Promotion:'Count pawn moves and check whether the promotion square is defended.'}[theme]||'Look for loose pieces and double attacks.'),box);
  }
  for(const [theme,t] of Object.entries(progress.themes))elem('div',theme+' · '+t.solved+' / '+t.attempts+' solved first try',box);
 }
 function syncTraining(changes={},result){
  if(!owner.name)return;
  serial=serial.then(async()=>{
   progress=await call('training',{retries:changes,result});
   const local=retries();
   for(const [id,v] of Object.entries(progress.retries))if(!local[id]||(v.updated||0)>(local[id].updated||0))local[id]=v;
   localStorage.setItem(retryKey,JSON.stringify(local));paintProgress();
  }).catch(()=>noticeHub('Training sync unavailable. Your retry list is stored on this device.'));
  return serial;
 }
 if(owner.name){
  const entries=Object.entries(retries());
  await syncTraining();
  for(let start=0;start<entries.length;start+=40)syncTraining(Object.fromEntries(entries.slice(start,start+40)));
 }
 const bestKey=retryKey+'-race-best';if(owner.name&&race){const data=await call('collection',{best:Number(localStorage.getItem(bestKey)||0)});localStorage.setItem(bestKey,String(data.best));}
 function finishRace(){
  if(finished||epoch!==puzzleEpoch)return;
  finished=true;clearInterval(timer);hub.replaceChildren();
  const best=Math.max(run,Number(localStorage.getItem(bestKey)||0));localStorage.setItem(bestKey,String(best));if(owner.name)call('collection',{best}).catch(e=>noticeHub(e.message));
  const box=panel('Time’s up');elem('p','Solved '+run+' · Personal best '+best,box);
  btn(box,'Race again',()=>puzzleScreen(false,true));btn(box,'Back to puzzles',()=>puzzleScreen());
 }
 async function puzzle(repeat=null){
  const fresh=Array.isArray(repeat)?repeat:await freshPuzzle();if(epoch!==puzzleEpoch||finished)return;
  hub.replaceChildren();const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel(race?'Puzzle race':survival?'Survival Run':'Tactics',wrap);
  const [id,fen,moves,rating]=fresh,sequence=moves.split(' '),c=new Chess(fen);if(sequence[0]!=='-')uci(c,sequence[0]);let i=1,over=false;
  const practicing=Array.isArray(repeat);let missed=false;
  right.classList.add('tacticsCard');right.replaceChildren();
  const heading=elem('header',null,right,'tacticsHead');
  elem('span','♞',heading,'tacticsMark');
  const titles=elem('div',null,heading);elem('small',race?'TIMED CHALLENGE':survival?'THREE LIVES':practicing?'RETRY':'PUZZLES',titles);
  elem('h2',race?'Puzzle race':survival?'Survival Run':'Tactics',titles);
  const metrics=elem('div',null,right,'tacticsMetrics');
  const difficulty=elem('div',null,metrics);elem('small','Puzzle rating',difficulty);elem('strong',rating||'Mate in one',difficulty);
  const session=elem('div',null,metrics);elem('small','Solved this session',session);const total=elem('strong',String(run),session);
  const progressBar=elem('progress',null,right);progressBar.max=Math.floor(sequence.length/2);progressBar.value=0;progressBar.setAttribute('aria-label','Combination progress');
  const status=elem('strong','Find the best move',right,'tacticsPrompt'),stats=elem('small','',right,'tacticsStats');status.role='status';
  const primary=elem('div',null,right,'tacticsActions'),modes=elem('details',null,right,'tacticsModes');
  const gradeAttempt=puzzleGuide(left,c);
  const hint=btn(primary,'Show hint',()=>{
   const sq=sequence[i].slice(0,2),cell=left.querySelector('[aria-label^="'+sq+' "]');
   cell?.classList.add('hintSquare');status.textContent='Try moving the piece on '+sq+'.';
   missed=true;recordAttempt(false);
  });hint.hidden=race||survival;
  elem('summary','Puzzle modes',modes);
  const mode=(title,description,fn)=>{const b=btn(modes,'',fn);elem('strong',title,b);elem('small',description,b);return b;};
  if(!race&&!survival){mode('Puzzle battle','Challenge a friend on the same positions',createBattle);mode('Download offline pack','50 standalone puzzles · Unrated',downloadPack);}
  else modes.hidden=true;
  if(owner.name&&!race&&!survival){const record=elem('details',null,right,'trainingRecord');elem('summary','My puzzle stats',record);elem('section',null,record,'trainingProgress');paintProgress();}
  const startedAt=performance.now();let rated=false;
  function recordAttempt(solved){
   if(rated||!owner.name||practicing||race||survival||!Number(rating))return;
   rated=true;
   const line=new Chess(fen),moves=sequence.map(u=>uci(line,u)).slice(1).filter((_,i)=>i%2===0);
   const theme=moves.some(m=>m?.san.endsWith('#'))?'Mate':moves.some(m=>m?.promotion)?'Promotion':moves.some(m=>m?.san.endsWith('+'))?'Check':moves.some(m=>m?.captured)?'Capture':'Other';
   syncTraining({},{id,rating:Number(rating),solved,theme,seconds:(performance.now()-startedAt)/1000});
  }
  const score=()=>{total.textContent=String(run);progressBar.value=Math.floor(i/2);hint.disabled=over;stats.textContent=survival?'♥ '.repeat(lives)+' · '+lives+' lives left':over?'Combination complete':'Move '+Math.ceil(i/2)+' of '+progressBar.max;};score();
  if(race){
   end||=Date.now()+180000;clearInterval(timer);
   const update=()=>{if(epoch!==puzzleEpoch)return clearInterval(timer);if(Date.now()>=end)return finishRace();stats.textContent=clockText(end-Date.now())+' remaining · '+run+' solved';};
   timer=setInterval(update,200);update();
  }
  mini(left,c,async m=>{if(race&&Date.now()>=end)return finishRace();if(over)return;const u=m.from+m.to+(m.promotion||'');if(u!==sequence[i]&&!(m.san.endsWith('#')&&i===sequence.length-1)){missed=true;recordAttempt(false);const saved=retries();saved[id]={row:fresh,level:0,due:Date.now()};saved[id].updated=Date.now();localStorage.setItem(retryKey,JSON.stringify(saved));syncTraining({[id]:saved[id]});
   gradeAttempt(m,false,false,survival&&lives===1);status.textContent='Try a different move.';if(survival&&!--lives){over=true;status.textContent='Run finished. You solved '+run+'.';btn(primary,'New run',()=>puzzleScreen(true));}score();return;}
   gradeAttempt(m,true,i+2>=sequence.length);moveCue(m.san);c.move(m);i++;if(i<sequence.length){uci(c,sequence[i++]);}
   if(i>=sequence.length){over=true;recordAttempt(true);run++;if(race){status.textContent='Solved.';return puzzle();}status.textContent='Solved.';
    if(practicing){const saved=retries(),level=missed?0:Math.min(4,(saved[id]?.level||0)+1),days=[1,2,4,7,14][level];saved[id]={row:fresh,level,due:Date.now()+days*86400000};saved[id].updated=Date.now();localStorage.setItem(retryKey,JSON.stringify(saved));syncTraining({[id]:saved[id]});status.textContent='Solved. Practice again in '+days+' day'+(days===1?'':'s')+'.';}
    hint.hidden=true;primary.replaceChildren();btn(primary,'Next puzzle →',()=>puzzle()).className='primary';}else status.textContent='Continue the combination.';score();
  },c.turn()==='b');
  if(race){btn(primary,'Skip puzzle',()=>puzzle());btn(right,'End race',finishRace);}else if(!survival){
   mode('Puzzle race','Solve as many as you can in 3 minutes',()=>puzzleScreen(false,true));
   if(practicing)elem('strong','Retry practice',right);
   mode('Missed tactics','Retry positions due for practice',()=>{
    const due=Object.values(retries()).filter(x=>x.due<=Date.now()).sort((a,b)=>a.due-b.due);
    if(!due.length){noticeHub('No missed tactics are due yet.');return;}
    noticeHub('');return puzzle(due[0].row);
   });
   mode('My game puzzles','Replay turning points from your games',async()=>{const a=await profile();if(!a.practice?.length)bad('Save a turning point after analyzing one of your games while signed in.');const p=a.practice[Math.floor(Math.random()*a.practice.length)],cc=new Chess(p.fen);hub.replaceChildren();const pane=panel('From your games');const gradePersonal=puzzleGuide(pane,cc);let solved=false;mini(pane,cc,m=>{if(solved)return;gradePersonal(m,m.san===p.san,m.san===p.san);if(m.san!==p.san){noticeHub('Try another move.');return;}cc.move(m);solved=true;noticeHub('Solved.');},cc.turn()==='b');btn(pane,'Back to tactics',()=>puzzle());});btn(primary,'Skip puzzle',()=>puzzle());mode('Survival Run','Keep solving until you lose three lives',()=>puzzleScreen(true));}else link(right,'Back to puzzles','/?tab=puzzles');
 }return puzzle();
}
async function community(){
 show('Clubs & tournaments');
 if(!query.get('club')){
  const board=panel('Global standings'),pool=select(board,'Competition',['Bullet','Blitz','Rapid','Weekly']),list=elem('div',null,board);
  elem('small','Listed players with rated game history. Enable listing in Account settings.',board);
  call('standings').then(({players})=>{
   function paint(){
    const key=pool.value.toLowerCase();list.replaceChildren();
    if(key==='weekly')elem('p','Resets Monday at 00:00 UTC. Win 2 points, draw 1, loss 0. Separate from ratings.',list);const eligible=players.filter(x=>x[key]!=null);if(!eligible.length)elem('p','No listed players in this competition yet.',list);
    if(key==='weekly')elem('p','Earn a season badge at 2 points (Bronze), 8 (Silver), 16 (Gold) or 30 (Diamond). Badges settle after the first rated result next week.',list);
    let previous='';
    eligible.sort((a,b)=>b[key]-a[key]).slice(0,100).forEach((x,i)=>{
     const tier=x.weekly>=30?'Diamond':x.weekly>=16?'Gold':x.weekly>=8?'Silver':x.weekly>=2?'Bronze':'Placement';
     if(key==='weekly'&&tier!==previous){elem('h3',tier,list);previous=tier;}
     const medals=x.medals||[];
     elem('p',(i+1)+'   '+x.username+' · '+x[key]+(medals.length?' · '+medals.length+' badges · Latest '+medals.at(-1):''),list);
    });
   }
   pool.onchange=paint;paint();
  }).catch(e=>noticeHub(e.message));
  const live=panel('Watch live'),games=elem('div',null,live);
  async function reload(offset=0){
   const r=await call('watch',{offset});if(!offset)games.replaceChildren();
   games.querySelector('[data-more]')?.remove();
   if(!r.games.length&&!games.children.length&&r.next==null)elem('p','No public games in progress.',games);
   for(const g of r.games)link(games,g.w+' vs '+g.b+' · '+g.mode+' · Move '+Math.ceil(g.ply/2),'/?game='+g.id).className='practiceLink';
   if(r.next!=null)btn(games,'Check older games',()=>reload(r.next)).dataset.more='1';
  }
  btn(live,'Refresh live games',reload);reload().catch(e=>noticeHub(e.message));
 }
 await profile();if(!account.name){signin(panel('Join your club'));return;}
 const id=query.get('club'),event=query.get('event');
 if(!id){const p=panel('Your clubs'),list=elem('div',null,p,'rows');
  await Promise.all(account.clubs.map(async id=>{const c=await call('club-get',{club:id});link(list,c.title,'/?tab=clubs&club='+id);}));
  const feed=panel('Club activity');
  const updates=await Promise.all(account.clubs.map(async club=>{const c=await call('club-get',{club});return (c.events||[]).slice(0,3).map(e=>({club,title:c.title,event:e}));}));
  if(!updates.flat().length)elem('p','New events from your clubs appear here.',feed);
  for(const x of updates.flat())link(feed,x.title+' · '+x.event.title,'/?tab=clubs&club='+x.club+'&event='+x.event.id).className='practiceLink';
  const title=input(p,'Club name');btn(p,'Create club',async()=>{const c=await call('club-new',{title:title.value});location.href='/?tab=clubs&club='+c.id;});return;
 }
 const act=(action,b={})=>call(action,{club:id,event,...b});const c=await act('club-get');$('hubTitle').textContent=c.title;
 if(c.join){btn(panel('Club invitation'),'Join club',async()=>{await act('club-join');location.reload();});return;}
 const labels={};for(let i=0;i<c.members.length;i+=100)Object.assign(labels,(await call('labels',{names:c.members.slice(i,i+100)})).labels);
 const display=n=>labels[n]||n;
 if(!event){for(const [year,completed] of Object.entries(c.seasons||{}).reverse()){const season=panel(year+' season');const scores=new Map();for(const e of Object.values(completed)){elem('p',e.title+' · '+e.table.filter(x=>x.points===e.table[0].points).map(x=>display(x.name)).join(' & '),season);for(const row of e.table)scores.set(row.name,(scores.get(row.name)||0)+row.points);}for(const [name,pts] of [...scores].sort((a,b)=>b[1]-a[1]))elem('div',display(name)+' · '+pts+' season points',season,'scoreline');}
 const totals=new Map();
 for(const event of Object.values(c.seasons||{}).flatMap(Object.values)){
  if(!event.series)continue;
  if(!totals.has(event.series))totals.set(event.series,{name:event.seriesTitle,points:new Map()});
  const scores=totals.get(event.series).points;
  for(const row of event.table)scores.set(row.name,(scores.get(row.name)||0)+row.points);
 }
 for(const {name,points} of totals.values()){
  const block=panel(name+' · Series standings');
  for(const [player,score] of [...points].sort((a,b)=>b[1]-a[1]))elem('div',display(player)+' · '+score+' pts',block,'scoreline');
 }
 const p=panel('Club members');elem('p',c.members.map(display).join(', '),p);btn(p,'Copy club invite',()=>share(location.href,p));
  const events=panel('Events'),items=elem('div',null,events,'rows');for(const e of c.events)link(items,e.title,'/?tab=clubs&club='+id+'&event='+e.id);
  if(c.host===account.name){const form=panel('Organize an event'),title=input(form,'Event name'),type=select(form,'Competition',['Club championship','Swiss','Best of five','Survival Arena']),format=select(form,'Board',['Online','Physical boards']);const accent=input(form,'Event color');accent.type='color';accent.value='#ff986f';const weeks=select(form,'Weekly editions',['1','2','4','8']),date=input(form,'First date (weekly series only)','date');elem('small','Each edition has separate registration. The organizer starts each round manually.',form);btn(form,'Create event',async()=>{const e=await act('event-new',{accent:accent.value,weeks:Number(weeks.value),date:date.value,title:title.value,type:type.value,physical:format.value==='Physical boards'});location.href='/?tab=clubs&club='+id+'&event='+e.id;});}return;
 }
 async function refreshEvent(){const e=await act('event-get');hub.replaceChildren();$('hubTitle').textContent=e.title;
  const p=panel(e.type);
  if(e.accent)p.style.borderTop='5px solid '+e.accent;
  if(e.date){
   elem('p',e.date+' · Organizer starts the first round manually',p);
   btn(p,'Add to calendar',()=>{
    const blob=new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rival64//Events//EN','BEGIN:VEVENT','UID:'+e.id+'@rival64.vercel.app','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;VALUE=DATE:'+e.date.replaceAll('-',''),'SUMMARY:Rival64 tournament','URL:'+location.href,'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:Rival64 tournament tomorrow','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')],{type:'text/calendar'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='rival64.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
   });
  }
  if(e.finished)for(const item of e.comments||[])elem('p',item.text,p);
  elem('p',e.format==='online'?'Online boards':'Physical boards · Both players confirm the result',p);const buttons=actions(p);
  if(e.type==='Swiss')elem('p','Swiss · '+Math.max(1,Math.ceil(Math.log2(Math.max(2,e.players.length))))+' rounds. Similar scores are paired together. A bye earns one point.',p);if(e.type==='Survival Arena')elem('p','Three lives. Each loss costs a life. Clocks get faster each round; highest score wins after nine rounds.',p);if(!e.rounds.length&&!e.players.includes(account.name))btn(buttons,'Enter event',async()=>{await act('event-join');await refreshEvent();});
  if(c.host===account.name&&!e.finished)btn(buttons,e.rounds.length?'Advance round':'Start first round',async()=>{await act('event-round');await refreshEvent();});
  btn(buttons,'Refresh standings',refreshEvent);btn(buttons,'Copy event link',()=>share(location.href,p));
  clearInterval(syncTimer);
  if(e.format==='online'&&!e.finished){
   const live=panel('Live boards');
   if(c.host===account.name){
    const text=input(p,'Broadcast commentary','textarea');text.maxLength=280;
    btn(p,'Post commentary',async()=>{renderLive(await act('event-comment',{text:text.value}));text.value='';});
   }
   const renderLive=event=>{
    live.replaceChildren();elem('h2','Live boards',live);
    for(const item of (event.comments||[]).slice(0,5))elem('p',new Date(item.at).toLocaleTimeString()+' · '+item.text,live);
    const boards=event.rounds.flat().filter(m=>m.live);
    if(!boards.length)elem('p','No games in progress.',live);
    const grid=elem('div',null,live,'broadcastGrid');for(const m of boards){const a=link(grid,display(m.w)+' vs '+display(m.b)+' · '+m.live.last+' · Watch board','/?game='+m.game);a.className='liveBoardLink';if(m.live.line){const pos=new Chess(m.live.startFen||undefined);for(const move of m.live.line)pos.move(move);diagram(elem('div',null,a,'dailyBoard'),pos);}}
   };
   renderLive(e);
   syncTimer=setInterval(async()=>{if(document.hidden||!live.isConnected)return;try{renderLive(await act('event-get'));}catch{noticeHub('Could not refresh live boards. Retrying.');}},8000);
  }
  if(c.host===account.name&&!e.rounds.length){
   const setup=elem('details',null,p);elem('summary','Assign teams',setup);
   const player=select(setup,'Player',e.players),team=input(setup,'Team name (clear to remove)');
   const fill=()=>team.value=e.teams?.find(x=>x.player===player.value)?.team||'';
   player.onchange=fill;fill();
   btn(setup,'Save team',async()=>{await act('event-team',{player:player.value,team:team.value});await refreshEvent();});
  }
  if(e.teams?.length){
   const standings=panel('Team standings'),groups=new Map();
   for(const {player,team} of e.teams){
    const k=team.toLowerCase(),row=groups.get(k)||{team,score:0,names:[]};
    row.score+=e.table.find(x=>x.name===player)?.points||0;row.names.push(display(player));groups.set(k,row);
   }
   for(const row of [...groups.values()].sort((a,b)=>b.score-a.score)){
    elem('strong',row.team+' · '+row.score+' points',standings);elem('p',row.names.join(', '),standings);
   }
  }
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
let learner='',learningWrites=Promise.resolve();
function learned(k){return localStorage.getItem(learner+k);}
function saveLearning(k,v){
 if(v==='removed')localStorage.removeItem(learner+k);else localStorage.setItem(learner+k,v);
 if(learner)learningWrites=learningWrites.then(()=>call('learning',{changes:{[k]:v}})).catch(()=>noticeHub('Saved on this device. Account sync failed.'));
}
function customStudy(code){
 if(code.length>720||!/[wb]/.test(code[0])||code[1]!==':')bad('Invalid lesson link.');
 const side=code[0],line=code.slice(2).split(' '),check=new Chess();
 if(line.length>60||line.length<(side==='w'?1:2)||line.some(s=>!check.move(s)))bad('Invalid lesson moves.');
 const moves=check.history(),board=new Chess();
 show('Custom lesson');link(hub,'‹ Learn','/?tab=learn');
 const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel(side==='w'?'Train White':'Train Black',wrap);
 const msg=elem('p',null,right);msg.role='status';
 function advance(){
  let reply='';
  if(board.turn()!==side&&board.history().length<moves.length)reply=board.move(moves[board.history().length]).san;
  msg.textContent=(reply?'Opponent played '+reply+'. ':'')+(board.history().length===moves.length?'Lesson complete':'Find move '+(1+Math.floor(board.history().length/2))+'.');
 }
 advance();
 mini(left,board,m=>{
  const n=board.history().length;if(n>=moves.length)return;
  if(m.san!==moves[n]){msg.textContent='Try a different continuation.';return;}
  board.move(m);advance();
 },side==='b');
 btn(right,'Show move',()=>{msg.textContent=moves[board.history().length]||'Lesson complete';});
 btn(right,'Restart',()=>customStudy(code));
 btn(right,'Copy lesson link',()=>share(location.origin+'/?tab=learn&lineStudy='+encodeURIComponent(code),right));
}
async function learnScreen(){
 if(query.has('lineStudy'))return customStudy(query.get('lineStudy'));
 if(query.has('collection')){
  show('Shared lessons');link(hub,'‹ Learn','/?tab=learn');
  const box=panel('Practice list');
  for(const entry of new Set(query.get('collection').split(',').slice(0,40))){
   if(!/^\d{1,3}[wb]$/.test(entry))continue;
   const i=Number(entry.slice(0,-1)),side=entry.slice(-1);
   if(courses[i])link(box,courses[i][0]+' · '+(side==='w'?'White':'Black'),'/?tab=learn&opening=1&line='+i+'&side='+side).className='practiceLink';
  }
  if(!box.children[1])elem('p','No recognized lessons in this link.',box);return;
 }

 const owner=await profile().catch(()=>null);
 if(owner?.name){
  learner='user:'+owner.name+':';
  try{
   const result=await call('learning');
   for(const [k,v] of Object.entries(result.values))if(v==='removed')localStorage.removeItem(learner+k);else localStorage.setItem(learner+k,v);
  }catch{noticeHub('Using progress on this device.');}
 }
 if(query.has('class'))return classroom(query.get('class'));
 if(query.has('opening'))return openingLab();
 if(query.has('style')){
  const {samples}=await call('style');
  if(!samples.length){show('Play your style');elem('p','Finish an online game while signed in to build your practice opponent.',hub);return;}
  return coachBoard(new Chess(),'w',false,samples);
 }
 if(query.has('960'))return chess960Page();
 if(query.has('hill'))return hillBoard();
 if(query.has('coach'))return coachBoard();
 if(query.has('room'))return coachBoard(new Chess(),'w',true);
 show('Learn');
 const layout=elem('div',null,hub,'academy'),main=elem('section',null,layout),aside=elem('aside',null,layout);
 const done=i=>learned('learn:'+i+'w')||learned('learn:'+i+'b');
 const next=Math.max(0,courses.findIndex((_,i)=>!done(i)));
 const hero=elem('section',null,main,'learnHero');
 elem('small','YOUR NEXT LESSON   ·   '+courses.filter((_,i)=>done(i)).length+' / '+courses.length+' COMPLETE',hero);
 elem('h2',courses[next][0],hero);elem('p',courses[next][2],hero);
 link(hero,'Start lesson →','/?tab=learn&opening=1&line='+next);
 elem('h2','Lesson library',main);
 const tabs=actions(main),list=elem('div',null,main,'courseList');
 function render(end){
  list.replaceChildren();
  for(const [i,[name,line,,,fen]] of courses.entries()){
   if(!!fen!==end)continue;
   const a=link(list,'','/?tab=learn&opening=1&line='+i);
   elem('span',done(i)?'✓':String(i+1).padStart(2,'0'),a);
   const body=elem('div',null,a);elem('strong',name,body);
   elem('small',fen?'Endgame challenge':line.split(' ').slice(0,4).join('  ')+'  ·  '+line.split(' ').length/2+' turns per side',body);
   elem('span','›',a);
  }
 }
 const openings=btn(tabs,'Openings',()=>choose(false)),endings=btn(tabs,'Endgames',()=>choose(true));
 function choose(end){openings.setAttribute('aria-pressed',String(!end));endings.setAttribute('aria-pressed',String(end));render(end);}
 choose(false);
 const practice=panel('Practice',aside);
 for(const [name,copy,path] of [['Chess960','Play a shuffled starting position on one device.','960'],['Play your style','Practice against an opponent modeled on your recent signed-in games.','style'],['King of the Hill','Two players on one device. Reach the center with your king or checkmate.','hill'],['Play against coach','Play a full game, ask for a move or review your decisions.','coach'],['Position classroom','Set up a board and invite friends to compare their ideas.','room']]){
  const a=link(practice,'','/?tab=learn&'+path+'=1');a.className='practiceLink';elem('strong',name+' →',a);elem('p',copy,a);
 }
 const creator=panel('Create a lesson',main);
 const lineInput=input(creator,'Moves from the starting position, for example e4 e5 Nf3 Nc6');
 const trainColor=select(creator,'Train as',['White','Black']);
 const build=()=>{
  const moves=lineInput.value.trim().split(/\s+/);
  const c=new Chess();
  if(!moves.length||moves.length>60||moves.some(m=>!c.move(m)))bad('Enter up to 60 legal moves in chess notation, without move numbers.');
  if(trainColor.value==='Black'&&moves.length<2)bad('Include at least one move for Black.');
  return (trainColor.value==='Black'?'b':'w')+':'+c.history().join(' ');
 };
 btn(creator,'Practice line',()=>customStudy(build()));
 btn(creator,'Copy lesson link',()=>share(location.origin+'/?tab=learn&lineStudy='+encodeURIComponent(build()),creator));
 const collectionKey=learner+'customStudyList';
 const imported=query.get('studies');
 const listBox=elem('div',null,creator,'studyList');
 let lines=[];
 try{lines=imported?imported.split('|'):JSON.parse(localStorage.getItem(collectionKey)||'[]');}catch{}
 if(!Array.isArray(lines))lines=[];
 lines=[...new Set(lines.slice(0,12))].filter(code=>{
  if(typeof code!=='string'||code.length>720||!/^([wb]):/.test(code))return false;
  const c=new Chess(),san=code.slice(2).split(' ');
  return san.length<=60&&san.length>=(code[0]==='b'?2:1)&&san.every(m=>c.move(m));
 });
 const saveLines=()=>{if(!imported)localStorage.setItem(collectionKey,JSON.stringify(lines));paintLines();};
 function paintLines(){
  listBox.replaceChildren();
  if(!lines.length){if(imported)elem('p','No playable lines in this collection.',listBox);return;}
  elem('h3',imported?'Shared practice lines':'My practice lines',listBox);
  elem('small',imported?'Edit a copy here or save it on this device.':'Saved on this device · '+lines.length+' / 12',listBox);
  lines.forEach((code,i)=>{
   const row=elem('div',null,listBox,'studyRow');
   link(row,(code[0]==='w'?'White':'Black')+' · '+code.slice(2),'/?tab=learn&lineStudy='+encodeURIComponent(code));
   btn(row,'Edit',()=>{lineInput.value=code.slice(2);trainColor.value=code[0]==='w'?'White':'Black';lineInput.focus();
    changeLine.textContent='Update line';editing=code;});
   btn(row,'Remove',()=>{lines.splice(i,1);if(editing===code)resetLine();saveLines();});
  });
  const url=location.origin+'/?tab=learn&studies='+encodeURIComponent(lines.join('|'));
  btn(listBox,'Copy collection link',()=>share(url,listBox));
  if(imported)btn(listBox,'Save a copy',()=>{
   const saved=JSON.parse(localStorage.getItem(collectionKey)||'[]');
   const merged=[...new Set([...saved,...lines])];
   if(merged.length>12)bad('Make room in your practice list before saving these lines.');
   localStorage.setItem(collectionKey,JSON.stringify(merged));noticeHub('Practice lines saved on this device.');
  });
 }
 let editing=null;
 function resetLine(){editing=null;lineInput.value='';changeLine.textContent='Add to collection';}
 const changeLine=btn(creator,'Add to collection',()=>{
  const code=build(),at=lines.indexOf(editing);
  if(lines.includes(code)&&code!==editing)bad('Already in this collection.');
  if(at<0&&lines.length>=12)bad('This collection holds 12 lines.');
  if(at<0)lines.push(code);else lines[at]=code;
  resetLine();saveLines();
 });
 creator.append(listBox);paintLines();
 if(imported)creator.scrollIntoView({block:'start'});
 const repertoire=panel('My repertoire',aside);let pins=0;
 for(const [i,[name]] of courses.entries())for(const color of ['w','b']){
  if(!learned('repertoire:'+i+color))continue;
  pins++;link(repertoire,name+' · '+(color==='w'?'White':'Black'),'/?tab=learn&opening=1&line='+i+'&side='+color).className='practiceLink';
 }
 if(pins)btn(repertoire,'Share lesson collection',()=>{
  const keys=courses.flatMap((_,i)=>['w','b'].map(s=>i+s)).filter(k=>learned('repertoire:'+k));
  return share(location.origin+'/?tab=learn&collection='+keys.join(','),repertoire);
 });
 if(!pins)elem('p','Save an opening and your preferred side during a lesson. Sign in to sync new saves across devices.',repertoire);
 if(learner){
  const legacy=Object.fromEntries(Object.keys(localStorage).filter(k=>/^(learn|repertoire):[0-9]{1,3}[wb]$/.test(k)).map(k=>[k,localStorage.getItem(k)]));
  if(Object.keys(legacy).length&&!localStorage.getItem(learner+'imported'))btn(repertoire,'Import earlier progress from this device',async()=>{await call('learning',{changes:legacy,seed:true});localStorage.setItem(learner+'imported','1');location.reload();});
 }
 const saved=panel('From your games',aside);
 const a=await profile();
 if(!a.name){link(saved,'Sign in for personal drills','/?tab=profile');return;}
 const weekly=panel('Last seven days',main);
 call('weekly-insights').then(r=>{
  if(!r.games){elem('p','Finish a standard online game to start your report.',weekly);return;}
  elem('p',r.wins+' wins · '+r.draws+' draws · '+r.losses+' losses · Latest 24 game records',weekly);
  const tips=[];
  if(r.timeouts)tips.push('You lost on time in '+r.timeouts+' games. Practice with an increment this week.');
  if(r.earlyQueen>=2)tips.push('You moved your queen in the first five turns in '+r.earlyQueen+' games. Try developing both knights before moving it unless a tactic calls for it.');
  if(r.uncastled>=2)tips.push('You were still uncastled after move 12 in '+r.uncastled+' of '+r.long+' longer games. Look for an earlier chance to protect your king.');
  if(!tips.length)tips.push('Review your closest game and save one missed reply for a seven-day recall test.');
  for(const tip of tips)elem('p',tip,weekly);
  if(r.transpositions.length)elem('p','Same opening position, different move orders · '+r.transpositions.join(' / '),weekly);
 }).catch(()=>elem('p','Weekly report unavailable. Reload to retry.',weekly));
 const prep=panel('Prepare for an opponent',main);
 const opponent=input(prep,'Username from a recent game');
 elem('p','Rehearse their moves from your last 32 game records. Unfamiliar positions use their piece and capture preferences.',prep);
 btn(prep,'Practice against their style',async()=>{
  if(!opponent.value.trim())bad('Enter an opponent.');
  const {samples}=await call('style',{opponent:opponent.value.trim()});
  if(!samples.length)bad('No recent games together.');
  coachBoard(new Chess(),'w',false,samples,opponent.value.trim());
 });
 if(!a.practice?.length){elem('p','Save a missed move in Game Review to practice it here.',saved);link(saved,'Choose a game','/?tab=review');return;}
 const themes=new Map(),week=604800000,now=Date.now();
 for(const [i,p] of a.practice.entries()){
  const m=new Chess(p.fen).move(p.san);if(!m)continue;
  const theme=m.san.endsWith('#')?'checkmate':m.captured?'captures':m.san.endsWith('+')?'checks':({p:'pawn moves',k:'king moves',b:'bishop moves',q:'queen moves',n:'knight moves',r:'rook moves'})[m.piece];
  if(!themes.has(theme))themes.set(theme,{games:new Set(),indexes:[]});
  const group=themes.get(theme);if(p.source)group.games.add(p.source);group.indexes.push(i);
 }
 const due=a.practice.findIndex(p=>p.saved&&now-p.saved>=week&&p.recall===undefined&&now-(p.last||0)>=86400000);
 const tested=a.practice.filter(p=>p.recall!==undefined);
 const plan=panel('This week’s practice',main);
 const [theme,group]=[...themes].sort((a,b)=>b[1].games.size-a[1].games.size||b[1].indexes.length-a[1].indexes.length)[0]||[];
 if(group)elem('p','Focus on '+theme+' · '+group.indexes.length+' saved positions'+(group.games.size?' from '+group.games.size+' tracked games':'')+'. Try three without hints this week.',plan);
 const wins=a.practice.reduce((n,p)=>n+(p.wins||0),0);
 elem('p','Seven-day recall · '+tested.filter(p=>p.recall).length+' / '+tested.length+' correct on the first attempt after a week.',plan);
 elem('p',wins+' daily first-try solves · '+(wins>=100?'Century':wins>=25?'Tactician':wins>=5?'Rising star':'Reach 5 for Rising star'),plan);
 const pick=input(saved,'Saved position number','number');pick.type='number';pick.min=1;pick.max=a.practice.length;pick.value=1;
 if(due>=0)btn(plan,'Test seven-day recall',()=>{pick.value=due+1;train();});
 if(group)btn(plan,'Start recommended drill',()=>{pick.value=group.indexes.slice().sort((i,j)=>(a.practice[i].last||0)-(a.practice[j].last||0))[0]+1;train();});
 btn(saved,'Practice position',train);
 function train(){
  const p=a.practice[Number(pick.value)-1];if(!p)bad('Choose a saved position.');
  show('Personal practice');link(hub,'‹ Learn','/?tab=learn');
  const c=new Chess(p.fen),box=panel('Find the best move'),msg=elem('p',c.turn()==='w'?'White to move':'Black to move',box);let solved=false;
  let attempted=false;msg.role='status';
  const paint=mini(box,c,m=>{if(solved)return;
   if(!attempted){attempted=true;call('recall',{fen:p.fen,san:m.san}).catch(()=>noticeHub('Practice result could not sync.'));}
   if(m.san!==p.san){msg.textContent='Try another move.';return;}solved=true;c.move(m);paint();msg.textContent='Correct! '+m.san;},c.turn()==='b');
 }
}
const selectedTab=query.get('tab');
if(!selectedTab){
 const report=btn($('room'),'Report a game issue',async()=>{if(!game?.color)bad('Join a game first.');const reason=prompt('Reason: Fair play, Abuse, or Game issue','Game issue');if(!reason)return;try{await call('report',{id,reason});note('Your report was recorded.');}catch(e){note(e.message);}});report.style.fontSize='.85rem';report.hidden=true;setInterval(()=>{report.hidden=!(game?.color&&game.names?.[game.color]);},500);
}
if(selectedTab){
 const screens={learn:learnScreen,profile:accountScreen,review:reviewScreen,puzzles:()=>query.has('battle')?battleScreen(query.get('battle')):puzzleScreen(query.get('survival')==='1'),clubs:community};
 (screens[selectedTab]||accountScreen)().catch(e=>{noticeHub(e.message);});
}
$('homeButton').addEventListener('click',()=>{if(selectedTab)location.href='/';});
document.querySelector('.brand').addEventListener('click',()=>{if(selectedTab)location.href='/';});
$('fullReview').onclick=()=>{location.href='/?tab=review&gameId='+id;};
if(!selectedTab)setInterval(()=>{if(game?.expected&&!game.direct&&game.phase==='waiting')$('status').textContent='Waiting for both assigned players to take their seats.';},500);



call('profile').then(a=>{if(a.visibility?.presence){const ping=()=>{if(!document.hidden)call('heartbeat').catch(()=>{});};ping();setInterval(ping,60000);}}).catch(()=>{});

function translateNav(){
 const language=localStorage.getItem('navLanguage');
 const words=({Deutsch:['Spielen','Aufgaben','Lernen','Analyse','Vereine','Konto'],Français:['Jouer','Problèmes','Apprendre','Analyse','Clubs','Compte'],Español:['Jugar','Problemas','Aprender','Análisis','Clubes','Cuenta']})[language]||['Play','Puzzles','Learn','Game review','Clubs','Account'];
 ['#homeButton','[data-nav=puzzles]','[data-nav=learn]','[data-nav=review]','[data-nav=clubs]','[data-nav=profile]'].forEach((selector,i)=>{
  const label=document.querySelector(selector+' span');if(label)label.textContent=words[i];
 });
}
translateNav();
function hillBoard(){
 show('King of the Hill');link(hub,'‹ Learn','/?tab=learn');
 const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel('Pass and play',wrap);
 elem('p','Win by checkmate or by moving your king safely to d4, e4, d5 or e5. Standard stalemate and repetition draws apply.',right);
 const msg=elem('strong','White to move',right);msg.role='status';
 const c=new Chess(),center=['d4','e4','d5','e5'];let over=false;
 const paint=mini(left,c,m=>{
  if(over)return;c.move(m);
  const won=m.piece==='k'&&center.includes(m.to)||c.in_checkmate();
  over=won||c.in_stalemate()||c.in_threefold_repetition()||Number(c.fen().split(' ')[4])>=100;
  msg.textContent=won?(m.color==='w'?'White':'Black')+' wins'+(c.in_checkmate()?' by checkmate':' on the hill'):over?'Draw':(c.turn()==='w'?'White':'Black')+' to move';
  paint();
 });
 btn(right,'New game',hillBoard);
}

(function localize(){
 const index=['Deutsch','Français','Español'].indexOf(localStorage.getItem('navLanguage'));
 if(index<0)return;
 const labels=new Map(`Choose a clock|Zeit wählen|Choisir une cadence|Elegir tiempo
Choose your time control|Wähle deine Bedenkzeit|Choisis ta cadence|Elige tu ritmo de juego
‹ Play lobby|‹ Spiellobby|‹ Salon de jeu|‹ Sala de juego
Custom clock|Eigene Bedenkzeit|Cadence personnalisée|Tiempo personalizado
Minutes|Minuten|Minutes|Minutos
Increment (seconds)|Zeitbonus (Sekunden)|Incrément (secondes)|Incremento (segundos)
Rated game · Sign-in required|Gewertet · Anmeldung erforderlich|Partie classée · Connexion requise|Con puntos · Inicia sesión
Starting search…|Suche läuft…|Recherche en cours…|Buscando…
Search canceled. Your settings are ready.|Suche abgebrochen. Deine Auswahl bleibt erhalten.|Recherche annulée. Tes réglages sont conservés.|Búsqueda cancelada. Se mantiene tu selección.
Cancel search|Suche abbrechen|Annuler la recherche|Cancelar búsqueda
Add to collection|Zur Sammlung hinzufügen|Ajouter à la collection|Añadir a la colección
Copy collection link|Sammlungslink kopieren|Copier le lien de la collection|Copiar enlace de la colección
My practice lines|Meine Varianten|Mes variantes|Mis variantes
Create a lesson|Lektion erstellen|Créer une leçon|Crear lección
Custom lesson|Eigene Lektion|Leçon personnalisée|Lección personalizada
Practice line|Variante üben|Travailler la variante|Practicar línea
Copy lesson link|Lektionslink kopieren|Copier le lien du cours|Copiar enlace de la lección
Check with Lichess tablebase|Mit Lichess prüfen|Vérifier sur Lichess|Verificar con Lichess
Last seven days|Letzte sieben Tage|Sept derniers jours|Últimos siete días
Prepare for an opponent|Auf einen Gegner vorbereiten|Préparer un adversaire|Preparar un rival
Practice against their style|Gegen diesen Stil üben|Affronter ce style|Practicar contra su estilo
Try a different continuation.|Versuche eine andere Fortsetzung.|Essaie une autre suite.|Prueba otra continuación.
Train White|Weiß trainieren|Jouer les blancs|Jugar con blancas
Train Black|Schwarz trainieren|Jouer les noirs|Jugar con negras
Game type|Spielvariante|Variante|Variante
Play the refutation|Widerlegung spielen|Jouer la réfutation|Jugar la refutación
Show reply|Antwort zeigen|Voir la réponse|Ver respuesta
Save missed moves|Verpasste Züge speichern|Enregistrer les coups manqués|Guardar jugadas omitidas
Lesson complete|Lektion abgeschlossen|Leçon terminée|Lección completada
Share lesson collection|Lektionen teilen|Partager les leçons|Compartir lecciones
Test seven-day recall|Nach sieben Tagen testen|Réviser après sept jours|Repasar a los siete días
Start recommended drill|Empfohlene Übung starten|Commencer l’exercice conseillé|Empezar el ejercicio recomendado
Compare branches|Varianten vergleichen|Comparer les variantes|Comparar variantes
Post commentary|Kommentar veröffentlichen|Publier le commentaire|Publicar comentario
Add to calendar|Zum Kalender hinzufügen|Ajouter au calendrier|Añadir al calendario
Live boards|Live-Bretter|Échiquiers en direct|Tableros en vivo
Your move|Du bist am Zug|À toi de jouer|Tu turno
Opponent to move|Gegner am Zug|Au tour de l’adversaire|Turno del rival
Play online|Online spielen|Jouer en ligne|Jugar en línea
Play lobby|Spiellobby|Salon de jeu|Sala de juego
Find a match|Partie suchen|Trouver une partie|Buscar partida
Play a bot|Gegen einen Bot spielen|Jouer contre un robot|Jugar contra un bot
Challenge a friend|Freund herausfordern|Défier un ami|Desafiar a un amigo
Pass and play|Am selben Gerät|Sur le même appareil|En el mismo dispositivo
New game|Neue Partie|Nouvelle partie|Nueva partida
Rematch|Revanche|Revanche|Revancha
Resign|Aufgeben|Abandonner|Rendirse
Flip board|Brett drehen|Retourner l’échiquier|Girar tablero
Board settings|Bretteinstellungen|Réglages de l’échiquier|Ajustes del tablero
Move history|Zugliste|Historique des coups|Historial de jugadas
Puzzles|Aufgaben|Problèmes|Problemas
Show hint|Hinweis anzeigen|Afficher un indice|Mostrar pista
Skip puzzle|Aufgabe überspringen|Passer|Saltar problema
Puzzle modes|Aufgabenmodi|Modes de problèmes|Modos de problemas
My puzzle stats|Meine Statistik|Mes statistiques|Mis estadísticas
Puzzle battle|Aufgabenduell|Duel de problèmes|Duelo de problemas
Puzzle race|Aufgabenrennen|Course de problèmes|Carrera de problemas
Missed tactics|Verpasste Taktiken|Tactiques manquées|Tácticas falladas
My game puzzles|Aufgaben aus meinen Partien|Mes positions|Mis posiciones
Download offline pack|Offline-Paket laden|Télécharger le pack|Descargar paquete
Learn|Lernen|Apprendre|Aprender
Lesson library|Lektionen|Leçons|Lecciones
Openings|Eröffnungen|Ouvertures|Aperturas
Endgames|Endspiele|Finales|Finales
Practice|Üben|Entraînement|Práctica
My repertoire|Mein Repertoire|Mon répertoire|Mi repertorio
From your games|Aus deinen Partien|Vos parties|Tus partidas
Start lesson →|Lektion starten →|Commencer →|Empezar →
Play against coach|Gegen Trainer spielen|Jouer contre le coach|Jugar contra el entrenador
Play your style|Dein Spielstil|Votre style|Tu estilo
Ask coach|Trainer fragen|Demander au coach|Preguntar al entrenador
Undo|Zurücknehmen|Annuler|Deshacer
Restart|Neu starten|Recommencer|Reiniciar
Show move|Zug zeigen|Montrer le coup|Mostrar jugada
Next lesson|Nächste Lektion|Leçon suivante|Siguiente lección
Test my memory|Wissen testen|Tester ma mémoire|Probar mi memoria
Game review|Partieanalyse|Analyse|Análisis
Show best move|Besten Zug zeigen|Meilleur coup|Mejor jugada
Retry biggest mistake|Größten Fehler üben|Rejouer la plus grosse erreur|Repetir el mayor error
Download annotated PGN|Kommentierte PGN laden|Télécharger le PGN annoté|Descargar PGN anotado
Clubs & tournaments|Vereine und Turniere|Clubs et tournois|Clubes y torneos
Global standings|Weltrangliste|Classement mondial|Clasificación mundial
Watch live|Live zuschauen|En direct|Ver en directo
Your clubs|Deine Vereine|Vos clubs|Tus clubes
Create club|Verein gründen|Créer un club|Crear club
Your account|Dein Konto|Votre compte|Tu cuenta
Sign in|Anmelden|Connexion|Iniciar sesión
Sign out|Abmelden|Déconnexion|Cerrar sesión
Create account|Konto erstellen|Créer un compte|Crear cuenta
Edit profile|Profil bearbeiten|Modifier le profil|Editar perfil
Save|Speichern|Enregistrer|Guardar
Cancel|Abbrechen|Annuler|Cancelar
New game as Black|Neue Partie als Schwarz|Nouvelle partie avec les noirs|Nueva partida con negras
New game as White|Neue Partie als Weiß|Nouvelle partie avec les blancs|Nueva partida con blancas
Play the other side|Andere Seite spielen|Changer de camp|Cambiar de lado
Continue against coach|Gegen Trainer weiterspielen|Continuer contre le coach|Continuar contra el entrenador
Save to repertoire|Zum Repertoire hinzufügen|Ajouter au répertoire|Añadir al repertorio
Remove from repertoire|Aus Repertoire entfernen|Retirer du répertoire|Quitar del repertorio
Read lesson aloud|Lektion vorlesen|Lire la leçon|Leer lección en voz alta
Read explanation|Erklärung vorlesen|Lire l’explication|Leer explicación
Save to my puzzles|Als Aufgabe speichern|Ajouter à mes problèmes|Guardar en mis problemas
Reveal answer|Lösung zeigen|Afficher la solution|Mostrar solución
White to move|Weiß am Zug|Aux blancs de jouer|Juegan blancas
Black to move|Schwarz am Zug|Aux noirs de jouer|Juegan negras
Find the best move|Finde den besten Zug|Trouve le meilleur coup|Encuentra la mejor jugada
Play a friend|Gegen Freunde spielen|Jouer avec un ami|Jugar con un amigo
Position classroom|Trainingsraum|Salle de cours|Aula de posiciones
Start Survival Run|Überleben starten|Commencer la survie|Iniciar supervivencia
Game history|Partieverlauf|Historique des parties|Historial de partidas
Reports and appeals|Meldungen und Einsprüche|Signalements et recours|Informes y apelaciones
Refresh live games|Live-Partien aktualisieren|Actualiser les parties|Actualizar partidas
Create classroom invite|Einladung erstellen|Créer une invitation|Crear invitación
Save social settings|Einstellungen speichern|Enregistrer les préférences|Guardar preferencias
↓ Download app|↓ App herunterladen|↓ Télécharger|↓ Descargar app`.split('\n').map(line=>{const words=line.split('|');return [words[0],words[index+1]];}));
 const selector='#quickStart,.pickerBack,.pickerHeader p,[role="status"],label,button:not(.sq),h1,h2,h3,summary,.puzzleTurn strong,.tacticsPrompt,.learnHero a,.practiceLink strong,.downloadApp';
 function translate(el){
  if(!el?.matches?.(selector)||el.closest('.rail,[contenteditable]'))return;
  for(const n of el.childNodes)if(n.nodeType===3&&labels.has(n.data.trim())){
   const value=labels.get(n.data.trim());if(n.data.trim()!==value)n.data=n.data.replace(n.data.trim(),value);
   el.lang=['de','fr','es'][index];
  }
 }
 function scan(el){translate(el);el.querySelectorAll?.(selector).forEach(translate);}
 scan(document.body);
 new MutationObserver(changes=>{for(const change of changes){
  translate(change.target.nodeType===3?change.target.parentElement:change.target);
  for(const node of change.addedNodes)if(node.nodeType===1)scan(node);
 }}).observe(document.body,{subtree:true,childList:true,characterData:true});
})();

