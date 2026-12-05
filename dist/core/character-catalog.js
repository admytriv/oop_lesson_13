"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CharacterCatalogService = void 0;
exports.filterProfiles = filterProfiles;
const remote_models_1 = require("./remote-models");
/** Pure query: usable by CLI or a future GUI without any network or rendering. */
function filterProfiles(profiles, query = {}) {
    const normalize = (value) => value.trim().toLowerCase();
    if (query.rarity !== undefined && (!Number.isInteger(query.rarity) || query.rarity < 1 || query.rarity > 5)) {
        throw new Error('Rarity must be an integer from 1 to 5.');
    }
    const search = normalize(query.search ?? ''), vision = normalize(query.vision ?? ''), weapon = normalize(query.weapon ?? '');
    return Object.freeze(profiles.filter(p => (!search || [p.name, p.id, p.details?.title ?? ''].some(v => normalize(v).includes(search))) &&
        (!vision || normalize(p.vision) === vision || normalize(p.details?.visionKey ?? '') === vision) &&
        (!weapon || normalize(p.weapon) === weapon || normalize(p.details?.weaponType ?? '') === weapon) &&
        (query.rarity === undefined || p.rarity === query.rarity)).sort((a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en')));
}
/** Application service depends on a domain port rather than fetch or the terminal.
 * Refresh commits a new index only after the remote request succeeds.
 */
class CharacterCatalogService {
    source;
    ids;
    constructor(source) {
        this.source = source;
    }
    async refresh() {
        const next = await this.source.list('characters');
        this.ids = Object.freeze([...new Set(next)].sort());
        return this.ids;
    }
    async list() { return this.ids ?? this.refresh(); }
    async detail(id) {
        return (0, remote_models_1.immutableProfile)(await this.source.character(id));
    }
    /** Load at most four profiles concurrently; errors are explicit, never hidden. */
    async browse(query = {}) {
        filterProfiles([], query); // Validate before starting I/O.
        const ids = await this.list(), profiles = [];
        for (let i = 0; i < ids.length; i += 4) {
            profiles.push(...await Promise.all(ids.slice(i, i + 4).map(id => this.detail(id))));
        }
        return filterProfiles(profiles, query);
    }
}
exports.CharacterCatalogService = CharacterCatalogService;
