// Offline rules shared by native views. Only square indices and promotion choices enter here.
var game=new Chess(),selected=null,pending=null,flipped=false;
function square(i){return 'abcdefgh'[i%8]+(8-Math.floor(i/8));}
var room=null;
function nativeMove(action){
 let submit=null;
 if(action&&typeof action==='object'){
  const old=room;room=action.room||null;
  if(!old||old.id!==room?.id)flipped=room?.color==='b';
  const moves=room?.moves||action.restore||[];
  if(!old||!room||JSON.stringify(game.history())!==JSON.stringify(moves)){
   game=new Chess(room?.startFen||undefined);for(const san of moves)game.move(san);selected=pending=null;
  }
  action=null;
 }
 if(room&&action!=='flip'&&action!=='cancel'&&(room.phase!=='playing'||room.color!==game.turn()||['undo','new'].includes(action)))action=null;
 const before=game.history().length;
 if(action==='new'){game.reset();selected=pending=null;}
 else if(action==='flip')flipped=!flipped;
 else if(action==='undo'){game.undo();selected=pending=null;}
 else if(action==='cancel')selected=pending=null;
 else if(pending&&['q','r','b','n'].includes(action)){game.move({...pending,promotion:action});selected=pending=null;}
 else if(!pending&&!game.game_over()&&Number.isInteger(action)&&action>=0&&action<64){
  const to=square(flipped?63-action:action),p=game.get(to);
  const move=selected&&game.moves({square:selected,verbose:true}).find(m=>m.to===to);
  if(move){if(move.promotion)pending={from:selected,to};else{game.move(move);selected=null;}}
  else selected=p?.color===game.turn()&&selected!==to?to:null;
 }
 if(room&&game.history().length>before){
  const m=game.undo();submit={from:m.from,to:m.to,promotion:m.promotion||'q',ply:before};selected=pending=null;
 }
 const targets=selected?game.moves({square:selected,verbose:true}).map(m=>m.to):[];
 const side=game.turn()==='w'?'White':'Black';
 const clock=ms=>Math.floor(Math.ceil(ms/1000)/60)+':'+String(Math.ceil(ms/1000)%60).padStart(2,'0');
 const label=room?(room.result||(room.phase==='waiting'?(room.queue?'Finding opponent':'Waiting for friend'):room.color===room.turn?'Your move':'Opponent to move'))+' · White '+clock(room.clocks.w)+' · Black '+clock(room.clocks.b):null;
 const delta=room?.rating?.delta;
 const points=Number.isFinite(delta)?delta*(room.color==='w'?1:-1):null;
 const change=points===null?'':' · '+(points>0?'+':'')+points+' rating';
 return JSON.stringify({submit,history:game.history(),status:label?label+change:game.in_checkmate()?(side==='White'?'Black':'White')+' wins by checkmate':game.game_over()?'Draw':side+' to move'+(game.in_check()?' · Check':''),promotion:!!pending,
 cells:Array.from({length:64},(_,i)=>{const s=square(flipped?63-i:i),p=game.get(s);
 return {square:s,piece:p?(p.color==='w'?'♙♘♗♖♕♔':'♟♞♝♜♛♚')['pnbrqk'.indexOf(p.type)]:'',active:s===selected,target:targets.includes(s)};})});
}