// Scharnagl numbering, with the orthodox starting array at 518.
function rank960(seed){
 if(!Number.isInteger(seed)||seed<0||seed>959)throw RangeError('Choose a position from 0 to 959.');
 const rank=Array(8).fill('');
 const open=()=>rank.flatMap((p,i)=>p?[]:[i]);
 rank[2*(seed%4)+1]='B';seed=Math.floor(seed/4);
 rank[2*(seed%4)]='B';seed=Math.floor(seed/4);
 rank[open()[seed%6]]='Q';seed=Math.floor(seed/6);
 const gaps=open();
 for(let i=0;i<4;i++)for(let j=i+1;j<5;j++)if(seed--===0)rank[gaps[i]]=rank[gaps[j]]='N';
 open().forEach((x,i)=>rank[x]='RKR'[i]);return rank.join('');
}
function game960(seed,position,Rules=Chess){
 const log=[];
 const rank=rank960(seed),files='abcdefgh';
 const board=new Rules(position||rank.toLowerCase()+'/pppppppp/8/8/8/8/PPPPPPPP/'+rank+' w - - 0 1');
 const rights=new Set(),counts=new Map();
 for(const r of ['1','8'])for(const i of [rank.indexOf('R'),rank.lastIndexOf('R')])rights.add(files[i]+r);
 function record(){
  const key=board.fen().split(' ').slice(0,4).join(' ')+[...rights].join('');
  counts.set(key,(counts.get(key)||0)+1);
 }
 record();
 function clear(side){for(const sq of rights)if(sq[1]===(side==='w'?'1':'8'))rights.delete(sq);}
 function play(input){
  const m=board.move(input);if(!m)return false;
  if(m.piece==='k')clear(m.color);
  log.push(m);rights.delete(m.from);rights.delete(m.to);record();return true;
 }
 function castle(short,apply=true){
  const side=board.turn(),r=side==='w'?'1':'8',sq=i=>files[i]+r;
  const k=rank.indexOf('K'),rook=short?rank.lastIndexOf('R'):rank.indexOf('R');
  const end=short?6:2,dest=short?5:3;
  if(!rights.has(sq(rook))||board.in_check())return false;
  const base=new Rules(board.fen()),king=base.remove(sq(k)),tower=base.remove(sq(rook));
  if(king?.type!=='k'||tower?.type!=='r'||king.color!==side||tower.color!==side)return false;
  for(let i=Math.min(k,rook,end,dest);i<=Math.max(k,rook,end,dest);i++)if(base.get(sq(i)))return false;
  for(let i=k+Math.sign(end-k);i!==end;i+=Math.sign(end-k)){
   base.put(king,sq(i));if(base.in_check())return false;base.remove(sq(i));
  }
  base.put(king,sq(end));base.put(tower,sq(dest));
  if(base.in_check())return false;
  if(apply){
   const parts=base.fen().split(' ');parts[1]=side==='w'?'b':'w';parts[3]='-';
   parts[4]=String(+parts[4]+1);if(side==='b')parts[5]=String(+parts[5]+1);
   log.push({color:side,piece:'k',san:short?'O-O':'O-O-O',from:sq(k),to:sq(end)});
   board.load(parts.join(' '));clear(side);record();
  }
  return true;
 }
 function result(){
  if(board.in_checkmate())return board.turn()==='w'?'Black wins':'White wins';
  if(board.insufficient_material()||Number(board.fen().split(' ')[4])>=100||[...counts.values()].includes(3)||(board.in_stalemate()&&!castle(true,false)&&!castle(false,false)))return 'Draw';
 }
 return {board,play,castle,result,log};
}
function replay960(seed,moves,Rules=Chess){
 const state=game960(seed,undefined,Rules);
 for(const san of moves){
  const valid=san==='O-O'||san==='O-O-O'?state.castle(san==='O-O'):state.play(san);
  if(!valid)throw Error('Invalid Chess960 move at ply '+(state.log.length+1));
 }
 state.board.history=options=>state.log.map(m=>options?.verbose?{...m}:m.san);
 return state;
}
globalThis.RivalReplay960=replay960;
function castleControls(state){
 const box=document.getElementById('castle960');
 box.hidden=!state||game.phase!=='playing'||game.turn!==game.color||review!==null;
 box.replaceChildren();if(box.hidden)return;
 for(const short of [false,true]){
  const button=document.createElement('button');
  button.textContent=short?'O-O · King to g':'O-O-O · King to c';
  button.disabled=!state.castle(short,false);
  button.onclick=()=>{selected=null;return action('move',{castle:short?'short':'long',ply:game.moves.length});};
  box.append(button);
 }
}
function chess960Page(seed=Math.floor(Math.random()*960)){
 show('Chess960');link(hub,'‹ Learn','/?tab=learn');
 const wrap=elem('div',null,hub,'spread'),left=panel('',wrap),right=panel('Pass and play · #'+seed,wrap);
 const game=game960(seed),msg=elem('h3','',right);msg.role='status';
 elem('p','Castle with the buttons below. The king finishes on c or g, and the rook on d or f.',right);
 const paint=mini(left,game.board,m=>{if(!game.result()&&game.play(m))update();});
 const castles=[false,true].map(short=>btn(right,short?'O-O · King to g':'O-O-O · King to c',()=>{
  if(!game.result()&&game.castle(short)){update();setTimeout(update,0);}
 }));
 function update(){
  const result=game.result();paint();
  msg.textContent=result||((game.board.turn()==='w'?'White':'Black')+' to move'+(game.board.in_check()?' · Check':''));
  castles.forEach((b,i)=>b.disabled=!!result||!game.castle(!!i,false));
 }
 update();btn(right,'Shuffle position',()=>chess960Page());btn(right,'Replay position',()=>chess960Page(seed));
}
