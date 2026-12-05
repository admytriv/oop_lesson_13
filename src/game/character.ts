import { formatCharacterSummary, type CharacterState } from '../core/models';
import type { Ability } from './ability';
import { AbilityBook } from './ability-book';
import { Item } from './item';
import type { Stats } from './stats';

/** Base class for all characters in a fictional turn-based game. */
export abstract class Character {
    private state: { -readonly [K in keyof CharacterState]: CharacterState[K] };
    private readonly equipment: Item[] = [];
    private readonly baseStats: Stats;
    private abilityBook: AbilityBook;

    protected constructor(
        public readonly name: string,
        baseStats: Stats,
        abilities: readonly Ability[],
    ) {
        this.baseStats = Object.freeze({ ...baseStats });
        this.abilityBook = new AbilityBook(abilities);
        this.state = { health: this.baseStats.maxHealth, guarding: false };
    }

    public get stats(): Stats {
        return this.equipment.reduce<Stats>((total, item) => ({
            maxHealth: total.maxHealth + (item.bonus.maxHealth ?? 0),
            armor: total.armor + (item.bonus.armor ?? 0),
            attack: total.attack + (item.bonus.attack ?? 0),
        }), { ...this.baseStats });
    }

    public get health(): number {
        return this.state.health;
    }

    public get isActive(): boolean {
        return this.state.health > 0;
    }

    public get items(): readonly Item[] { return [...this.equipment]; }

    public get abilities(): readonly Ability[] { return this.abilityBook.all; }

    public learnAbility(ability: Ability): void {
        this.ensureActive();
        if (this.abilities.some(a => a.name === ability.name)) throw new Error('Ability already learned.');
        this.abilityBook.add(ability);
    }

    /** Adds equipment and adjusts the health capacity if required. */
    public equip(item: Item): string {
        this.ensureActive();
        if (this.equipment.some(current => current.name === item.name)) {
            throw new Error('Item already equipped.');
        }
        this.equipment.push(item);
        if (item.ability) this.abilityBook.add(item.ability);
        this.state.health += item.bonus.maxHealth ?? 0;
        return `${this.name} equips ${item.name}.`;
    }

    /** Performs an ordinary attack using the current attack statistic. */
    public attack(target: Character): string {
        this.ensureActive();
        const amount = target.receiveAttack(this.stats.attack);
        return `${this.name} attacks ${target.name}: ${amount} game damage.`;
    }

    /** Reduces the next incoming attack by half after armor is applied. */
    public defend(): string {
        this.ensureActive();
        this.state.guarding = true;
        return `${this.name} prepares a defense.`;
    }

    /** Restores health without exceeding the maximum. */
    public heal(amount: number): number {
        this.ensureActive();
        this.checkAmount(amount);
        const restored = Math.min(amount, this.stats.maxHealth - this.state.health);
        this.state.health += restored;
        return restored;
    }

    /** Updates game health using armor and the current defense state. */
    public receiveAttack(power: number): number {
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
    public useAbility(name: string, target: Character = this): string {
        this.ensureActive();
        return this.abilityBook.use(name, this, target);
    }

    public snapshot(): CharacterState { return { ...this.state }; }

    /** Restores a complete validated state without replaying game actions. */
    public restore(state: CharacterState, items: readonly Item[], abilities: readonly Ability[]): void {
        const max = this.baseStats.maxHealth + items.reduce((sum, i) => sum + (i.bonus.maxHealth ?? 0), 0);
        if (!Number.isFinite(state.health) || state.health < 0 || state.health > max || typeof state.guarding !== 'boolean') throw new Error('Invalid character state.');
        if (new Set(items.map(i => i.name)).size !== items.length || items.some(i => i.ability && !abilities.includes(i.ability))) throw new Error('Invalid equipment state.');
        this.equipment.splice(0, this.equipment.length, ...items);
        this.abilityBook = new AbilityBook(abilities);
        this.state = { ...state };
    }

    public toString(): string { return formatCharacterSummary(this); }

    private ensureActive(): void {
        if (!this.isActive) throw new Error(`${this.name} is inactive.`);
    }

    private checkAmount(amount: number): void {
        if (!Number.isFinite(amount) || amount < 0) {
            throw new RangeError('Amount must be finite and nonnegative.');
        }
    }
}
