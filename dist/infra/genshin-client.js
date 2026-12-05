"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GenshinClient = void 0;
const validation_1 = require("../data/validation");
const remote_mapper_1 = require("../data/remote-mapper");
class GenshinClient {
    base;
    fetcher;
    constructor(base = 'https://genshin.jmp.blue', fetcher = (url, init) => fetch(url, init)) {
        this.base = base;
        this.fetcher = fetcher;
    }
    async get(path) {
        const response = await this.fetcher(`${this.base.replace(/\/+$/, '')}/${path}`, { signal: AbortSignal.timeout(10000) });
        if (!response.ok)
            throw new Error(`Remote API returned HTTP ${response.status}.`);
        return response.json();
    }
    async list(kind) {
        if (kind !== 'characters' && kind !== 'weapons')
            throw new Error('Unknown remote category.');
        return (0, validation_1.array)(await this.get(kind)).map(v => (0, remote_mapper_1.identifier)((0, validation_1.string)(v)));
    }
    async character(id) {
        return (0, remote_mapper_1.decodeCharacter)(id, await this.get(`characters/${(0, remote_mapper_1.identifier)(id)}`));
    }
    async weapon(id) {
        return (0, remote_mapper_1.decodeWeapon)(id, await this.get(`weapons/${(0, remote_mapper_1.identifier)(id)}`));
    }
}
exports.GenshinClient = GenshinClient;
