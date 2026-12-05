import { Character } from './character';
import { createAbility } from './ability-definition';
export class Healer extends Character {
    public constructor(name: string) {
        super(name, { maxHealth: 85, armor: 3, attack: 14 }, [createAbility({ kind: 'restoration', name: 'Restoration' })]);
    }
}
