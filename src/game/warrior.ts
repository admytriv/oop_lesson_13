import { Character } from './character';
import { createAbility } from './ability-definition';
export class Warrior extends Character {
    public constructor(name: string) {
        super(name, { maxHealth: 100, armor: 8, attack: 20 }, [createAbility({ kind: 'power-strike', name: 'Power Strike' })]);
    }
}
