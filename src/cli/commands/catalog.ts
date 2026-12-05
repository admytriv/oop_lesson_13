import type { CharacterProfile, RemoteCatalog } from '../../core/remote-models';
import { type CommandRegistry, required } from '../command';
import { type CLI, type ICommandStrategy, type IRenderer } from '../facade';
import type { CharacterSession } from './characters';

/** Read-only remote index. A failed refresh keeps the last successful snapshot. */
export class CatalogIndex {
    private ids: readonly string[] | undefined;
    public constructor(private readonly source: RemoteCatalog) {}
    public async refresh(): Promise<readonly string[]> {
        const next = await this.source.list('characters');
        this.ids = Object.freeze([...new Set(next)].sort());
        return this.ids;
    }
    public async list(): Promise<readonly string[]> { return this.ids ?? this.refresh(); }
    public detail(id: string): Promise<CharacterProfile> { return this.source.character(id); }
}

export class CatalogListRenderer implements IRenderer<readonly string[]> {
    public render(ids: readonly string[]): string {
        return [`Remote characters: ${ids.length}`, ...ids.map(id => `- ${id}`)].join('\n');
    }
}
export class CharacterProfileRenderer implements IRenderer<CharacterProfile> {
    public constructor(private readonly imageBase: string) {}
    public render(p: CharacterProfile): string {
        // Encode the ID even when a different RemoteCatalog adapter is injected.
        const image = `${this.imageBase.replace(/\/+$/, '')}/characters/${encodeURIComponent(p.id)}/icon`;
        return [`Name: ${p.name}`, `ID: ${p.id}`, `Rarity: ${p.rarity}`, `Element: ${p.vision}`, `Weapon: ${p.weapon}`, `Description: ${p.description}`, `Image: ${image}`, ...p.talents.map(t => `Talent: ${t.name} — ${t.description}`)].join('\n');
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
    public constructor(private readonly cli: CLI, private readonly index: CatalogIndex, private readonly session: CharacterSession, private readonly profileRenderer: CharacterProfileRenderer) {}
    public register(reg: CommandRegistry): void {
        reg.register('catalog', 'catalog — list available remote characters', async (_, io) => this.cli.display(new CatalogListRenderer(), await this.index.list(), io));
        reg.register('show', 'show <remote-id> — details and image link', async (r, io) => this.cli.display(this.profileRenderer, await this.index.detail(required(r.args[0], 'remote ID')), io));
        reg.register('show-local', 'show-local <id/name> — local details and image link', (r, io) => this.cli.display(new LocalCharacterRenderer(this.profileRenderer), this.session.details(required(r.args[0], 'character')), io));
    }
}
export class CatalogInfrastructureStrategy implements ICommandStrategy {
    public constructor(private readonly cli: CLI, private readonly index: CatalogIndex) {}
    public register(reg: CommandRegistry): void {
        reg.register('refresh', 'refresh — update the remote character index', async (_, io) => this.cli.display(new CatalogListRenderer(), await this.index.refresh(), io));
    }
}
