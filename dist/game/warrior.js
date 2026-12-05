"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Warrior = void 0;
const character_1 = require("./character");
const ability_definition_1 = require("./ability-definition");
class Warrior extends character_1.Character {
    constructor(name) {
        super(name, { maxHealth: 100, armor: 8, attack: 20 }, [(0, ability_definition_1.createAbility)({ kind: 'power-strike', name: 'Power Strike' })]);
    }
}
exports.Warrior = Warrior;
