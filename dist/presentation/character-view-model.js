"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CharacterViewModelMapper = void 0;
/** Presentation mapper/adapter: URLs are UI policy, not domain state. */
class CharacterViewModelMapper {
    imageBase;
    constructor(imageBase = 'https://genshin.jmp.blue') {
        this.imageBase = imageBase;
    }
    image(id, kind) {
        return `${this.imageBase.replace(/\/+$/, '')}/characters/${encodeURIComponent(id)}/${kind}`;
    }
    card(p) {
        return { id: p.id, name: p.name, rarity: p.rarity, element: p.vision, weapon: p.weapon, iconUrl: this.image(p.id, 'icon') };
    }
    detail(p) {
        return { ...this.card(p), description: p.description, cardUrl: this.image(p.id, 'card'), details: p.details ?? {}, talents: p.talents };
    }
}
exports.CharacterViewModelMapper = CharacterViewModelMapper;
