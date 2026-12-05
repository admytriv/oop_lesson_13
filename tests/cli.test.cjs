const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { CommandRegistry, tokenize, parse } = require('../dist/cli/command');
const { startupMode, createRegistry } = require('../dist/cli/application');
const { TextSession, defaultTextNodes, registerText } = require('../dist/cli/commands/text');
const { Leaf } = require('../dist/text');
function mock(...answers) {
    const logs = [];
    return { logs, log: msg => logs.push(msg), ask: async () => { assert.ok(answers.length, 'Missing answer'); return answers.shift(); } };
}
async function run(reg, command, ...answers) {
    const io = mock(...answers); await reg.execute(command, io); return io.logs.join('\n');
}
test('tokenization supports quotes, spaces, escapes and empty strings', () => {
    assert.deepEqual(tokenize('cd "/My section/Sub"'), ['cd', '/My section/Sub']);
    assert.deepEqual(tokenize('create "a\\\"b" \'\' x\\ y'), ['create','a"b','','x y']);
    assert.throws(() => tokenize('cd "broken'), /quotation/);
});
test('parser supports options in any order, flags, equals, short form, and --', () => {
    const r = parse(['act','--id=a1','attack','-f','x','--','--literal'], []);
    assert.deepEqual(r.args, ['attack','--literal']);
    assert.deepEqual([...r.options], [['id','a1'],['f','x']]);
    assert.equal(parse(['print','--whole'], ['whole']).options.get('whole'), true);
    assert.throws(() => parse(['cd','--id']), /Missing value/);
    assert.throws(() => parse(['cd','--id','x','--id','y']), /Duplicate/);
});
test('startup mode accepts either flag or no flag and rejects conflicts', () => {
    assert.equal(startupMode([]), undefined);
    assert.equal(startupMode(['--text']), 'text'); assert.equal(startupMode(['--chars']), 'chars');
    assert.throws(() => startupMode(['--text','--chars'])); assert.throws(() => startupMode(['unknown']));
});
test('command registration is extensible and rejects duplicate/unknown commands', async () => {
    const r = new CommandRegistry();
    r.register('echo','echo <value>',(req,io)=>io.log(req.args[0]));
    assert.equal(await run(r,'echo "hello world"'), 'hello world');
    assert.throws(() => r.register('echo','',()=>{}), /Duplicate/);
    await assert.rejects(run(r,'other'), /Unknown command/);
    await assert.rejects(run(r,'echo --bad value'), /Unknown option/);
});
test('text creates all node types and navigates by name, ID and relative path', async () => {
    const r = createRegistry('text');
    assert.equal(await run(r,'pwd'), '/');
    assert.match(await run(r,'add container heading','Top section'), /t2/);
    await run(r,'add leaf paragraph','Body');
    await run(r,'add container heading','Inner');
    await run(r,'add leaf link','Site','/site');
    await run(r,'add leaf image','/pic.png','Picture');
    assert.equal(await run(r,'pwd'), '/Top section/Inner');
    assert.match(await run(r,'print --id --whole'), /\[t6\] !\[Picture\]/);
    assert.match(await run(r,'print'), /## Inner/);
    await run(r,'cd /'); await run(r,'cd "/Top section/Inner"');
    await run(r,'up'); assert.equal(await run(r,'pwd'), '/Top section');
    await run(r,'cd --id t4'); assert.equal(await run(r,'pwd'), '/Top section/Inner');
    await run(r,'cd ../..'); assert.equal(await run(r,'pwd'), '/');
    await assert.rejects(run(r,'cd --id t3'), /Container not found/);
});
test('text deletion confirms, moves to parent, protects root and removes subtree IDs', async () => {
    const r = createRegistry('text');
    await run(r,'add container heading','Top'); await run(r,'add leaf paragraph','Body');
    assert.equal(await run(r,'rm t3','n'), 'Cancelled.'); assert.match(await run(r,'print'), /Body/);
    await run(r,'rm Body','y'); assert.doesNotMatch(await run(r,'print'), /Body/);
    await run(r,'add container heading','Inner'); await run(r,'rm','yes');
    assert.equal(await run(r,'pwd'), '/Top'); await assert.rejects(run(r,'cd --id t4'), /not found/);
    await run(r,'up'); await assert.rejects(run(r,'rm'), /root/);
    await run(r,'rm Top','так'); assert.equal(await run(r,'print --whole'), '');
});
test('new node types can be registered without modifying interpreter or factory', async () => {
    class Quote extends Leaf { render(){return `> ${this.content}`;} }
    const nodes = defaultTextNodes();
    nodes.register('leaf','quote',async io=>({name:'quote',node:new Quote(await io.ask('Quote:'))}));
    const r = new CommandRegistry(); registerText(r,new TextSession(nodes));
    await run(r,'add leaf quote','Test'); assert.equal(await run(r,'print'),'> Test');
});
test('characters create, equip, attack, heal, use ability by alias and list owners', async () => {
    const r = createRegistry('chars');
    await run(r,'create char','Aster','warrior'); await run(r,'create char','Luna','healer');
    assert.match(await run(r,'ls ability'), /a1.*Power Strike.*c1:Aster/);
    assert.match(await run(r,'create ability','Renew','heal','12'), /a3/);
    assert.match(await run(r,'create item','Charm','0','2','5','a3'), /i1/);
    await run(r,'add --char_id c1 --id i1');
    assert.match(await run(r,'ls item --id i1'), /equipped by: c1:Aster/);
    await run(r,'add --id a3 --char_id Luna --ability_id renew');
    assert.match(await run(r,'ls ability --id renew'), /c1:Aster, c2:Luna/);
    await run(r,'act attack Aster c2'); assert.match(await run(r,'ls char --id c2'), /HP 63\/85/);
    await run(r,'act ability Luna Luna --id renew'); assert.match(await run(r,'ls char --id Luna'), /HP 75\/85/);
    await run(r,'act heal c1 c2'); assert.match(await run(r,'ls char --id Luna'), /HP 85\/85/);
    assert.match(await run(r,'ls char --id c2'), /game turns: 3/);
    await assert.rejects(run(r,'add --char_id c2 --id a3'), /already learned/);
});
test('character IDs disambiguate duplicate names and unknown abilities are rejected', async () => {
    const r = createRegistry('chars');
    await run(r,'create char','Same','warrior'); await run(r,'create char','Same','healer');
    await assert.rejects(run(r,'ls char --id Same'), /ambiguous/);
    await assert.rejects(run(r,'act ability c1 c2 --id a2'), /Not found/);
    assert.match(await run(r,'act ability c1 c2 --id a1'), /Power Strike/);
    await run(r,'create ability','Extra','heal','1');
    await assert.rejects(run(r,'add --char_id c1 --id a3 --ability_id a99'), /invalid/);
});
test('real process supports startup selection, prompt, error recovery and EOF', () => {
    const res = spawnSync(process.execPath,['cli.cjs'], {input:'text\nunknown\npwd\nexit\n',encoding:'utf8'});
    assert.equal(res.status,0); assert.match(res.stdout,/Choose mode/); assert.match(res.stdout,/Unknown command/); assert.match(res.stdout,/> \//);
    const eof = spawnSync(process.execPath,['cli.cjs','--chars'], {input:'create char\n',encoding:'utf8'});
    assert.equal(eof.status,0);
});
