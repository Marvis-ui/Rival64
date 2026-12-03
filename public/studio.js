'use strict';
const palettes={
 lake:['Lake','#dfedf5','#739bb8'],mahogany:['Mahogany','#f3dbc0','#894c3d'],forest:['Forest','#ecedce','#537759'],ash:['Ash','#ececec','#85888b'],honey:['Honey','#fff1c4','#ca8d30'],plum:['Plum','#f1dbeb','#86587c'],denim:['Denim','#cbdcef','#48678b'],coral:['Coral','#ffe2d5','#b86154'],jade:['Jade','#d3efe1','#31816e'],coffee:['Coffee','#e8cfb7','#805d48'],lilac:['Lilac','#ede9ff','#8178bd'],graphite:['Graphite','#cdd0cd','#555b60'],
 slate:['Slate','#c7cfd2','#687985'],sage:['Tournament','#e7ecd1','#769656'],violet:['Violet','#ece3f3','#9583af'],
 walnut:['Walnut','#f0d7b1','#98714e'],ocean:['Ocean','#d2e8ee','#52839a'],sand:['Sandstone','#f7e5c4','#c1976c'],
 mint:['Mint','#d2f0de','#5e9281'],clay:['Terracotta','#f6dfc7','#bb7867'],night:['Midnight','#9dabbf','#4e607d'],
 rose:['Rose','#f8e1e6','#b48292'],ice:['Glacier','#e1eff5','#8daec5'],olive:['Olive','#e9e5bc','#939263']
};
const sets={cburnett:'Classic',merida:'Merida',mpchess:'MP Chess',rhosgfx:'Rhos',shapes:'Shapes',papercut:'Papercut',totoy:'Totoy',carved:'Carved',faceted:'Faceted',notation:'Letter tiles'};
const defaults={boardPalette:'sage',pieceSet:'cburnett',soundSet:'walnut',texture:'flat',highlight:'#eab46c',speed:'165',volume:65,gameSound:true,pieceScale:'90%',showLast:true,showCoords:true,showTargets:true,animatePieces:true};
let saved={...defaults};
try{Object.assign(saved,JSON.parse(localStorage.getItem('rival64-board-prefs')||'{}'));if(!('gameSound' in JSON.parse(localStorage.getItem('rival64-board-prefs')||'{}')))saved.gameSound=localStorage.getItem('r64-sound')!=='off';}catch{}
if(!saved.studioVersion&&saved.soundSet==='wood')saved.soundSet='piano';
if(!['walnut','stone','glass'].includes(saved.soundSet))saved.soundSet='walnut';
saved.studioVersion=2;
let draft={...saved},preview,chosen,turned=false;
const switches=['showLast','showCoords','showTargets','animatePieces','gameSound'];
function button(parent,label,fn){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b;
}
function applyStudio(){
 const root=document.documentElement;
 const colors=palettes[draft.boardPalette]||['Custom',draft.lightTile||'#ece3cf',draft.darkTile||'#768d83'];
 root.style.setProperty('--tile',colors[1]);root.style.setProperty('--deep',colors[2]);root.style.setProperty('--pieceSize',draft.pieceScale);
 root.dataset.pieces=draft.pieceSet;root.dataset.texture=draft.texture;root.style.setProperty('--markColor',draft.highlight);root.dataset.speed=draft.speed;
 for(const [key,cls] of [['showCoords','prefsOffCoords'],['showLast','prefsOffLast'],['showTargets','hideTargets'],['animatePieces','staticPieces']])root.classList.toggle(cls,!draft[key]);
 for(const k of switches)$(k).checked=!!draft[k];
 for(const k of ['soundSet','volume','pieceScale','highlight','texture','speed'])$(k).value=draft[k];
 $('lightTile').value=colors[1];$('darkTile').value=colors[2];$('volLabel').textContent=draft.volume+'%';
 for(const b of document.querySelectorAll('[data-choice]'))b.setAttribute('aria-pressed',String(draft[b.dataset.choice]===b.dataset.value));
 for(const b of $('cueGrid').children)b.disabled=!draft.gameSound;
}
function update(k,v){draft[k]=v;applyStudio();}
for(const [id,[name,light,dark]] of Object.entries(palettes)){
 const b=button($('paletteGrid'),name,()=>update('boardPalette',id));b.dataset.choice='boardPalette';b.dataset.value=id;
 b.style.setProperty('--a',light);b.style.setProperty('--b',dark);
}
for(const [id,name] of Object.entries(sets)){
 const b=button($('pieceGrid'),name,()=>update('pieceSet',id));b.dataset.choice='pieceSet';b.dataset.value=id;
 const art=pieceArt('n','w');b.prepend(art);
}
for(const name of ['Boards','Pieces','Sound','Display']){
 const b=button($('studioTabs'),name,()=>{for(const panel of document.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==name;
 for(const tab of $('studioTabs').children)tab.setAttribute('aria-pressed',String(tab===b));});
 b.setAttribute('aria-pressed',String(name==='Boards'));
}
for(const [key,label] of Object.entries({move:'Move',capture:'Capture',castle:'Castle',check:'Check',promotion:'Promotion',low:'Low time',mate:'Checkmate',loss:'Loss',draw:'Draw',finish:'Game end'}))button($('cueGrid'),'▷ '+label,()=>{unlockAudio();chessCue(key);});
for(const k of switches)$(k).onchange=()=>update(k,$(k).checked);
for(const k of ['soundSet','pieceScale','texture','speed','highlight'])$(k).onchange=()=>update(k,$(k).value);
$('volume').oninput=()=>update('volume',Number($('volume').value));
for(const k of ['lightTile','darkTile'])$(k).oninput=()=>{draft.lightTile=$('lightTile').value;draft.darkTile=$('darkTile').value;update('boardPalette','custom');};
function resetPosition(){preview=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Nf6'])preview.move(m);chosen=null;renderPreview();}
function renderPreview(){
 const panel=$('studioBoard'),last=preview.history({verbose:true}).at(-1),legal=chosen?preview.moves({square:chosen,verbose:true}):[];
 panel.replaceChildren();
 for(let i=0;i<64;i++){
  const row=Math.floor(i/8),col=i%8,file=files[turned?7-col:col],rank=turned?row+1:8-row,sq=file+rank,p=preview.get(sq);
  const b=button(panel,'',()=>{
   const move=legal.find(m=>m.to===sq);
   if(move){const played=preview.move({...move,promotion:'q'});chosen=null;moveCue(played.san);if(played.san.includes('#'))chessCue('mate');}
   else chosen=chosen!==sq&&p?.color===preview.turn()?sq:null;
   renderPreview();if(move)glide(move,panel);
  });
  b.dataset.square=sq;
  b.className=['sq',(row+col)%2?'deep':'',sq===chosen?'selected':'',p?.type==='k'&&p.color===preview.turn()&&preview.in_check()?'checkedKing':'',legal.some(m=>m.to===sq)?'target':'',p?'occupied':'',[last?.from,last?.to].includes(sq)?'last':''].join(' ');
  b.setAttribute('aria-label',sq+(p?' '+(p.color==='w'?'white ':'black ')+labels[p.type]:' empty'));
  if(p)b.append(pieceArt(p.type,p.color));
  for(const [yes,cls,text] of [[row===7,'file',file],[col===0,'rank',rank]])if(yes){const tag=document.createElement('small');tag.className=cls;tag.textContent=text;b.append(tag);}
 }
 $('previewStatus').textContent=preview.game_over()?(preview.in_checkmate()?'Checkmate':'Draw'):(preview.turn()==='w'?'White':'Black')+' to move';
}
$('preferences').onclick=()=>{draft={...saved};applyStudio();turned=false;resetPosition();$('boardPrefs').showModal();};
$('flipPreview').onclick=()=>{turned=!turned;renderPreview();};
$('resetPreview').onclick=resetPosition;
$('cancelPrefs').onclick=$('studioClose').onclick=()=>$('boardPrefs').close();
$('savePrefs').onclick=()=>{saved={...draft};try{localStorage.setItem('rival64-board-prefs',JSON.stringify(saved));}catch{}$('boardPrefs').close();};
$('boardPrefs').addEventListener('close',()=>{draft={...saved};applyStudio();});
applyStudio();
