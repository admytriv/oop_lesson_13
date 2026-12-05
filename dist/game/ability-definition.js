"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAbility = createAbility;
exports.describeAbility = describeAbility;
const ability_strategy_1 = require("./patterns/ability-strategy");
const definitions = new WeakMap();
/** Rebuilds executable abilities from data; no functions are serialized. */
function createAbility(definition) {
    const d = Object.freeze({ ...definition });
    if (!d.name.trim())
        throw new Error('Ability name is required.');
    if ((d.kind === 'heal' || d.kind === 'attack') && (!Number.isSafeInteger(d.amount) || d.amount < 0))
        throw new Error('Invalid ability amount.');
    const ability = new ability_strategy_1.StrategicAbility(d.name, (0, ability_strategy_1.strategyFor)(d));
    definitions.set(ability, d);
    return ability;
}
function describeAbility(ability) {
    const d = definitions.get(ability);
    if (!d)
        throw new Error(`Ability ${ability.name} has no serializable definition.`);
    return { ...d };
}
