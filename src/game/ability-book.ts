import type { Ability } from './ability';
import type { Character } from './character';

/** Encapsulates ability registration, lookup and execution. */
export class AbilityBook {
    private readonly abilities: Ability[];

    public constructor(initial: readonly Ability[]) {
        this.abilities = [...initial];
    }

    public get all(): readonly Ability[] { return [...this.abilities]; }

    public add(ability: Ability): void {
        this.abilities.push(ability);
    }

    public use(name: string, actor: Character, target: Character): string {
        const ability = this.abilities.find(candidate => candidate.name === name);
        if (!ability) throw new Error(`Unknown ability: ${name}`);
        return ability.use(actor, target);
    }
}
