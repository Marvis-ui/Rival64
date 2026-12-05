// Offline rules shared by native views. Only square indices and promotion choices enter here.
var game=new Chess(),selected=null,pending=null,flipped=false;
function square(i){return 'abcdefgh'[i%8]+(8-Math.floor(i/8));}
function nativeMove(action){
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
 const targets=selected?game.moves({square:selected,verbose:true}).map(m=>m.to):[];
 const side=game.turn()==='w'?'White':'Black';
 return JSON.stringify({status:game.in_checkmate()?(side==='White'?'Black':'White')+' wins by checkmate':game.game_over()?'Draw':side+' to move'+(game.in_check()?' · Check':''),promotion:!!pending,
 cells:Array.from({length:64},(_,i)=>{const s=square(flipped?63-i:i),p=game.get(s);
 return {square:s,piece:p?(p.color==='w'?'♙♘♗♖♕♔':'♟♞♝♜♛♚')['pnbrqk'.indexOf(p.type)]:'',active:s===selected,target:targets.includes(s)};})});
}