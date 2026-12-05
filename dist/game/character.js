"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Character = void 0;
const models_1 = require("../core/models");
const ability_book_1 = require("./ability-book");
/** Base class for all characters in a fictional turn-based game. */
class Character {
    name;
    state;
    equipment = [];
    baseStats;
    abilityBook;
    constructor(name, baseStats, abilities) {
        this.name = name;
        this.baseStats = Object.freeze({ ...baseStats });
        this.abilityBook = new ability_book_1.AbilityBook(abilities);
        this.state = { health: this.baseStats.maxHealth, guarding: false };
    }
    get stats() {
        return this.equipment.reduce((total, item) => ({
            maxHealth: total.maxHealth + (item.bonus.maxHealth ?? 0),
            armor: total.armor + (item.bonus.armor ?? 0),
            attack: total.attack + (item.bonus.attack ?? 0),
        }), { ...this.baseStats });
    }
    get health() {
        return this.state.health;
    }
    get isActive() {
        return this.state.health > 0;
    }
    get items() { return [...this.equipment]; }
    get abilities() { return this.abilityBook.all; }
    learnAbility(ability) {
        this.ensureActive();
        if (this.abilities.some(a => a.name === ability.name))
            throw new Error('Ability already learned.');
        this.abilityBook.add(ability);
    }
    /** Adds equipment and adjusts the health capacity if required. */
    equip(item) {
        this.ensureActive();
        if (this.equipment.some(current => current.name === item.name)) {
            throw new Error('Item already equipped.');
        }
        this.equipment.push(item);
        if (item.ability)
            this.abilityBook.add(item.ability);
        this.state.health += item.bonus.maxHealth ?? 0;
        return `${this.name} equips ${item.name}.`;
    }
    /** Performs an ordinary attack using the current attack statistic. */
    attack(target) {
        this.ensureActive();
        const amount = target.receiveAttack(this.stats.attack);
        return `${this.name} attacks ${target.name}: ${amount} game damage.`;
    }
    /** Reduces the next incoming attack by half after armor is applied. */
    defend() {
        this.ensureActive();
        this.state.guarding = true;
        return `${this.name} prepares a defense.`;
    }
    /** Restores health without exceeding the maximum. */
    heal(amount) {
        this.ensureActive();
        this.checkAmount(amount);
        const restored = Math.min(amount, this.stats.maxHealth - this.state.health);
        this.state.health += restored;
        return restored;
    }
    /** Updates game health using armor and the current defense state. */
    receiveAttack(power) {
        this.ensureActive();
        this.checkAmount(power);
        const remaining = Math.max(0, power - this.stats.armor);
        const damage = this.state.guarding ? Math.floor(remaining / 2) : remaining;
        this.state.guarding = false;
        const actual = Math.min(this.state.health, damage);
        this.state.health -= actual;
        return actual;
    }
    /** Looks up both character-specific and equipment-granted abilities. */
    useAbility(name, target = this) {
        this.ensureActive();
        return this.abilityBook.use(name, this, target);
    }
    snapshot() { return { ...this.state }; }
    /** Restores a complete validated state without replaying game actions. */
    restore(state, items, abilities) {
        const max = this.baseStats.maxHealth + items.reduce((sum, i) => sum + (i.bonus.maxHealth ?? 0), 0);
        if (!Number.isFinite(state.health) || state.health < 0 || state.health > max || typeof state.guarding !== 'boolean')
            throw new Error('Invalid character state.');
        if (new Set(items.map(i => i.name)).size !== items.length || items.some(i => i.ability && !abilities.includes(i.ability)))
            throw new Error('Invalid equipment state.');
        this.equipment.splice(0, this.equipment.length, ...items);
        this.abilityBook = new ability_book_1.AbilityBook(abilities);
        this.state = { ...state };
    }
    toString() { return (0, models_1.formatCharacterSummary)(this); }
    ensureActive() {
        if (!this.isActive)
            throw new Error(`${this.name} is inactive.`);
    }
    checkAmount(amount) {
        if (!Number.isFinite(amount) || amount < 0) {
            throw new RangeError('Amount must be finite and nonnegative.');
        }
    }
}
exports.Character = Character;
