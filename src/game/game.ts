import type { Character } from './character';
import type { Item } from './item';

/** Coordinates participants and counts successful game actions. */
export class Game {
    private readonly participants: Set<Character>;
    private completedTurns = 0;

    public constructor(characters: readonly Character[], turns = 0) {
        if (!Number.isSafeInteger(turns) || turns < 0) throw new Error('Invalid turn count.');
        this.completedTurns = turns;
        this.participants = new Set(characters);
    }

    public register(character: Character): void { this.participants.add(character); }

    public heal(actor: Character, target: Character): string {
        this.requireParticipant(actor);
        this.requireParticipant(target);
        if (!actor.isActive) throw new Error(`${actor.name} is inactive.`);
        return this.completeTurn(() => `${actor.name} heals ${target.name}: +${target.heal(actor.stats.attack)} HP.`);
    }

    public get turn(): number {
        return this.completedTurns;
    }

    public equip(actor: Character, item: Item): string {
        this.requireParticipant(actor);
        return actor.equip(item);
    }

    public defend(actor: Character): string {
        this.requireParticipant(actor);
        return this.completeTurn(() => actor.defend());
    }

    public attack(actor: Character, target: Character): string {
        this.requireParticipant(actor);
        this.requireParticipant(target);
        return this.completeTurn(() => actor.attack(target));
    }

    public useAbility(actor: Character, name: string, target: Character = actor): string {
        this.requireParticipant(actor);
        this.requireParticipant(target);
        return this.completeTurn(() => actor.useAbility(name, target));
    }

    private completeTurn(action: () => string): string {
        const result = action();
        this.completedTurns++;
        return result;
    }

    private requireParticipant(character: Character): void {
        if (!this.participants.has(character)) {
            throw new Error(`${character.name} is not a game participant.`);
        }
    }
}
