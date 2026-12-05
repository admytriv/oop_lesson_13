const test = require('node:test');
const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { formatText } = require('../dist/core/text-format');
const { formatCharacterSummary } = require('../dist/core/models');
const { Warrior, Healer, Game, Item } = require('../dist/game');
const { createAbility, describeAbility } = require('../dist/game/ability-definition');
const { TextFactory, Heading, Paragraph, Text } = require('../dist/text');

for (const [name, model, body, children, expected] of [
    ['untitled root', {kind:'root'}, 'Body', true, 'Body'],
    ['empty titled root', {kind:'root',title:'Doc'}, '', false, '# Doc'],
    ['titled root', {kind:'root',title:'Doc'}, 'Body', true, '# Doc\n\nBody'],
    ['empty heading', {kind:'heading',title:'Section',level:2}, '', false, '## Section'],
    ['heading with body', {kind:'heading',title:'Section',level:2}, 'Body', true, '## Section\n\nBody'],
    ['empty paragraph', {kind:'paragraph',content:''}, '', false, ''],
    ['link', {kind:'link',content:'Label',url:'/a'}, '', false, '[Label](/a)'],
    ['image', {kind:'image',content:'Alt',source:'/b'}, '', false, '![Alt](/b)'],
]) test(`Core formatText: ${name}`, () => {
    // Arrange: model and expected string are table inputs.
    // Act
    const result = formatText(model, body, children);
    // Assert
    assert.equal(result, expected);
});

test('Core summary uses only public model data', () => {
    // Arrange
    const model = {name:'A',health:3,stats:{maxHealth:10,armor:1,attack:2}};
    // Act
    const result = formatCharacterSummary(model);
    // Assert
    assert.equal(result, 'A: HP 3/10, armor 1, attack 2');
});

test('Characters: armor fully absorbs a weak attack', () => {
    // Arrange
    const character = new Warrior('A');
    // Act
    const actual = character.receiveAttack(3);
    // Assert
    assert.equal(actual, 0); assert.equal(character.health, 100);
});

test('Characters: invalid numeric inputs leave state unchanged', () => {
    // Arrange
    const character = new Warrior('A');
    // Act / Assert
    for (const value of [NaN, Infinity, -1]) {
        assert.throws(() => character.receiveAttack(value), RangeError);
        assert.throws(() => character.heal(value), RangeError);
        assert.throws(() => new Item('Invalid',{attack:value}), RangeError);
    }
    assert.equal(character.health, 100);
});

test('Characters: ability delegates to supplied mock exactly once', () => {
    // Arrange
    const actor = new Warrior('A'), target = new Healer('B');
    const use = mock.fn(() => 'effect');
    actor.learnAbility({name:'Custom', use});
    // Act
    const result = actor.useAbility('Custom', target);
    // Assert
    assert.equal(result,'effect'); assert.equal(use.mock.callCount(),1);
    assert.deepEqual(use.mock.calls[0].arguments,[actor,target]);
});

test('Characters: duplicate learning and inactive actors are rejected', () => {
    // Arrange
    const actor = new Warrior('A'); const ability = {name:'Power Strike',use:mock.fn()};
    // Act / Assert
    assert.throws(() => actor.learnAbility(ability), /already learned/);
    actor.receiveAttack(1000);
    assert.throws(() => actor.learnAbility({name:'New',use:ability.use}), /inactive/);
    assert.throws(() => actor.equip(new Item('X')), /inactive/);
    assert.equal(ability.use.mock.callCount(),0);
});

test('Characters: failed ability does not increment the turn', () => {
    // Arrange
    const actor = new Warrior('A'); const use = mock.fn(() => { throw new Error('stub failure'); });
    actor.learnAbility({name:'Fail',use}); const game = new Game([actor], 2);
    // Act / Assert
    assert.throws(() => game.useAbility(actor,'Fail'), /stub failure/);
    assert.equal(game.turn,2); assert.equal(use.mock.callCount(),1);
});

test('Characters: game registers participant and heals through public API', () => {
    // Arrange
    const actor = new Warrior('A'), target = new Healer('B');
    const game = new Game([actor]); target.receiveAttack(23); game.register(target);
    // Act
    const result = game.heal(actor,target);
    // Assert
    assert.equal(result,'A heals B: +20 HP.'); assert.equal(target.health,85); assert.equal(game.turn,1);
});

test('Characters: declarative ability round trip is independent of input object', () => {
    // Arrange
    const def = {kind:'heal',name:'Renew',amount:5}; const ability = createAbility(def);
    const actor = new Warrior('A'); actor.receiveAttack(18); def.amount=99;
    // Act
    const saved = describeAbility(ability); createAbility(saved).use(actor,actor);
    // Assert
    assert.deepEqual(saved,{kind:'heal',name:'Renew',amount:5}); assert.equal(actor.health,95);
});

test('Characters: invalid or unsupported ability definitions fail explicitly', () => {
    // Arrange / Act / Assert
    assert.throws(() => createAbility({kind:'heal',name:' ',amount:1}), /name/);
    assert.throws(() => createAbility({kind:'attack',name:'X',amount:-1}), /amount/);
    assert.throws(() => describeAbility({name:'X',use(){}}), /serializable/);
});

test('Text: navigation rejects detached paths without changing current node', () => {
    // Arrange
    const factory = new TextFactory('Doc').addHeading('A'); const old = factory.current;
    // Act / Assert
    assert.throws(() => factory.navigate([factory.build(),new Heading('Detached')]), /Invalid document path/);
    assert.throws(() => factory.navigate([]), /Invalid document path/);
    assert.equal(factory.current,old);
});

test('Text: render uses each node contract once in order', () => {
    // Arrange
    const first = mock.fn(()=>'first'), second = mock.fn(()=>'second'); const root = new Text();
    root.add({render:first,toString:first}); root.add({render:second,toString:second});
    // Act
    const output = root.render();
    // Assert
    assert.equal(output,'first\n\nsecond'); assert.equal(first.mock.callCount(),1); assert.equal(second.mock.callCount(),1);
});

test('Text: path snapshots cannot mutate factory navigation', () => {
    // Arrange
    const factory = new TextFactory().addHeading('A').addParagraph('B');
    // Act
    factory.currentPath.pop();
    // Assert
    assert.equal(factory.current.title,'A'); assert.equal(factory.render(),'# A\n\nB');
});
