const test = require('node:test');
const assert = require('node:assert/strict');
const { Text } = require('../dist/text/text');
const { Heading } = require('../dist/text/heading');
const { Paragraph } = require('../dist/text/paragraph');
const { Link } = require('../dist/text/link');
const { Image } = require('../dist/text/image');
const { Warrior } = require('../dist/game/warrior');
const { Healer } = require('../dist/game/healer');
const { Item } = require('../dist/game/item');

test('renders all four kinds of text elements', () => {
    const doc = new Text();
    [new Heading('Title'), new Paragraph('Body'), new Link('Link', '/a'),
        new Image('/b', 'Picture')].forEach(item => doc.add(item));
    assert.equal(String(doc), '# Title\n\nBody\n\n[Link](/a)\n\n![Picture](/b)');
});
test('contents includes only headings with indentation', () => {
    const doc = new Text();
    [new Heading('Top'), new Paragraph('Hidden'), new Heading('Child', 2),
        new Heading('Nested', 3)].forEach(item => doc.add(item));
    assert.equal(doc.tableOfContents(), 'Top\n  Child\n    Nested');
});
test('moves and removes elements', () => {
    const doc = new Text();
    ['a', 'b', 'c'].forEach(value => doc.add(new Paragraph(value)));
    doc.move(0, 2);
    assert.equal(String(doc), 'b\n\nc\n\na');
    assert.equal(String(doc.remove(1)), 'c');
    assert.equal(String(doc), 'b\n\na');
});
test('invalid indices and heading levels are rejected', () => {
    const doc = new Text();
    assert.throws(() => doc.remove(0), RangeError);
    doc.add(new Paragraph('a'));
    assert.throws(() => doc.move(0, 1), RangeError);
    assert.throws(() => new Heading('bad', 0), RangeError);
});
test('armor and one-use defense affect game health', () => {
    const warrior = new Warrior('A');
    const healer = new Healer('B');
    healer.defend();
    warrior.attack(healer);
    assert.equal(healer.health, 77);
    warrior.attack(healer);
    assert.equal(healer.health, 60);
});
test('healing is limited by maximum health', () => {
    const healer = new Healer('B');
    healer.receiveAttack(13);
    assert.equal(healer.heal(100), 10);
    assert.equal(healer.health, 85);
    assert.throws(() => healer.heal(-1), RangeError);
});
test('equipment modifies all statistics and prevents duplicates', () => {
    const warrior = new Warrior('A');
    const item = new Item('Gear', { maxHealth: 10, armor: 2, attack: 5 });
    warrior.equip(item);
    assert.deepEqual(warrior.stats, { maxHealth: 110, armor: 10, attack: 25 });
    assert.equal(warrior.health, 110);
    assert.throws(() => warrior.equip(item));
});
test('unique abilities and equipment-granted abilities work', () => {
    const warrior = new Warrior('A');
    const healer = new Healer('B');
    warrior.useAbility('Power Strike', healer);
    assert.equal(healer.health, 60);
    healer.useAbility('Restoration');
    assert.equal(healer.health, 85);
    warrior.receiveAttack(18);
    warrior.equip(new Item('Charm', {}, { name: 'Renew', use(actor) {
        return String(actor.heal(4));
    }}));
    assert.equal(warrior.useAbility('Renew'), '4');
    assert.equal(warrior.health, 94);
    assert.throws(() => healer.useAbility('Power Strike'));
});
test('zero health is bounded and inactive character cannot act', () => {
    const warrior = new Warrior('A');
    assert.equal(warrior.receiveAttack(1000), 100);
    assert.equal(warrior.health, 0);
    assert.equal(warrior.isActive, false);
    assert.throws(() => warrior.defend());
});
