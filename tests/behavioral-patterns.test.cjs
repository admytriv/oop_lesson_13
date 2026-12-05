const test = require('node:test');
const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { Game, Warrior, Healer } = require('../dist/game');
const { createAbility, describeAbility } = require('../dist/game/ability-definition');
const { StrategicAbility, PowerStrikeStrategy, RestorationStrategy, FixedHealStrategy, FixedAttackStrategy, strategyFor } = require('../dist/game/patterns/ability-strategy');
const { BoundCommand } = require('../dist/cli/patterns/bound-command');
const { CommandRegistry } = require('../dist/cli/command');
const { createRegistry } = require('../dist/cli/application');
const { CharacterSession } = require('../dist/cli/commands/characters');
const { TextSession } = require('../dist/cli/commands/text');
const { TextFactory, TextTree, Paragraph, HtmlTextFactory, convertDocument } = require('../dist/text');
const { JsonRepository } = require('../dist/data/repository');
const { MemoryStorage } = require('../dist/infra/memory-storage');

function exampleTree() {
    return new TextFactory('Doc').addHeading('A').addParagraph('First').addHeading('Nested').addLink('Ref', '/ref').up().up().addImage('/i.png', 'Picture').build();
}

// Strategy: test the context independently from concrete algorithms.
test('Strategy delegates to an injected algorithm with the original objects', () => {
    // Arrange
    const actor = new Warrior('A'), target = new Healer('B');
    const execute = mock.fn(() => 'custom result');
    const ability = new StrategicAbility('Custom', { execute });
    // Act
    const result = ability.use(actor, target);
    // Assert
    assert.equal(result, 'custom result');
    assert.equal(execute.mock.callCount(), 1);
    assert.deepEqual(execute.mock.calls[0].arguments, [actor, target]);
});

test('Strategy retains the callable ability and hides its implementation from JSON', () => {
    const ability = createAbility({kind:'heal',name:'Renew',amount:5});
    const target = new Warrior('A'); target.receiveAttack(18);
    const use = ability.use;
    assert.equal(use(target,target),'A uses Renew on A: 5 game HP restored.');
    assert.equal(JSON.stringify(ability),'{"name":"Renew"}');
});

test('Strategy selects each concrete algorithm at construction', () => {
    const cases = [
        [{kind:'power-strike',name:'Power Strike'}, PowerStrikeStrategy],
        [{kind:'restoration',name:'Restoration'}, RestorationStrategy],
        [{kind:'heal',name:'Renew',amount:9}, FixedHealStrategy],
        [{kind:'attack',name:'Hit',amount:12}, FixedAttackStrategy],
    ];
    for (const [definition, expected] of cases) {
        assert.ok(strategyFor(definition) instanceof expected);
        assert.deepEqual(describeAbility(createAbility(definition)), definition);
    }
});

test('Strategy retains all four original results and turn semantics', () => {
    // Arrange
    const a = new Warrior('A'), b = new Healer('B'), game = new Game([a,b]);
    a.learnAbility(createAbility({kind:'attack',name:'Hit',amount:12}));
    a.learnAbility(createAbility({kind:'heal',name:'Renew',amount:9}));
    // Act / Assert: fictitious game arithmetic, not external mechanics.
    assert.equal(game.useAbility(a,'Power Strike',b), 'A uses Power Strike: 25 game damage.');
    assert.equal(game.useAbility(a,'Hit',b), 'A uses Hit on B: 9 game damage.');
    assert.equal(game.useAbility(a,'Renew',b), 'A uses Renew on B: 9 game HP restored.');
    assert.equal(game.useAbility(b,'Restoration',b), 'B uses Restoration on B: +25 HP.');
    assert.equal(b.health,85);
    assert.equal(game.turn,4);
});

// Command: preparation must not perform the action.
test('Command encapsulates parameters and can execute later', async () => {
    // Arrange
    const reg = new CommandRegistry(), handler = mock.fn(async (r, io) => io.log(r.args[0]));
    const io = { ask: async () => '', log: mock.fn() };
    reg.register('echo','echo <value>',handler,[],['id']);
    // Act
    const first = reg.prepare('echo "first value" --id 7',io);
    const second = reg.prepare('echo second --id 8',io);
    assert.ok(first instanceof BoundCommand);
    assert.equal(handler.mock.callCount(),0);
    await second.execute(); await first.execute();
    // Assert
    assert.deepEqual(io.log.mock.calls.map(c=>c.arguments[0]),['second','first value']);
    assert.equal(handler.mock.calls[1].arguments[0].options.get('id'),'7');
});

test('Command preparation validates before execution and propagates errors', async () => {
    const reg = new CommandRegistry(), handler = mock.fn(async () => { throw new Error('receiver failed'); });
    const io = { ask: async () => '', log() {} };
    reg.register('run','run',handler);
    assert.equal(reg.prepare('   ',io),undefined);
    assert.throws(()=>reg.prepare('run --bad x',io),/Unknown option/);
    assert.equal(handler.mock.callCount(),0);
    await assert.rejects(reg.execute('run',io),/receiver failed/);
    assert.equal(handler.mock.callCount(),1);
});

// Visitor: double dispatch works even with inherited HTML products.
test('Visitor dispatches all node types without a type switch in the caller', () => {
    // Arrange
    const visitor = {
        visitRoot: node => ['root',node.title], visitHeading: node => ['heading',node.title],
        visitParagraph: node => ['paragraph',node.render()], visitLink: () => ['link'], visitImage: () => ['image'],
    };
    const root = exampleTree();
    // Act
    const results = [...new TextTree(root)].map(({node})=>node.accept(visitor));
    // Assert
    assert.deepEqual(results,[['root','Doc'],['heading','A'],['paragraph','First'],['heading','Nested'],['link'],['image']]);
    assert.deepEqual(new HtmlTextFactory().createHeading('HTML',1).accept(visitor),['heading','HTML']);
});

test('Visitor conversion preserves source order and creates independent nodes', () => {
    const root = exampleTree(), original = root.render();
    const converted = convertDocument(root,new HtmlTextFactory());
    assert.match(converted.render(), /<h1>A<\/h1>\n<p>First<\/p>[\s\S]*<h2>Nested<\/h2>[\s\S]*<img/);
    assert.equal(root.render(),original);
    assert.notEqual(converted.children[0],root.children[0]);
    converted.remove(0);
    assert.equal(root.render(),original);
});

// Iterator: pre-order, ancestor data, independent and reusable cursor.
test('Iterator exposes depth and ancestors in deterministic pre-order', () => {
    const root = exampleTree();
    const entries = [...new TextTree(root)];
    assert.deepEqual(entries.map(x=>[x.node.constructor.name,x.depth]), [['Text',0],['Heading',1],['Paragraph',2],['Heading',2],['Link',3],['Image',1]]);
    assert.deepEqual(entries[4].ancestors.map(x=>x.title),['Doc','A','Nested']);
    assert.equal(root.tableOfContents(),'A\n  Nested');
});

test('Iterator supports independent cursors, repeated traversal and early termination', () => {
    const root = exampleTree(), tree = new TextTree(root);
    const a = tree[Symbol.iterator](), b = tree[Symbol.iterator]();
    assert.equal(a.next().value.node,root); assert.equal(a.next().value.node,root.children[0]);
    assert.equal(b.next().value.node,root);
    a.return();
    assert.equal(b.next().value.node,root.children[0]);
    assert.equal([...tree].length,6);
    assert.equal([...tree].length,6);
    assert.deepEqual([...new TextTree(new Paragraph('Leaf'))].map(x=>x.depth),[0]);
});

test('Iterator supports CLI paths and subtree output with the same identifiers', async () => {
    const session = new TextSession(); const io = text => ({ask: async()=>text, log(){}});
    await session.add('container','heading',io('A'));
    await session.add('leaf','paragraph',io('First'));
    await session.add('container','heading',io('Nested'));
    await session.add('leaf','paragraph',io('Second'));
    session.cd(undefined,'t4');
    assert.equal(session.pwd(),'/A/Nested');
    assert.equal(session.print(false,true),'[t4] Nested\n  [t5] Second');
    assert.equal(session.print(true,true),'[t1] root\n  [t2] A\n    [t3] First\n    [t4] Nested\n      [t5] Second');
    assert.throws(()=>session.cd(undefined,'t3'),/Container not found/);
    assert.equal(session.pwd(),'/A/Nested');
});

test('Integration: Command, Strategy and persistence retain game and report after reload', async () => {
    const repo = new JsonRepository(new MemoryStorage());
    const reg = createRegistry('chars',repo);
    const output = []; const io = answers => ({ask: async()=>answers.shift() ?? '', log:s=>output.push(s)});
    await reg.execute('create char',io(['A','warrior']));
    await reg.execute('create char',io(['B','healer']));
    await reg.execute('act ability c1 c2 --id a1',io([]));
    await reg.execute('save sample',io([]));
    const before = repo.load('chars','sample');
    assert.equal(before.turns,1);
    const session = new CharacterSession(); session.restore(before);
    assert.match(session.report('c2'),/HP: 60\/85/);
    const reg2 = createRegistry('chars',repo);
    await reg2.execute('load sample',io([]));
    await reg2.execute('save copy',io([]));
    assert.deepEqual(repo.load('chars','copy'),before);
});
