import type { CharacterProfile } from '../../core/remote-models';
import { type CommandRegistry, required, option, number } from '../command';
import { type CLI, type ICommandStrategy, type IRenderer } from '../facade';
import type { CharacterSession } from './characters';

import { CharacterCatalogService } from '../../core/character-catalog';
import { CharacterViewModelMapper } from '../../presentation/character-view-model';
/** Backward-compatible export; implementation now belongs to Core. */
export { CharacterCatalogService as CatalogIndex };

export class CatalogListRenderer implements IRenderer<readonly string[]> {
    public render(ids: readonly string[]): string {
        return [`Remote characters: ${ids.length}`, ...ids.map(id => `- ${id}`)].join('\n');
    }
}
export class CharacterProfileRenderer implements IRenderer<CharacterProfile> {
    private readonly mapper: CharacterViewModelMapper;
    public constructor(imageBase: string) { this.mapper = new CharacterViewModelMapper(imageBase); }
    public render(p: CharacterProfile): string {
        const vm = this.mapper.detail(p);
        return [`Name: ${vm.name}`, `ID: ${vm.id}`, `Rarity: ${vm.rarity}`, `Element: ${vm.element}`, `Weapon: ${vm.weapon}`, `Description: ${vm.description}`, `Image: ${vm.iconUrl}`,
            ...[['Title',vm.details.title],['Nation',vm.details.nation],['Affiliation',vm.details.affiliation],['Birthday',vm.details.birthday]].filter(([,v])=>v).map(([k,v])=>`${k}: ${v}`),
            ...vm.talents.map(t => `Talent: ${t.name} — ${t.description}`),
            ...(vm.details.constellations ?? []).map(c => `Constellation: ${c.name} — ${c.description}`)
        ].join('\n');
    }
}
export class LocalCharacterRenderer implements IRenderer<ReturnType<CharacterSession['details']>> {
    public constructor(private readonly remote: CharacterProfileRenderer) {}
    public render(value: ReturnType<CharacterSession['details']>): string {
        const {summary, type, profile} = value;
        return `${summary}\n${profile ? this.remote.render(profile) : `Image: ${type === 'warrior' || type === 'healer' ? `assets/${type}.svg` : 'not supplied'}`}`;
    }
}

export class CatalogInformationStrategy implements ICommandStrategy {
    public constructor(private readonly cli: CLI, private readonly index: CharacterCatalogService, private readonly session: CharacterSession, private readonly profileRenderer: CharacterProfileRenderer) {}
    public register(reg: CommandRegistry): void {
        reg.register('catalog', 'catalog — list available remote characters', async (_, io) => this.cli.display(new CatalogListRenderer(), await this.index.list(), io));
        reg.register('browse', 'browse [search] [--vision <element>] [--weapon <type>] [--rarity <1-5>]', async (r, io) => {
            if (r.args.length > 1) throw new Error('Use quotes for a search containing spaces.');
            const rarity = option(r,'rarity');
            const profiles = await this.index.browse({search:r.args[0], vision:option(r,'vision'), weapon:option(r,'weapon'), rarity:rarity === undefined ? undefined : number(rarity,'rarity')});
            this.cli.display({render: (rows: readonly CharacterProfile[]) => [`Matches: ${rows.length}`, ...rows.map(p => `${p.name} (${p.id}) — ${p.vision}, ${p.weapon}, ${p.rarity}★`)].join('\n')}, profiles, io);
        }, [], ['vision','weapon','rarity']);
        reg.register('show', 'show <remote-id> — details and image link', async (r, io) => this.cli.display(this.profileRenderer, await this.index.detail(required(r.args[0], 'remote ID')), io));
        reg.register('show-local', 'show-local <id/name> — local details and image link', (r, io) => this.cli.display(new LocalCharacterRenderer(this.profileRenderer), this.session.details(required(r.args[0], 'character')), io));
    }
}
export class CatalogInfrastructureStrategy implements ICommandStrategy {
    public constructor(private readonly cli: CLI, private readonly index: CharacterCatalogService) {}
    public register(reg: CommandRegistry): void {
        reg.register('refresh', 'refresh — update the remote character index', async (_, io) => this.cli.display(new CatalogListRenderer(), await this.index.refresh(), io));
    }
}
