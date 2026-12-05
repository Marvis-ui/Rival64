import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {Chess} from '../lib/rules.mjs';
const source=readFileSync(new URL('../public/battles.js',import.meta.url),'utf8');
const {courses,lessonWhy}=vm.runInNewContext(source.slice(source.indexOf('const courses='),source.indexOf('function openingLab'))+';({courses,lessonWhy})',{Chess});
for(const [name,line,,,fen] of courses)test(name,()=>{
 const c=new Chess(fen||undefined);
 for(const san of line.split(' ')){assert.ok(lessonWhy(c,san));assert.ok(c.move(san),san);}
 if(!fen)assert.ok(c.history().length>=12&&c.history().length%2===0);
 if(line.endsWith('#'))assert.ok(c.in_checkmate());
});

test('both colors can finish every opening and continue from the final position',async()=>{
 for(const [i,[,line,,,fen]] of courses.entries())for(const side of fen?['w']:['w','b']){
  let play,board,buttons=[],continued;
  const node=()=>({style:{},replaceChildren(){},prepend(){},querySelectorAll:()=>[]});
  const ctx={Chess,show(){},hub:{},link(){},elem:node,panel:node,select:node,actions:node,
   window:{},learned(){},saveLearning(){},localStorage:{getItem(){},setItem(){}},setTimeout:fn=>fn(),
   mini:(el,c,cb)=>{board=c;play=cb;return ()=>{};},
   btn:(el,title,fn)=>buttons.push([title,fn]),coachBoard:c=>continued=c.fen()};
  vm.runInNewContext(source.slice(source.indexOf('const courses='),source.indexOf('function coachBoard'))+';study('+i+',"'+side+'","guide")',ctx);
  const moves=line.split(' ');
  while(board.history().length<moves.length){
   const n=board.history().length;assert.equal(board.turn(),side);
   await play(new Chess(board.fen()).move(moves[n]));assert.ok(board.history().length>n);
  }
  assert.ok(buttons.some(([title])=>title==='Test my memory'));
  if(!fen){buttons.find(([title])=>title==='Continue against coach')[1]();assert.equal(continued,board.fen());}
 }
});
