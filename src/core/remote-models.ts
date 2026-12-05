/** Domain descriptions of fictional game entities; independent of HTTP and GUI. */
export interface TalentUpgrade { readonly name: string; readonly value: string; }
export interface TalentProfile {
    readonly name: string; readonly description: string;
    readonly kind?: 'active' | 'passive'; readonly unlock?: string;
    readonly type?: string; readonly level?: number;
    readonly upgrades?: readonly TalentUpgrade[];
}
export interface ConstellationProfile {
    readonly name: string; readonly description: string;
    readonly unlock?: string; readonly level?: number;
}
export interface CharacterDetails {
    readonly title?: string; readonly nation?: string; readonly affiliation?: string;
    readonly birthday?: string; readonly constellation?: string; readonly release?: string;
    readonly visionKey?: string; readonly weaponType?: string;
    readonly constellations?: readonly ConstellationProfile[];
}
export interface CharacterProfile {
    readonly id: string; readonly name: string; readonly rarity: number;
    readonly description: string; readonly vision: string; readonly weapon: string;
    readonly talents: readonly TalentProfile[];
    readonly details?: CharacterDetails;
}
export interface WeaponProfile { readonly id: string; readonly name: string; readonly rarity: number; readonly baseAttack: number; readonly type: string; }
export interface RemoteCatalog {
    list(kind: 'characters' | 'weapons'): Promise<readonly string[]>;
    character(id: string): Promise<CharacterProfile>;
    weapon(id: string): Promise<WeaponProfile>;
}
/** Defensive immutable snapshot, including nested talent and constellation arrays. */
export function immutableProfile(p: CharacterProfile): CharacterProfile {
    return Object.freeze({ ...p,
        talents: Object.freeze(p.talents.map(t => Object.freeze({ ...t,
            ...(t.upgrades ? {upgrades: Object.freeze(t.upgrades.map(u => Object.freeze({...u})))} : {})
        }))),
        ...(p.details ? {details: Object.freeze({...p.details,
            ...(p.details.constellations ? {constellations: Object.freeze(p.details.constellations.map(c => Object.freeze({...c})))} : {})
        })} : {})
    });
}
