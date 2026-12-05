import { immutableProfile, type CharacterProfile, type RemoteCatalog } from './remote-models';

export interface CatalogQuery {
    readonly search?: string;
    readonly vision?: string;
    readonly weapon?: string;
    readonly rarity?: number;
}
/** Pure query: usable by CLI or a future GUI without any network or rendering. */
export function filterProfiles(profiles: readonly CharacterProfile[], query: CatalogQuery = {}): readonly CharacterProfile[] {
    const normalize = (value: string) => value.trim().toLowerCase();
    if (query.rarity !== undefined && (!Number.isInteger(query.rarity) || query.rarity < 1 || query.rarity > 5)) {
        throw new Error('Rarity must be an integer from 1 to 5.');
    }
    const search = normalize(query.search ?? ''), vision = normalize(query.vision ?? ''), weapon = normalize(query.weapon ?? '');
    return Object.freeze(profiles.filter(p =>
        (!search || [p.name, p.id, p.details?.title ?? ''].some(v => normalize(v).includes(search))) &&
        (!vision || normalize(p.vision) === vision || normalize(p.details?.visionKey ?? '') === vision) &&
        (!weapon || normalize(p.weapon) === weapon || normalize(p.details?.weaponType ?? '') === weapon) &&
        (query.rarity === undefined || p.rarity === query.rarity)
    ).sort((a,b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en')));
}

/** Application service depends on a domain port rather than fetch or the terminal.
 * Refresh commits a new index only after the remote request succeeds.
 */
export class CharacterCatalogService {
    private ids: readonly string[] | undefined;
    public constructor(private readonly source: Pick<RemoteCatalog,'list'|'character'>) {}
    public async refresh(): Promise<readonly string[]> {
        const next = await this.source.list('characters');
        this.ids = Object.freeze([...new Set(next)].sort());
        return this.ids;
    }
    public async list(): Promise<readonly string[]> { return this.ids ?? this.refresh(); }
    public async detail(id: string): Promise<CharacterProfile> {
        return immutableProfile(await this.source.character(id));
    }
    /** Load at most four profiles concurrently; errors are explicit, never hidden. */
    public async browse(query: CatalogQuery = {}): Promise<readonly CharacterProfile[]> {
        filterProfiles([], query); // Validate before starting I/O.
        const ids = await this.list(), profiles: CharacterProfile[] = [];
        for (let i = 0; i < ids.length; i += 4) {
            profiles.push(...await Promise.all(ids.slice(i,i+4).map(id => this.detail(id))));
        }
        return filterProfiles(profiles, query);
    }
}
