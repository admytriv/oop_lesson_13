"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Game = void 0;
/** Coordinates participants and counts successful game actions. */
class Game {
    participants;
    completedTurns = 0;
    constructor(characters, turns = 0) {
        if (!Number.isSafeInteger(turns) || turns < 0)
            throw new Error('Invalid turn count.');
        this.completedTurns = turns;
        this.participants = new Set(characters);
    }
    register(character) { this.participants.add(character); }
    heal(actor, target) {
        this.requireParticipant(actor);
        this.requireParticipant(target);
        if (!actor.isActive)
            throw new Error(`${actor.name} is inactive.`);
        return this.completeTurn(() => `${actor.name} heals ${target.name}: +${target.heal(actor.stats.attack)} HP.`);
    }
    get turn() {
        return this.completedTurns;
    }
    equip(actor, item) {
        this.requireParticipant(actor);
        return actor.equip(item);
    }
    defend(actor) {
        this.requireParticipant(actor);
        return this.completeTurn(() => actor.defend());
    }
    attack(actor, target) {
        this.requireParticipant(actor);
        this.requireParticipant(target);
        return this.completeTurn(() => actor.attack(target));
    }
    useAbility(actor, name, target = actor) {
        this.requireParticipant(actor);
        this.requireParticipant(target);
        return this.completeTurn(() => actor.useAbility(name, target));
    }
    completeTurn(action) {
        const result = action();
        this.completedTurns++;
        return result;
    }
    requireParticipant(character) {
        if (!this.participants.has(character)) {
            throw new Error(`${character.name} is not a game participant.`);
        }
    }
}
exports.Game = Game;
