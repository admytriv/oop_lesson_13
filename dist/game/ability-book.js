"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AbilityBook = void 0;
/** Encapsulates ability registration, lookup and execution. */
class AbilityBook {
    abilities;
    constructor(initial) {
        this.abilities = [...initial];
    }
    get all() { return [...this.abilities]; }
    add(ability) {
        this.abilities.push(ability);
    }
    use(name, actor, target) {
        const ability = this.abilities.find(candidate => candidate.name === name);
        if (!ability)
            throw new Error(`Unknown ability: ${name}`);
        return ability.use(actor, target);
    }
}
exports.AbilityBook = AbilityBook;
