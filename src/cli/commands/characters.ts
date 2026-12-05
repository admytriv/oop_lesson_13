import type { CharacterProfile, WeaponProfile } from '../../core/remote-models';
import { ImportedCharacter, importedItem } from '../../game/imported-character';
import { characterReport } from '../../core/character-report';
import { readProfile } from '../../data/character-mapper';
import { createAbility, describeAbility } from '../../game/ability-definition';
import type { CharactersData } from '../../data/models';
import { readAbility, readBonus } from '../../data/character-mapper';
import { object, string, array, integer, finite, bool, id } from '../../data/validation';
import { CharacterDto } from '../../infra/display';
import { Game, Character, Warrior, Healer, Item, type Ability } from '../../game';
import { CommandRegistry, type IO, number, option, required } from '../command';

type Named = { readonly name: string };
class Catalog<T extends Named> {
    private readonly entries = new Map<string, T>();
    private serial = 0;
    public constructor(private readonly prefix: string) {}
    public add(value: T): string {
        const existing = [...this.entries].find(([, v]) => v === value);
        if (existing) return existing[0];
        const id = `${this.prefix}${++this.serial}`; this.entries.set(id, value); return id;
    }
    public restore(key: string, value: T): void {
        id(key, this.prefix);
        if (this.entries.has(key)) throw new Error(`Duplicate ID: ${key}`);
        this.entries.set(key, value); this.serial = Math.max(this.serial, Number(key.slice(1)));
    }
    public byId(key: string): T { const value = this.entries.get(key); if (!value) throw new Error(`Unknown saved ID: ${key}`); return value; }
    public idOf(value: T): string { const entry = this.all().find(([,v]) => v === value); if (!entry) throw new Error('Unregistered object.'); return entry[0]; }
    public all(): [string, T][] { return [...this.entries]; }
    public get(query: string, allowed: (value: T) => boolean = () => true): [string, T] {
        const exact = this.entries.get(query);
        if (exact && allowed(exact)) return [query, exact];
        const matches = this.all().filter(([, v]) => v.name === query && allowed(v));
        if (matches.length !== 1) throw new Error(`Not found or ambiguous: ${query}. Use an ID.`);
        return matches[0];
    }
}
export class CharacterSession {
    private game = new Game([]);
    private chars = new Catalog<Character>('c');
    private items = new Catalog<Item>('i');
    private abilities = new Catalog<Ability>('a');
    private aliases = new Map<Character, Map<string, Ability>>();
    private abilityKinds = new Map<Ability, string>();
    private kinds = new Map<Character, string>();
    private readonly characterTypes = new Map<string, (name: string) => Character>([
        ['warrior', name => new Warrior(name)], ['healer', name => new Healer(name)],
    ]);
    public registerCharacterType(name: string, create: (name: string) => Character): void {
        if (this.characterTypes.has(name)) throw new Error(`Duplicate character type: ${name}`);
        this.characterTypes.set(name, create);
    }
    private sync(actor: Character): void { actor.abilities.forEach(a => this.abilities.add(a)); }
    public importCharacter(profile: CharacterProfile): string {
        const character = new ImportedCharacter(readProfile(profile));
        this.kinds.set(character, 'remote');
        const id = this.chars.add(character); this.game.register(character); this.sync(character);
        return id;
    }
    public importWeapon(profile: WeaponProfile): string { return this.items.add(importedItem(profile)); }
    public report(ref: string): string { return characterReport(this.chars.get(ref)[1]); }
    /** Presentation snapshot: exposes no mutable character or catalog reference. */
    public details(ref: string): { summary: string; type: string; profile?: CharacterProfile } {
        const [, c] = this.chars.get(ref);
        return { summary: this.list('char', ref), type: this.kinds.get(c)!, ...(c instanceof ImportedCharacter ? {profile: c.profile} : {}) };
    }
    public async create(type: string, io: IO): Promise<void> {
        if (!['char', 'item', 'ability'].includes(type)) throw new Error('Expected char, item or ability.');
        const name = required(await io.ask('Name: '), 'name');
        if (type === 'char') {
            const kind = required(await io.ask(`Type (${[...this.characterTypes.keys()].join('|')}): `), 'type');
            const create = this.characterTypes.get(kind);
            if (!create) throw new Error('Unknown character type.');
            const character = create(name);
            this.kinds.set(character, kind);
            const id = this.chars.add(character); this.game.register(character); this.sync(character);
            io.log(`Created ${id}: ${character.name}`);
        } else if (type === 'item') {
            const bonus = { maxHealth: number((await io.ask('HP bonus [0]: ')) || '0', 'HP'), armor: number((await io.ask('Armor bonus [0]: ')) || '0', 'Armor'), attack: number((await io.ask('Attack bonus [0]: ')) || '0', 'Attack') };
            const ref = (await io.ask('Granted ability ID/name [none]: ')).trim();
            const ability = ref ? this.abilities.get(ref)[1] : undefined;
            io.log(`Created ${this.items.add(new Item(name, bonus, ability))}: ${name}`);
        } else {
            const kind = required(await io.ask('Effect (heal|attack): '), 'effect');
            if (!['heal', 'attack'].includes(kind)) throw new Error('Unknown effect.');
            const amount = number(await io.ask('Game points: '), 'points');
            const effect = createAbility({ name, kind: kind as 'heal' | 'attack', amount });
            this.abilityKinds.set(effect, `${kind}: ${amount}`);
            io.log(`Created ${this.abilities.add(effect)}: ${name}`);
        }
    }
    public add(charRef: string, ref: string, kind?: string, alias?: string): string {
        const actor = this.chars.get(charRef)[1];
        if (kind && !['item','ability'].includes(kind)) throw new Error('Expected item or ability.');
        const match = <T extends Named>(cat: Catalog<T>): [string,T][] => {
            const exact = cat.all().find(([id]) => id === ref);
            return exact ? [exact] : cat.all().filter(([, v]) => v.name === ref);
        };
        const items = kind === 'ability' ? [] : match(this.items);
        const abilities = kind === 'item' ? [] : match(this.abilities);
        const exactItem = items.find(([id]) => id === ref), exactAbility = abilities.find(([id]) => id === ref);
        const item = exactItem ?? (!exactAbility && items.length + abilities.length === 1 ? items[0] : undefined);
        const ability = exactAbility ?? (!exactItem && items.length + abilities.length === 1 ? abilities[0] : undefined);
        if (item) {
            if (alias) throw new Error('Custom ID applies to an ability only.');
            if (item[1].ability && actor.abilities.some(a => a.name === item[1].ability!.name && a !== item[1].ability)) throw new Error('Conflicting ability name.');
            const result = this.game.equip(actor, item[1]); this.sync(actor); return result;
        }
        if (!ability) throw new Error('Item or ability not found or ambiguous; use ID or --type.');
        const [id, value] = ability;
        const aliases = this.aliases.get(actor) ?? new Map<string, Ability>();
        if (alias !== undefined) {
            required(alias, 'ability_id');
            if (!/^[\w-]+$/.test(alias) || /^a\d+$/.test(alias) || this.abilities.all().some(([key, a]) => key === alias || a.name === alias) || [...this.aliases.values()].some(map => map.has(alias))) throw new Error('Custom ability ID is invalid or already taken.');
        }
        actor.learnAbility(value);
        if (alias) { aliases.set(alias, value); this.aliases.set(actor, aliases); }
        return `${actor.name} learns ${value.name} (${alias ?? id}).`;
    }
    public act(type: string, actorRef: string, targetRef: string, abilityRef?: string): string {
        const actor = this.chars.get(actorRef)[1], target = this.chars.get(targetRef)[1];
        if (type === 'attack') return this.game.attack(actor, target);
        if (type === 'heal') return this.game.heal(actor, target);
        if (type === 'ability') {
            const ref = required(abilityRef, 'ability --id');
            const ability = this.aliases.get(actor)?.get(ref) ?? this.abilities.get(ref, a => actor.abilities.includes(a))[1];
            return this.game.useAbility(actor, ability.name, target);
        }
        throw new Error('Expected attack, heal or ability.');
    }
    public snapshot(): CharactersData {
        return {
            turns: this.game.turn,
            abilities: this.abilities.all().map(([id, a]) => ({ id, definition: describeAbility(a) })),
            items: this.items.all().map(([id, i]) => ({ id, name: i.name, bonus: { ...i.bonus }, abilityId: i.ability && this.abilities.idOf(i.ability) })),
            characters: this.chars.all().map(([id, c]) => ({ id, name: c.name, type: this.kinds.get(c)!, ...(c instanceof ImportedCharacter ? { profile: c.profile } : {}), state: c.snapshot(), itemIds: c.items.map(i => this.items.idOf(i)), abilityIds: c.abilities.map(a => this.abilities.idOf(a)), aliases: [...(this.aliases.get(c) ?? [])].map(([alias,a]) => [alias, this.abilities.idOf(a)]) })),
        };
    }
    public restore(value: unknown): void {
        const data = object(value), turns = integer(data.turns);
        const chars = new Catalog<Character>('c'), items = new Catalog<Item>('i'), abilities = new Catalog<Ability>('a');
        const kinds = new Map<Character, string>(), aliases = new Map<Character, Map<string, Ability>>(), abilityKinds = new Map<Ability, string>();
        const usedAliases = new Set<string>();
        for (const raw of array(data.abilities)) {
            const row = object(raw), def = readAbility(row.definition), a = createAbility(def);
            abilities.restore(id(row.id, 'a'), a);
            if (def.kind === 'heal' || def.kind === 'attack') abilityKinds.set(a, `${def.kind}: ${def.amount}`);
        }
        for (const raw of array(data.items)) {
            const row = object(raw), a = row.abilityId === undefined ? undefined : abilities.byId(id(row.abilityId,'a'));
            items.restore(id(row.id,'i'), new Item(required(string(row.name),'name'), readBonus(row.bonus), a));
        }
        for (const raw of array(data.characters)) {
            const row = object(raw), kind = string(row.type), create = this.characterTypes.get(kind);
            if (!create && kind !== 'remote') throw new Error(`Unknown saved character type: ${kind}`);
            const savedName = required(string(row.name),'name');
            const c = kind === 'remote' ? new ImportedCharacter(readProfile(row.profile)) : create!(savedName), state = object(row.state);
            if (c.name !== savedName) throw new Error('Saved profile name mismatch.');
            const equipped = array(row.itemIds).map(k => items.byId(id(k,'i')));
            const known = array(row.abilityIds).map(k => abilities.byId(id(k,'a')));
            c.restore({ health: finite(state.health), guarding: bool(state.guarding) }, equipped, known);
            chars.restore(id(row.id,'c'), c); kinds.set(c, kind);
            const map = new Map<string, Ability>();
            for (const rawAlias of array(row.aliases)) {
                const pair = array(rawAlias), alias = string(pair[0]), a = abilities.byId(id(pair[1],'a'));
                if (pair.length !== 2 || !/^[\w-]+$/.test(alias) || /^a\d+$/.test(alias) || usedAliases.has(alias) || !known.includes(a)) throw new Error('Invalid saved alias.');
                map.set(alias,a); usedAliases.add(alias);
            }
            if (map.size) aliases.set(c,map);
        }
        const game = new Game(chars.all().map(([,c]) => c), turns);
        this.game = game; this.chars = chars; this.items = items; this.abilities = abilities; this.aliases = aliases; this.abilityKinds = abilityKinds; this.kinds = kinds;
    }
    public list(type: string, ref?: string): string {
        const owners = (predicate: (actor: Character) => boolean) => this.chars.all().filter(([, c]) => predicate(c)).map(([id,c]) => `${id}:${c.name}`).join(', ') || 'none';
        if (type === 'char') {
            const entries = ref === undefined ? this.chars.all() : [this.chars.get(ref)];
            return entries.map(([id, c]) => `[${id}] ${new CharacterDto(c).render()}${ref === undefined ? '' : `\nType: ${c.constructor.name}; active: ${c.isActive}; items: ${c.items.map(i => i.name).join(', ') || 'none'}; abilities: ${this.abilities.all().filter(([,a]) => c.abilities.includes(a)).map(([aid,a]) => `${aid}:${a.name}`).join(', ')}; aliases: ${[...(this.aliases.get(c) ?? [])].map(([alias,a]) => `${alias}:${a.name}`).join(', ') || 'none'}; game turns: ${this.game.turn}`}`).join('\n') || '(empty)';
        }
        if (type === 'item') {
            const entries = ref === undefined ? this.items.all() : [this.items.get(ref)];
            return entries.map(([id,i]) => `[${id}] ${i.name}; equipped by: ${owners(c => c.items.includes(i))}${ref === undefined ? '' : `; bonuses: ${JSON.stringify(i.bonus)}; granted ability: ${i.ability?.name ?? 'none'}`}`).join('\n') || '(empty)';
        }
        if (type === 'ability') {
            const aliasAbility = ref === undefined ? undefined : [...this.aliases.values()].map(m => m.get(ref)).find(Boolean);
            const entries = ref === undefined ? this.abilities.all() : [aliasAbility ? this.abilities.all().find(([,a]) => a === aliasAbility)! : this.abilities.get(ref)];
            return entries.map(([id,a]) => `[${id}] ${a.name}; available to: ${owners(c => c.abilities.includes(a))}${ref === undefined ? '' : `; effect: ${this.abilityKinds.get(a) ?? 'built-in'}; aliases: ${[...this.aliases.entries()].flatMap(([c,m]) => [...m].filter(([,v]) => v === a).map(([k]) => `${c.name}:${k}`)).join(', ') || 'none'}`}`).join('\n') || '(empty)';
        }
        throw new Error('Expected char, item or ability.');
    }
}
export function registerCharacterActions(reg: CommandRegistry, session: CharacterSession): void {
    reg.register('create', 'create <char|item|ability>', (r, io) => session.create(required(r.args[0], 'type'), io));
    reg.register('add', 'add --char_id <id/name> --id <id/name> [--type item|ability] [--ability_id alias]', (r, io) => io.log(session.add(required(option(r,'char_id'), 'char_id'), required(option(r,'id'), 'id'), option(r,'type'), option(r,'ability_id'))), [], ['char_id','id','type','ability_id']);
    reg.register('act', 'act <attack|heal|ability> <actor> <target> [--id <id/name>]', (r, io) => io.log(session.act(required(r.args[0], 'action'), required(r.args[1], 'actor'), required(r.args[2], 'target'), option(r,'id'))), [], ['id']);
}
export function registerCharacterInformation(reg: CommandRegistry, session: CharacterSession): void {
    reg.register('ls', 'ls <char|item|ability> [--id <id/name>]', (r, io) => io.log(session.list(required(r.args[0], 'type'), option(r,'id'))), [], ['id']);
}

/** Backward-compatible registration for other clients. */
export function registerCharacters(reg: CommandRegistry, session: CharacterSession): void {
    registerCharacterActions(reg, session);
    registerCharacterInformation(reg, session);
}
