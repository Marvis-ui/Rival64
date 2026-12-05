import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function board(){
 const ctx=vm.createContext({});
 for(const file of ['public/chess.js','mobile/board.js'])vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),ctx);
 return {tap:x=>JSON.parse(ctx.nativeMove(x)),ctx};
}
test('native board validates taps, flips, mates and undoes',()=>{
 const {tap}=board();assert.equal(tap('flip').cells[0].square,'h1');tap('flip');
 tap(52);assert.equal(tap(28).cells[52].piece,'♙');
 for(const i of [53,45,12,28,54,38,3])tap(i);
 assert.equal(tap(39).status,'Black wins by checkmate');
 assert.match(tap('undo').status,/Black to move/);
});
test('native board supports underpromotion',()=>{
 const {tap,ctx}=board();ctx.game.load('7k/P7/8/8/8/8/8/6K1 w - - 0 1');
 tap(8);assert.ok(tap(0).promotion);assert.equal(tap('n').cells[0].piece,'♘');
});

test('style practice follows a previously played reply in a familiar position',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../public/chess.js',import.meta.url),'utf8'),ctx);
 const src=readFileSync(new URL('../public/battles.js',import.meta.url),'utf8');
 vm.runInContext(src.slice(src.indexOf('function styleMove'),src.indexOf('function coachBoard')),ctx);
 const c=new ctx.Chess();c.move('e4');
 const samples=[{fen:c.fen().split(' ').slice(0,4).join(' '),san:'c5',piece:'p',capture:false,check:false}];
 assert.equal(ctx.styleMove(c,samples).san,'c5');
});
