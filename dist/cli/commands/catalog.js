"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CatalogInfrastructureStrategy = exports.CatalogInformationStrategy = exports.LocalCharacterRenderer = exports.CharacterProfileRenderer = exports.CatalogListRenderer = exports.CatalogIndex = void 0;
const command_1 = require("../command");
/** Read-only remote index. A failed refresh keeps the last successful snapshot. */
class CatalogIndex {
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
    detail(id) { return this.source.character(id); }
}
exports.CatalogIndex = CatalogIndex;
class CatalogListRenderer {
    render(ids) {
        return [`Remote characters: ${ids.length}`, ...ids.map(id => `- ${id}`)].join('\n');
    }
}
exports.CatalogListRenderer = CatalogListRenderer;
class CharacterProfileRenderer {
    imageBase;
    constructor(imageBase) {
        this.imageBase = imageBase;
    }
    render(p) {
        // Encode the ID even when a different RemoteCatalog adapter is injected.
        const image = `${this.imageBase.replace(/\/+$/, '')}/characters/${encodeURIComponent(p.id)}/icon`;
        return [`Name: ${p.name}`, `ID: ${p.id}`, `Rarity: ${p.rarity}`, `Element: ${p.vision}`, `Weapon: ${p.weapon}`, `Description: ${p.description}`, `Image: ${image}`, ...p.talents.map(t => `Talent: ${t.name} — ${t.description}`)].join('\n');
    }
}
exports.CharacterProfileRenderer = CharacterProfileRenderer;
class LocalCharacterRenderer {
    remote;
    constructor(remote) {
        this.remote = remote;
    }
    render(value) {
        const { summary, type, profile } = value;
        return `${summary}\n${profile ? this.remote.render(profile) : `Image: ${type === 'warrior' || type === 'healer' ? `assets/${type}.svg` : 'not supplied'}`}`;
    }
}
exports.LocalCharacterRenderer = LocalCharacterRenderer;
class CatalogInformationStrategy {
    cli;
    index;
    session;
    profileRenderer;
    constructor(cli, index, session, profileRenderer) {
        this.cli = cli;
        this.index = index;
        this.session = session;
        this.profileRenderer = profileRenderer;
    }
    register(reg) {
        reg.register('catalog', 'catalog — list available remote characters', async (_, io) => this.cli.display(new CatalogListRenderer(), await this.index.list(), io));
        reg.register('show', 'show <remote-id> — details and image link', async (r, io) => this.cli.display(this.profileRenderer, await this.index.detail((0, command_1.required)(r.args[0], 'remote ID')), io));
        reg.register('show-local', 'show-local <id/name> — local details and image link', (r, io) => this.cli.display(new LocalCharacterRenderer(this.profileRenderer), this.session.details((0, command_1.required)(r.args[0], 'character')), io));
    }
}
exports.CatalogInformationStrategy = CatalogInformationStrategy;
class CatalogInfrastructureStrategy {
    cli;
    index;
    constructor(cli, index) {
        this.cli = cli;
        this.index = index;
    }
    register(reg) {
        reg.register('refresh', 'refresh — update the remote character index', async (_, io) => this.cli.display(new CatalogListRenderer(), await this.index.refresh(), io));
    }
}
exports.CatalogInfrastructureStrategy = CatalogInfrastructureStrategy;
