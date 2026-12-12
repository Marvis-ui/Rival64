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

test('native online seats submit legal moves, wait for confirmation and restore offline history',()=>{
 const {tap}=board();
 const room={id:'r',phase:'playing',color:'w',turn:'w',moves:[],clocks:{w:300000,b:300000}};
 tap({room});tap(52);const result=tap(36);
 assert.equal(result.submit.from,'e2');assert.equal(result.submit.to,'e4');assert.equal(result.submit.ply,0);
 assert.deepEqual(result.history,[]);
 room.moves=['e4'];room.turn='b';assert.deepEqual(tap({room}).history,['e4']);
 tap(12);assert.equal(tap(28).submit,null);
 assert.deepEqual(tap({restore:['d4','d5']}).history,['d4','d5']);
});

test('native matchmaking distinguishes searches and shows the signed rating change',()=>{
 const {tap}=board();
 const room={id:'match',phase:'waiting',queue:true,color:'b',turn:'w',moves:[],clocks:{w:300000,b:300000}};
 assert.match(tap({room}).status,/Finding opponent/);
 Object.assign(room,{phase:'finished',result:'Black wins by resignation',rating:{delta:-9}});
 assert.match(tap({room}).status,/\+9 rating/);
});