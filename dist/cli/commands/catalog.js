"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CatalogInfrastructureStrategy = exports.CatalogInformationStrategy = exports.LocalCharacterRenderer = exports.CharacterProfileRenderer = exports.CatalogListRenderer = exports.CatalogIndex = void 0;
const command_1 = require("../command");
const character_catalog_1 = require("../../core/character-catalog");
Object.defineProperty(exports, "CatalogIndex", { enumerable: true, get: function () { return character_catalog_1.CharacterCatalogService; } });
const character_view_model_1 = require("../../presentation/character-view-model");
class CatalogListRenderer {
    render(ids) {
        return [`Remote characters: ${ids.length}`, ...ids.map(id => `- ${id}`)].join('\n');
    }
}
exports.CatalogListRenderer = CatalogListRenderer;
class CharacterProfileRenderer {
    mapper;
    constructor(imageBase) { this.mapper = new character_view_model_1.CharacterViewModelMapper(imageBase); }
    render(p) {
        const vm = this.mapper.detail(p);
        return [`Name: ${vm.name}`, `ID: ${vm.id}`, `Rarity: ${vm.rarity}`, `Element: ${vm.element}`, `Weapon: ${vm.weapon}`, `Description: ${vm.description}`, `Image: ${vm.iconUrl}`,
            ...[['Title', vm.details.title], ['Nation', vm.details.nation], ['Affiliation', vm.details.affiliation], ['Birthday', vm.details.birthday]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
            ...vm.talents.map(t => `Talent: ${t.name} — ${t.description}`),
            ...(vm.details.constellations ?? []).map(c => `Constellation: ${c.name} — ${c.description}`)
        ].join('\n');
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
        reg.register('browse', 'browse [search] [--vision <element>] [--weapon <type>] [--rarity <1-5>]', async (r, io) => {
            if (r.args.length > 1)
                throw new Error('Use quotes for a search containing spaces.');
            const rarity = (0, command_1.option)(r, 'rarity');
            const profiles = await this.index.browse({ search: r.args[0], vision: (0, command_1.option)(r, 'vision'), weapon: (0, command_1.option)(r, 'weapon'), rarity: rarity === undefined ? undefined : (0, command_1.number)(rarity, 'rarity') });
            this.cli.display({ render: (rows) => [`Matches: ${rows.length}`, ...rows.map(p => `${p.name} (${p.id}) — ${p.vision}, ${p.weapon}, ${p.rarity}★`)].join('\n') }, profiles, io);
        }, [], ['vision', 'weapon', 'rarity']);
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
