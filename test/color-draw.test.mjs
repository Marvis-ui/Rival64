import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {useLocalStore} from '../lib/store.mjs';
import {newRoom,roomAction} from '../lib/rooms.mjs';
test('strict colors, Auto, draw agreement and early abort',async()=>{
 useLocalStore(mkdtempSync(path.join(tmpdir(),'rival-colors-')));
 const find=preference=>newRoom({minutes:5,increment:0,queue:true,preference},null);
 const a=await find('b'),b=await find('b'),c=await find('auto');
 assert.notEqual(a.id,b.id);assert.equal(c.id,a.id);assert.equal(c.color,'w');
 const act=(seat,cmd,body={})=>roomAction(seat.id,cmd,body,seat.key,null);
 await act(a,'offerDraw');await assert.rejects(act(a,'acceptDraw'));
 await act(c,'declineDraw');await act(c,'move',{from:'e2',to:'e4',ply:0});
 await act(a,'move',{from:'e7',to:'e5',ply:1});await assert.rejects(act(a,'abort'));
 await act(c,'offerDraw');assert.equal((await act(a,'acceptDraw')).result,'Draw by agreement');
 await find('w');assert.equal((await act(b,'abort')).result,'Game aborted');
});