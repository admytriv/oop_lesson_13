const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createRegistry } = require('../dist/cli/application');
const { JsonRepository } = require('../dist/data/repository');
const { MemoryStorage } = require('../dist/infra/memory-storage');
const { Displayer, CharacterDto, TextDto } = require('../dist/infra/display');
const { FileStorage } = require('../infra/file-storage.cjs');
const { Warrior, Item } = require('../dist/game');
const { Paragraph } = require('../dist/text');
const { CharacterSession } = require('../dist/cli/commands/characters');
const { TextSession, defaultTextNodes } = require('../dist/cli/commands/text');
async function run(reg, cmd, ...answers) {
    const logs = []; await reg.execute(cmd,{log:m=>logs.push(m),ask:async()=>{assert.ok(answers.length);return answers.shift();}}); return logs.join('\n');
}
const repository = () => new JsonRepository(new MemoryStorage(), ()=>'2026-01-01T00:00:00.000Z');
test('repository isolates modes, lists metadata, overwrites and deletes by name', () => {
    const r = repository(); r.save('text','same',{v:1});r.save('chars','same',{v:2});r.save('text','same',{v:3});
    assert.deepEqual(r.load('text','same'),{v:3});assert.deepEqual(r.load('chars','same'),{v:2});
    assert.deepEqual(r.list('text'),[{mode:'text',name:'same',modified:'2026-01-01T00:00:00.000Z'}]);
    r.remove('text','same');assert.throws(()=>r.load('text','same'),/not found/i);assert.equal(r.list('chars').length,1);
});
test('text round trip preserves nested tree, all leaf types, current path and ID counter', async () => {
    const repo=repository(), r=createRegistry('text',repo);
    await run(r,'add container heading','Top');await run(r,'add leaf paragraph','Hello');await run(r,'add container heading','Inner');
    await run(r,'add leaf link','Link','https://example.com');await run(r,'add leaf image','pic.png','Alt');
    await run(r,'add leaf paragraph','removed');await run(r,'rm t7','yes');
    const expected=await run(r,'print --whole --id'), plain=await run(r,'print --whole');await run(r,'save "my document"');
    const restored=createRegistry('text',repo);await run(restored,'load "my document"');
    assert.equal(await run(restored,'print --whole --id'),expected);assert.equal(await run(restored,'print --whole'),plain);
    assert.equal(await run(restored,'pwd'),'/Top/Inner');assert.match(await run(restored,'add leaf paragraph','new'),/t8/);
    await run(restored,'cd --id t2');assert.equal(await run(restored,'pwd'),'/Top');
});
test('character round trip preserves shared references, bonuses, abilities, aliases, HP and turns', async () => {
    const repo=repository(), r=createRegistry('chars',repo);
    await run(r,'create char','Aster','warrior');await run(r,'create char','Luna','healer');
    await run(r,'create ability','Renew','heal','12');await run(r,'create item','Charm','5','2','5','a3');
    await run(r,'add --char_id c1 --id i1');await run(r,'add --char_id c2 --id a3 --ability_id renew');
    await run(r,'act attack c1 c2');await run(r,'save game');
    const restored=createRegistry('chars',repo);await run(restored,'load game');
    for (const cmd of ['ls char --id c1','ls char --id c2','ls item --id i1','ls ability --id a3']) assert.equal(await run(restored,cmd),await run(r,cmd));
    assert.equal(await run(restored,'act ability c2 c2 --id renew'),await run(r,'act ability c2 c2 --id renew'));
    assert.equal(await run(restored,'act ability c1 c2 --id a1'),await run(r,'act ability c1 c2 --id a1'));
    assert.match(await run(restored,'create char','Next','warrior'),/c3/);assert.match(await run(restored,'ls ability'),/a4.*Power Strike/);
});
test('inactive and guarding character state restores without replaying actions', () => {
    const a=new Warrior('A'); const b=new Warrior('B');a.defend();b.restore(a.snapshot(),[],a.abilities);
    assert.equal(a.receiveAttack(20),b.receiveAttack(20)); a.receiveAttack(1000);b.restore(a.snapshot(),[],a.abilities);assert.equal(b.isActive,false);
});
test('invalid document load is atomic and preserves the active session', async () => {
    const repo=repository(),r=createRegistry('text',repo);await run(r,'add container heading','Keep');await run(r,'save good');
    const bad=repo.load('text','good');bad.root.children[0].id=bad.root.id;repo.save('text','bad',bad);
    await assert.rejects(run(r,'load bad'),/Duplicate/);assert.equal(await run(r,'pwd'),'/Keep');
});
test('invalid game references do not replace existing state', async () => {
    const repo=repository(),r=createRegistry('chars',repo);await run(r,'create char','Keep','warrior');await run(r,'save good');
    const bad=repo.load('chars','good');bad.characters[0].abilityIds=['a99'];repo.save('chars','bad',bad);
    await assert.rejects(run(r,'load bad'),/Unknown saved ID/);assert.match(await run(r,'ls char'),/Keep/);
});
test('corrupt or unsupported repository is not silently overwritten', () => {
    const store=new MemoryStorage(),repo=new JsonRepository(store);
    for (const raw of ['{bad','{"version":2,"saves":[]}']) {store.write(raw);assert.throws(()=>repo.save('text','x',{}));assert.equal(store.read(),raw);}
});
test('DTOs are snapshots and output is replaceable', () => {
    const a=new Warrior('A'), dto=new CharacterDto(a), messages=[];a.equip(new Item('Bonus',{maxHealth:10}));
    const display=new Displayer(m=>messages.push(m));display.display(dto);display.display(new TextDto(new Paragraph('hello')));display.display('raw');
    assert.deepEqual(messages,['A: HP 100/100, armor 8, attack 20','hello','raw']);
});
test('CLI saves and reloads across real Node processes in both modes', () => {
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'oop5-'));const file=path.join(dir,'nested','saves.json');
    try {
        const launch=(mode,input)=>{const r=spawnSync(process.execPath,['cli.cjs',`--${mode}`],{input,encoding:'utf8',env:{...process.env,OOP_SAVE_FILE:file}});assert.equal(r.status,0,r.stderr);assert.doesNotMatch(r.stdout,/Error:/);return r.stdout;};
        assert.match(launch('text','add container heading\nTop\nadd leaf paragraph\nHello\nsave demo\nexit\n'),/Saved: demo/);
        assert.match(launch('chars','create char\nLuna\nhealer\nsave demo\nexit\n'),/Saved: demo/);
        assert.match(launch('text','load demo\npwd\nprint --whole\nexit\n'),/Hello/);
        assert.match(launch('chars','load demo\nls char\nexit\n'),/Luna: HP 85\/85/);
        const stored=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(stored.saves.length,2);assert.equal(fs.readdirSync(path.dirname(file)).length,1);
    } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('delete-save requires confirmation and saves lists only active mode', async () => {
    const repo=repository(),r=createRegistry('text',repo);await run(r,'save test');repo.save('chars','other',{});
    assert.doesNotMatch(await run(r,'saves'),/other/);assert.equal(await run(r,'delete-save test','no'),'Cancelled.');
    await run(r,'delete-save test','yes');assert.equal(await run(r,'saves'),'(empty)');
});
test('custom unsupported text nodes fail explicitly rather than lose data', async () => {
    class Custom extends Paragraph {render(){return 'custom';}}
    const nodes=defaultTextNodes();nodes.register('leaf','custom',async()=>({name:'custom',node:new Custom('x')}));
    const s=new TextSession(nodes);await s.add('leaf','custom',{log(){}});assert.throws(()=>s.snapshot(),/Unsupported/);
});
