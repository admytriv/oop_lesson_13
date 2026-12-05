import type { Ability } from './ability';
import type { StatBonus } from './stats';

/** An item may grant stat bonuses, an additional ability, or both. */
export class Item {
    public readonly bonus: StatBonus;
    public constructor(
        public readonly name: string,
        bonus: StatBonus = {},
        public readonly ability?: Ability,
    ) {
        for (const value of Object.values(bonus)) {
            if (!Number.isFinite(value) || value < 0) {
                throw new RangeError('Item bonuses must be nonnegative.');
            }
        }
        this.bonus = Object.freeze({ ...bonus });
    }
}
