import type { Ability } from '../ability';
import type { Character } from '../character';
import type { AbilityDefinition } from '../../core/models';

/** Strategy: each effect owns its algorithm, independently of the ability context. */
export interface AbilityStrategy {
    execute(actor: Character, target: Character): string;
}

export class PowerStrikeStrategy implements AbilityStrategy {
    public execute(actor: Character, target: Character): string {
        return `${actor.name} uses Power Strike: ${target.receiveAttack(actor.stats.attack + 8)} game damage.`;
    }
}

export class RestorationStrategy implements AbilityStrategy {
    public execute(actor: Character, target: Character): string {
        return `${actor.name} uses Restoration on ${target.name}: +${target.heal(25)} HP.`;
    }
}

export class FixedHealStrategy implements AbilityStrategy {
    public constructor(private readonly name: string, private readonly amount: number) {}
    public execute(actor: Character, target: Character): string {
        return `${actor.name} uses ${this.name} on ${target.name}: ${target.heal(this.amount)} game HP restored.`;
    }
}

export class FixedAttackStrategy implements AbilityStrategy {
    public constructor(private readonly name: string, private readonly amount: number) {}
    public execute(actor: Character, target: Character): string {
        return `${actor.name} uses ${this.name} on ${target.name}: ${target.receiveAttack(this.amount)} game damage.`;
    }
}

/** Context: delegates to an injected strategy, not to an effect-specific branch. */
export class StrategicAbility implements Ability {
    readonly #strategy: AbilityStrategy;

    public constructor(public readonly name: string, strategy: AbilityStrategy) {
        this.#strategy = strategy;
    }

    // Like the former closure, use remains callable even when passed as a callback.
    public readonly use = (actor: Character, target: Character): string => {
        return this.#strategy.execute(actor, target);
    };
}

/** Selection is confined to object creation; execution has no type switch. */
export function strategyFor(definition: AbilityDefinition): AbilityStrategy {
    switch (definition.kind) {
        case 'power-strike': return new PowerStrikeStrategy();
        case 'restoration': return new RestorationStrategy();
        case 'heal': return new FixedHealStrategy(definition.name, definition.amount);
        case 'attack': return new FixedAttackStrategy(definition.name, definition.amount);
    }
}
