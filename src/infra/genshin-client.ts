import type { CharacterProfile, WeaponProfile, RemoteCatalog } from '../core/remote-models';
import { string, array } from '../data/validation';
import { identifier, decodeCharacter, decodeWeapon } from '../data/remote-mapper';
export interface HttpResponse { readonly ok: boolean; readonly status: number; json(): Promise<unknown>; }
export type HttpFetch = (url: string, init: { signal: AbortSignal }) => Promise<HttpResponse>;
export class GenshinClient implements RemoteCatalog {
    public constructor(private readonly base = 'https://genshin.jmp.blue', private readonly fetcher: HttpFetch = (url, init) => fetch(url, init)) {}
    private async get(path: string): Promise<unknown> {
        const response = await this.fetcher(`${this.base.replace(/\/+$/, '')}/${path}`, { signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw new Error(`Remote API returned HTTP ${response.status}.`);
        return response.json();
    }
    public async list(kind: 'characters' | 'weapons'): Promise<string[]> {
        if (kind !== 'characters' && kind !== 'weapons') throw new Error('Unknown remote category.');
        return array(await this.get(kind)).map(v => identifier(string(v)));
    }
    public async character(id: string): Promise<CharacterProfile> {
        return decodeCharacter(id, await this.get(`characters/${identifier(id)}`));
    }
    public async weapon(id: string): Promise<WeaponProfile> {
        return decodeWeapon(id, await this.get(`weapons/${identifier(id)}`));
    }
}
