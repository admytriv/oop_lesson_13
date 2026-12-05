"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Item = void 0;
/** An item may grant stat bonuses, an additional ability, or both. */
class Item {
    name;
    ability;
    bonus;
    constructor(name, bonus = {}, ability) {
        this.name = name;
        this.ability = ability;
        for (const value of Object.values(bonus)) {
            if (!Number.isFinite(value) || value < 0) {
                throw new RangeError('Item bonuses must be nonnegative.');
            }
        }
        this.bonus = Object.freeze({ ...bonus });
    }
}
exports.Item = Item;
