"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Healer = void 0;
const character_1 = require("./character");
const ability_definition_1 = require("./ability-definition");
class Healer extends character_1.Character {
    constructor(name) {
        super(name, { maxHealth: 85, armor: 3, attack: 14 }, [(0, ability_definition_1.createAbility)({ kind: 'restoration', name: 'Restoration' })]);
    }
}
exports.Healer = Healer;
