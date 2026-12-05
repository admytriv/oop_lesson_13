"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StrategicAbility = exports.FixedAttackStrategy = exports.FixedHealStrategy = exports.RestorationStrategy = exports.PowerStrikeStrategy = void 0;
exports.strategyFor = strategyFor;
class PowerStrikeStrategy {
    execute(actor, target) {
        return `${actor.name} uses Power Strike: ${target.receiveAttack(actor.stats.attack + 8)} game damage.`;
    }
}
exports.PowerStrikeStrategy = PowerStrikeStrategy;
class RestorationStrategy {
    execute(actor, target) {
        return `${actor.name} uses Restoration on ${target.name}: +${target.heal(25)} HP.`;
    }
}
exports.RestorationStrategy = RestorationStrategy;
class FixedHealStrategy {
    name;
    amount;
    constructor(name, amount) {
        this.name = name;
        this.amount = amount;
    }
    execute(actor, target) {
        return `${actor.name} uses ${this.name} on ${target.name}: ${target.heal(this.amount)} game HP restored.`;
    }
}
exports.FixedHealStrategy = FixedHealStrategy;
class FixedAttackStrategy {
    name;
    amount;
    constructor(name, amount) {
        this.name = name;
        this.amount = amount;
    }
    execute(actor, target) {
        return `${actor.name} uses ${this.name} on ${target.name}: ${target.receiveAttack(this.amount)} game damage.`;
    }
}
exports.FixedAttackStrategy = FixedAttackStrategy;
/** Context: delegates to an injected strategy, not to an effect-specific branch. */
class StrategicAbility {
    name;
    #strategy;
    constructor(name, strategy) {
        this.name = name;
        this.#strategy = strategy;
    }
    // Like the former closure, use remains callable even when passed as a callback.
    use = (actor, target) => {
        return this.#strategy.execute(actor, target);
    };
}
exports.StrategicAbility = StrategicAbility;
/** Selection is confined to object creation; execution has no type switch. */
function strategyFor(definition) {
    switch (definition.kind) {
        case 'power-strike': return new PowerStrikeStrategy();
        case 'restoration': return new RestorationStrategy();
        case 'heal': return new FixedHealStrategy(definition.name, definition.amount);
        case 'attack': return new FixedAttackStrategy(definition.name, definition.amount);
    }
}
