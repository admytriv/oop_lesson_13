"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.characterReport = characterReport;
const imported_character_1 = require("../game/imported-character");
const text_1 = require("../text");
/** Builds a document using the same polymorphic text nodes as the text editor. */
function characterReport(character) {
    const doc = new text_1.TextFactory(character.name);
    if (character instanceof imported_character_1.ImportedCharacter) {
        const p = character.profile;
        doc.addParagraph(`Source: ${p.id}; rarity: ${p.rarity}; element: ${p.vision}; equipment type: ${p.weapon}.`);
        doc.addParagraph(p.description);
    }
    doc.addHeading('Local game statistics').addParagraph(`HP: ${character.health}/${character.stats.maxHealth}; armor: ${character.stats.armor}; attack: ${character.stats.attack}`).up();
    doc.addHeading('Equipment');
    if (!character.items.length)
        doc.addParagraph('None');
    for (const item of character.items)
        doc.addParagraph(`${item.name}: ${JSON.stringify(item.bonus)}`);
    doc.up().addHeading('Abilities');
    if (!character.abilities.length)
        doc.addParagraph('None');
    for (const a of character.abilities) {
        const description = character instanceof imported_character_1.ImportedCharacter ? character.profile.talents.find(t => t.name === a.name)?.description : undefined;
        doc.addParagraph(`${a.name}${description ? `: ${description}` : ''}`);
    }
    return doc.render();
}
