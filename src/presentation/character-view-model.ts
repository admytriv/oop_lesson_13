import type { CharacterProfile, CharacterDetails, TalentProfile } from '../core/remote-models';

/** Plain serializable models: no DOM, terminal, fetch, or game entity methods. */
export interface CharacterCardViewModel {
    readonly id: string; readonly name: string; readonly rarity: number;
    readonly element: string; readonly weapon: string; readonly iconUrl: string;
}
export interface CharacterDetailViewModel extends CharacterCardViewModel {
    readonly description: string; readonly cardUrl: string;
    readonly details: CharacterDetails;
    readonly talents: readonly TalentProfile[];
}
/** Presentation mapper/adapter: URLs are UI policy, not domain state. */
export class CharacterViewModelMapper {
    public constructor(private readonly imageBase = 'https://genshin.jmp.blue') {}
    private image(id: string, kind: 'icon'|'card'): string {
        return `${this.imageBase.replace(/\/+$/, '')}/characters/${encodeURIComponent(id)}/${kind}`;
    }
    public card(p: CharacterProfile): CharacterCardViewModel {
        return {id:p.id, name:p.name, rarity:p.rarity, element:p.vision, weapon:p.weapon, iconUrl:this.image(p.id,'icon')};
    }
    public detail(p: CharacterProfile): CharacterDetailViewModel {
        return {...this.card(p), description:p.description, cardUrl:this.image(p.id,'card'), details:p.details ?? {}, talents:p.talents};
    }
}
