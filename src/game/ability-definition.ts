import type { AbilityDefinition } from '../core/models';
import type { Ability } from './ability';
import { StrategicAbility, strategyFor } from './patterns/ability-strategy';
const definitions = new WeakMap<Ability, AbilityDefinition>();
/** Rebuilds executable abilities from data; no functions are serialized. */
export function createAbility(definition: AbilityDefinition): Ability {
    const d = Object.freeze({ ...definition });
    if (!d.name.trim()) throw new Error('Ability name is required.');
    if ((d.kind === 'heal' || d.kind === 'attack') && (!Number.isSafeInteger(d.amount) || d.amount < 0)) throw new Error('Invalid ability amount.');
    const ability: Ability = new StrategicAbility(d.name, strategyFor(d));
    definitions.set(ability, d);
    return ability;
}
export function describeAbility(ability: Ability): AbilityDefinition {
    const d = definitions.get(ability);
    if (!d) throw new Error(`Ability ${ability.name} has no serializable definition.`);
    return { ...d };
}
