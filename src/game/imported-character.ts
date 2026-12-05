import type { CharacterProfile, WeaponProfile } from '../core/remote-models';
import { Character } from './character';
import { createAbility } from './ability-definition';
import { Item } from './item';
/** Local educational game statistics, not the original game's mechanics. */
export class ImportedCharacter extends Character {
    public readonly profile: CharacterProfile;
    public constructor(profile: CharacterProfile) {
        const talents = [...new Map(profile.talents.map(t => [t.name, t])).values()];
        super(profile.name, { maxHealth: 60 + profile.rarity * 10, armor: profile.rarity * 2, attack: 8 + profile.rarity * 3 }, talents.map(t => createAbility({ name: t.name, kind: 'attack', amount: 10 + profile.rarity * 3 })));
        this.profile = Object.freeze({ ...profile, talents: Object.freeze(profile.talents.map(t => Object.freeze({...t}))) });
    }
}
export function importedItem(profile: WeaponProfile): Item {
    return new Item(profile.name, { attack: Math.floor(profile.baseAttack / 5) });
}
