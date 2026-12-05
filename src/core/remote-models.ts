/** Domain descriptions of fictional game entities; independent of HTTP. */
export interface TalentProfile { readonly name: string; readonly description: string; }
export interface CharacterProfile {
    readonly id: string; readonly name: string; readonly rarity: number;
    readonly description: string; readonly vision: string; readonly weapon: string;
    readonly talents: readonly TalentProfile[];
}
export interface WeaponProfile { readonly id: string; readonly name: string; readonly rarity: number; readonly baseAttack: number; readonly type: string; }
export interface RemoteCatalog {
    list(kind: 'characters' | 'weapons'): Promise<readonly string[]>;
    character(id: string): Promise<CharacterProfile>;
    weapon(id: string): Promise<WeaponProfile>;
}
