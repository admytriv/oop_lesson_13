const test=require('node:test'); const assert=require('node:assert/strict');
const {fixture}=require('./fixtures/remote.cjs');
const {GenshinClient}=require('../dist/infra/genshin-client');
const {CharacterSession}=require('../dist/cli/commands/characters');
const {createRegistry}=require('../dist/cli/application');
const {JsonRepository}=require('../dist/data/repository');
const {MemoryStorage}=require('../dist/infra/memory-storage');
function setup(){const f=fixture(); return {...f,client:new GenshinClient('https://example.test',f.fetcher),session:new CharacterSession()};}
test('remote lists and details use documented endpoints',async()=>{
 const {client,calls}=setup(); // Arrange
 const ids=await client.list('characters'); const profile=await client.character('amber'); const item=await client.weapon('favonius-warbow'); // Act
 assert.deepEqual(ids,['amber']); assert.equal(profile.talents.length,2); assert.equal(item.baseAttack,41); assert.deepEqual(calls,['/characters','/characters/amber','/weapons/favonius-warbow']); // Assert
});
test('HTTP failure and invalid IDs are rejected',async()=>{
 const {client,calls}=setup();
 await assert.rejects(client.character('../bad'),/Invalid/); await assert.rejects(client.character('missing'),/404/);
 assert.deepEqual(calls,['/characters/missing']);
});
test('import, equip, structured report and save roundtrip',async()=>{
 const {session,client}=setup();
 const c=session.importCharacter(await client.character('amber')); const i=session.importWeapon(await client.weapon('favonius-warbow')); session.add(c,i); const report=session.report(c); const data=JSON.parse(JSON.stringify(session.snapshot())); const restored=new CharacterSession(); restored.restore(data);
 assert.equal(c,'c1'); assert.equal(i,'i1'); assert.match(report,/# Amber/); assert.match(report,/Test talent/); assert.match(report,/Favonius Warbow/); assert.equal(restored.report(c),report);
});
test('commands use injected remote service and old persistence',async()=>{
 const {client}=setup(); const reg=createRegistry('chars',new JsonRepository(new MemoryStorage()),client); const logs=[]; const io={log:x=>logs.push(x),ask:async()=>{throw Error('Unexpected prompt');}};
 for(const line of ['remote-list char','remote-list weapon','import-char amber','import-weapon favonius-warbow --char_id c1','save first','load first','report c1']) await reg.execute(line,io);
 assert.match(logs.join('\n'),/amber/); assert.match(logs.at(-1),/Favonius Warbow/);
});

test('native fetch communicates with a real local HTTP server',async t=>{
 const {createServer}=require('./fixtures/remote-server.cjs'); const server=createServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); t.after(()=>new Promise(resolve=>server.close(resolve)));
 const client=new GenshinClient(`http://127.0.0.1:${server.address().port}`);
 assert.deepEqual(await client.list('weapons'),['favonius-warbow']); assert.equal((await client.character('amber')).name,'Amber');
 await assert.rejects(client.weapon('missing'),/404/);
});
test('malformed remote data is rejected before import',async()=>{
 const client=new GenshinClient('https://example.test',async()=>({ok:true,status:200,json:async()=>({name:'Test',rarity:0})}));
 await assert.rejects(client.character('test'),/rarity/);
});
test('network rejection propagates to the CLI without creating a character',async()=>{
 const client=new GenshinClient('https://example.test',async()=>{throw Error('Network failure');});
 const reg=createRegistry('chars',new JsonRepository(new MemoryStorage()),client); const logs=[];const io={log:x=>logs.push(x),ask:async()=>''};
 await assert.rejects(reg.execute('import-char test',io),/Network failure/); await reg.execute('ls char',io); assert.equal(logs.at(-1),'(empty)');
});
