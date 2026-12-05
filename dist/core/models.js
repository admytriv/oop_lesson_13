"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatCharacterSummary = formatCharacterSummary;
function formatCharacterSummary(c) {
    return `${c.name}: HP ${c.health}/${c.stats.maxHealth}, armor ${c.stats.armor}, attack ${c.stats.attack}`;
}
