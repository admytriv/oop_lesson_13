const test = require('node:test');
const assert = require('node:assert/strict');
const { Game, Character, Warrior, Healer, Item } = require('../dist/game');

test('Game coordinates actions without changing their results', () => {
    const a = new Warrior('A');
    const b = new Healer('B');
    const game = new Game([a, b]);
    assert.equal(game.equip(a, new Item('Gear', { attack: 5 })), 'A equips Gear.');
    assert.equal(game.turn, 0);
    assert.equal(game.defend(b), 'B prepares a defense.');
    assert.equal(game.attack(a, b), 'A attacks B: 11 game damage.');
    assert.equal(game.useAbility(b, 'Restoration'), 'B uses Restoration on B: +11 HP.');
    assert.equal(game.turn, 3);
    assert.equal(b.health, 85);
});
test('Game rejects foreign participants and does not count failed actions', () => {
    const a = new Warrior('A');
    const b = new Healer('B');
    const roster = [a];
    const game = new Game(roster);
    roster.push(b);
    assert.throws(() => game.attack(a, b), /not a game participant/);
    assert.throws(() => game.useAbility(a, 'missing'), /Unknown ability/);
    assert.equal(game.turn, 0);
});
test('Stats and item bonuses cannot be modified through external references', () => {
    const a = new Warrior('A');
    const initial = a.stats;
    initial.attack = 999;
    assert.equal(a.stats.attack, 20);
    const bonus = { attack: 5 };
    const item = new Item('Gear', bonus);
    bonus.attack = 999;
    a.equip(item);
    assert.equal(a.stats.attack, 25);
    assert.equal(Object.isFrozen(item.bonus), true);
});
test('Character copies initial statistics and ability list; intrinsic ability wins', () => {
    const stats = { maxHealth: 10, armor: 0, attack: 2 };
    const abilities = [{ name: 'Action', use: () => 'original' }];
    class Example extends Character { constructor() { super('Example', stats, abilities); } }
    const a = new Example();
    stats.attack = 999;
    abilities.length = 0;
    a.equip(new Item('Gear', {}, { name: 'Action', use: () => 'item' }));
    assert.equal(a.stats.attack, 2);
    assert.equal(a.useAbility('Action'), 'original');
});
