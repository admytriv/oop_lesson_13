"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportedCharacter = void 0;
exports.importedItem = importedItem;
const character_1 = require("./character");
const ability_definition_1 = require("./ability-definition");
const item_1 = require("./item");
/** Local educational game statistics, not the original game's mechanics. */
class ImportedCharacter extends character_1.Character {
    profile;
    constructor(profile) {
        const talents = [...new Map(profile.talents.map(t => [t.name, t])).values()];
        super(profile.name, { maxHealth: 60 + profile.rarity * 10, armor: profile.rarity * 2, attack: 8 + profile.rarity * 3 }, talents.map(t => (0, ability_definition_1.createAbility)({ name: t.name, kind: 'attack', amount: 10 + profile.rarity * 3 })));
        this.profile = Object.freeze({ ...profile, talents: Object.freeze(profile.talents.map(t => Object.freeze({ ...t }))) });
    }
}
exports.ImportedCharacter = ImportedCharacter;
function importedItem(profile) {
    return new item_1.Item(profile.name, { attack: Math.floor(profile.baseAttack / 5) });
}
