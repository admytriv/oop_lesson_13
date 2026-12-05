"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CharacterSession = void 0;
exports.registerCharacterActions = registerCharacterActions;
exports.registerCharacterInformation = registerCharacterInformation;
exports.registerCharacters = registerCharacters;
const imported_character_1 = require("../../game/imported-character");
const character_report_1 = require("../../core/character-report");
const character_mapper_1 = require("../../data/character-mapper");
const ability_definition_1 = require("../../game/ability-definition");
const character_mapper_2 = require("../../data/character-mapper");
const validation_1 = require("../../data/validation");
const display_1 = require("../../infra/display");
const game_1 = require("../../game");
const command_1 = require("../command");
class Catalog {
    prefix;
    entries = new Map();
    serial = 0;
    constructor(prefix) {
        this.prefix = prefix;
    }
    add(value) {
        const existing = [...this.entries].find(([, v]) => v === value);
        if (existing)
            return existing[0];
        const id = `${this.prefix}${++this.serial}`;
        this.entries.set(id, value);
        return id;
    }
    restore(key, value) {
        (0, validation_1.id)(key, this.prefix);
        if (this.entries.has(key))
            throw new Error(`Duplicate ID: ${key}`);
        this.entries.set(key, value);
        this.serial = Math.max(this.serial, Number(key.slice(1)));
    }
    byId(key) { const value = this.entries.get(key); if (!value)
        throw new Error(`Unknown saved ID: ${key}`); return value; }
    idOf(value) { const entry = this.all().find(([, v]) => v === value); if (!entry)
        throw new Error('Unregistered object.'); return entry[0]; }
    all() { return [...this.entries]; }
    get(query, allowed = () => true) {
        const exact = this.entries.get(query);
        if (exact && allowed(exact))
            return [query, exact];
        const matches = this.all().filter(([, v]) => v.name === query && allowed(v));
        if (matches.length !== 1)
            throw new Error(`Not found or ambiguous: ${query}. Use an ID.`);
        return matches[0];
    }
}
class CharacterSession {
    game = new game_1.Game([]);
    chars = new Catalog('c');
    items = new Catalog('i');
    abilities = new Catalog('a');
    aliases = new Map();
    abilityKinds = new Map();
    kinds = new Map();
    characterTypes = new Map([
        ['warrior', name => new game_1.Warrior(name)], ['healer', name => new game_1.Healer(name)],
    ]);
    registerCharacterType(name, create) {
        if (this.characterTypes.has(name))
            throw new Error(`Duplicate character type: ${name}`);
        this.characterTypes.set(name, create);
    }
    sync(actor) { actor.abilities.forEach(a => this.abilities.add(a)); }
    importCharacter(profile) {
        const character = new imported_character_1.ImportedCharacter((0, character_mapper_1.readProfile)(profile));
        this.kinds.set(character, 'remote');
        const id = this.chars.add(character);
        this.game.register(character);
        this.sync(character);
        return id;
    }
    importWeapon(profile) { return this.items.add((0, imported_character_1.importedItem)(profile)); }
    report(ref) { return (0, character_report_1.characterReport)(this.chars.get(ref)[1]); }
    /** Presentation snapshot: exposes no mutable character or catalog reference. */
    details(ref) {
        const [, c] = this.chars.get(ref);
        return { summary: this.list('char', ref), type: this.kinds.get(c), ...(c instanceof imported_character_1.ImportedCharacter ? { profile: c.profile } : {}) };
    }
    async create(type, io) {
        if (!['char', 'item', 'ability'].includes(type))
            throw new Error('Expected char, item or ability.');
        const name = (0, command_1.required)(await io.ask('Name: '), 'name');
        if (type === 'char') {
            const kind = (0, command_1.required)(await io.ask(`Type (${[...this.characterTypes.keys()].join('|')}): `), 'type');
            const create = this.characterTypes.get(kind);
            if (!create)
                throw new Error('Unknown character type.');
            const character = create(name);
            this.kinds.set(character, kind);
            const id = this.chars.add(character);
            this.game.register(character);
            this.sync(character);
            io.log(`Created ${id}: ${character.name}`);
        }
        else if (type === 'item') {
            const bonus = { maxHealth: (0, command_1.number)((await io.ask('HP bonus [0]: ')) || '0', 'HP'), armor: (0, command_1.number)((await io.ask('Armor bonus [0]: ')) || '0', 'Armor'), attack: (0, command_1.number)((await io.ask('Attack bonus [0]: ')) || '0', 'Attack') };
            const ref = (await io.ask('Granted ability ID/name [none]: ')).trim();
            const ability = ref ? this.abilities.get(ref)[1] : undefined;
            io.log(`Created ${this.items.add(new game_1.Item(name, bonus, ability))}: ${name}`);
        }
        else {
            const kind = (0, command_1.required)(await io.ask('Effect (heal|attack): '), 'effect');
            if (!['heal', 'attack'].includes(kind))
                throw new Error('Unknown effect.');
            const amount = (0, command_1.number)(await io.ask('Game points: '), 'points');
            const effect = (0, ability_definition_1.createAbility)({ name, kind: kind, amount });
            this.abilityKinds.set(effect, `${kind}: ${amount}`);
            io.log(`Created ${this.abilities.add(effect)}: ${name}`);
        }
    }
    add(charRef, ref, kind, alias) {
        const actor = this.chars.get(charRef)[1];
        if (kind && !['item', 'ability'].includes(kind))
            throw new Error('Expected item or ability.');
        const match = (cat) => {
            const exact = cat.all().find(([id]) => id === ref);
            return exact ? [exact] : cat.all().filter(([, v]) => v.name === ref);
        };
        const items = kind === 'ability' ? [] : match(this.items);
        const abilities = kind === 'item' ? [] : match(this.abilities);
        const exactItem = items.find(([id]) => id === ref), exactAbility = abilities.find(([id]) => id === ref);
        const item = exactItem ?? (!exactAbility && items.length + abilities.length === 1 ? items[0] : undefined);
        const ability = exactAbility ?? (!exactItem && items.length + abilities.length === 1 ? abilities[0] : undefined);
        if (item) {
            if (alias)
                throw new Error('Custom ID applies to an ability only.');
            if (item[1].ability && actor.abilities.some(a => a.name === item[1].ability.name && a !== item[1].ability))
                throw new Error('Conflicting ability name.');
            const result = this.game.equip(actor, item[1]);
            this.sync(actor);
            return result;
        }
        if (!ability)
            throw new Error('Item or ability not found or ambiguous; use ID or --type.');
        const [id, value] = ability;
        const aliases = this.aliases.get(actor) ?? new Map();
        if (alias !== undefined) {
            (0, command_1.required)(alias, 'ability_id');
            if (!/^[\w-]+$/.test(alias) || /^a\d+$/.test(alias) || this.abilities.all().some(([key, a]) => key === alias || a.name === alias) || [...this.aliases.values()].some(map => map.has(alias)))
                throw new Error('Custom ability ID is invalid or already taken.');
        }
        actor.learnAbility(value);
        if (alias) {
            aliases.set(alias, value);
            this.aliases.set(actor, aliases);
        }
        return `${actor.name} learns ${value.name} (${alias ?? id}).`;
    }
    act(type, actorRef, targetRef, abilityRef) {
        const actor = this.chars.get(actorRef)[1], target = this.chars.get(targetRef)[1];
        if (type === 'attack')
            return this.game.attack(actor, target);
        if (type === 'heal')
            return this.game.heal(actor, target);
        if (type === 'ability') {
            const ref = (0, command_1.required)(abilityRef, 'ability --id');
            const ability = this.aliases.get(actor)?.get(ref) ?? this.abilities.get(ref, a => actor.abilities.includes(a))[1];
            return this.game.useAbility(actor, ability.name, target);
        }
        throw new Error('Expected attack, heal or ability.');
    }
    snapshot() {
        return {
            turns: this.game.turn,
            abilities: this.abilities.all().map(([id, a]) => ({ id, definition: (0, ability_definition_1.describeAbility)(a) })),
            items: this.items.all().map(([id, i]) => ({ id, name: i.name, bonus: { ...i.bonus }, abilityId: i.ability && this.abilities.idOf(i.ability) })),
            characters: this.chars.all().map(([id, c]) => ({ id, name: c.name, type: this.kinds.get(c), ...(c instanceof imported_character_1.ImportedCharacter ? { profile: c.profile } : {}), state: c.snapshot(), itemIds: c.items.map(i => this.items.idOf(i)), abilityIds: c.abilities.map(a => this.abilities.idOf(a)), aliases: [...(this.aliases.get(c) ?? [])].map(([alias, a]) => [alias, this.abilities.idOf(a)]) })),
        };
    }
    restore(value) {
        const data = (0, validation_1.object)(value), turns = (0, validation_1.integer)(data.turns);
        const chars = new Catalog('c'), items = new Catalog('i'), abilities = new Catalog('a');
        const kinds = new Map(), aliases = new Map(), abilityKinds = new Map();
        const usedAliases = new Set();
        for (const raw of (0, validation_1.array)(data.abilities)) {
            const row = (0, validation_1.object)(raw), def = (0, character_mapper_2.readAbility)(row.definition), a = (0, ability_definition_1.createAbility)(def);
            abilities.restore((0, validation_1.id)(row.id, 'a'), a);
            if (def.kind === 'heal' || def.kind === 'attack')
                abilityKinds.set(a, `${def.kind}: ${def.amount}`);
        }
        for (const raw of (0, validation_1.array)(data.items)) {
            const row = (0, validation_1.object)(raw), a = row.abilityId === undefined ? undefined : abilities.byId((0, validation_1.id)(row.abilityId, 'a'));
            items.restore((0, validation_1.id)(row.id, 'i'), new game_1.Item((0, command_1.required)((0, validation_1.string)(row.name), 'name'), (0, character_mapper_2.readBonus)(row.bonus), a));
        }
        for (const raw of (0, validation_1.array)(data.characters)) {
            const row = (0, validation_1.object)(raw), kind = (0, validation_1.string)(row.type), create = this.characterTypes.get(kind);
            if (!create && kind !== 'remote')
                throw new Error(`Unknown saved character type: ${kind}`);
            const savedName = (0, command_1.required)((0, validation_1.string)(row.name), 'name');
            const c = kind === 'remote' ? new imported_character_1.ImportedCharacter((0, character_mapper_1.readProfile)(row.profile)) : create(savedName), state = (0, validation_1.object)(row.state);
            if (c.name !== savedName)
                throw new Error('Saved profile name mismatch.');
            const equipped = (0, validation_1.array)(row.itemIds).map(k => items.byId((0, validation_1.id)(k, 'i')));
            const known = (0, validation_1.array)(row.abilityIds).map(k => abilities.byId((0, validation_1.id)(k, 'a')));
            c.restore({ health: (0, validation_1.finite)(state.health), guarding: (0, validation_1.bool)(state.guarding) }, equipped, known);
            chars.restore((0, validation_1.id)(row.id, 'c'), c);
            kinds.set(c, kind);
            const map = new Map();
            for (const rawAlias of (0, validation_1.array)(row.aliases)) {
                const pair = (0, validation_1.array)(rawAlias), alias = (0, validation_1.string)(pair[0]), a = abilities.byId((0, validation_1.id)(pair[1], 'a'));
                if (pair.length !== 2 || !/^[\w-]+$/.test(alias) || /^a\d+$/.test(alias) || usedAliases.has(alias) || !known.includes(a))
                    throw new Error('Invalid saved alias.');
                map.set(alias, a);
                usedAliases.add(alias);
            }
            if (map.size)
                aliases.set(c, map);
        }
        const game = new game_1.Game(chars.all().map(([, c]) => c), turns);
        this.game = game;
        this.chars = chars;
        this.items = items;
        this.abilities = abilities;
        this.aliases = aliases;
        this.abilityKinds = abilityKinds;
        this.kinds = kinds;
    }
    list(type, ref) {
        const owners = (predicate) => this.chars.all().filter(([, c]) => predicate(c)).map(([id, c]) => `${id}:${c.name}`).join(', ') || 'none';
        if (type === 'char') {
            const entries = ref === undefined ? this.chars.all() : [this.chars.get(ref)];
            return entries.map(([id, c]) => `[${id}] ${new display_1.CharacterDto(c).render()}${ref === undefined ? '' : `\nType: ${c.constructor.name}; active: ${c.isActive}; items: ${c.items.map(i => i.name).join(', ') || 'none'}; abilities: ${this.abilities.all().filter(([, a]) => c.abilities.includes(a)).map(([aid, a]) => `${aid}:${a.name}`).join(', ')}; aliases: ${[...(this.aliases.get(c) ?? [])].map(([alias, a]) => `${alias}:${a.name}`).join(', ') || 'none'}; game turns: ${this.game.turn}`}`).join('\n') || '(empty)';
        }
        if (type === 'item') {
            const entries = ref === undefined ? this.items.all() : [this.items.get(ref)];
            return entries.map(([id, i]) => `[${id}] ${i.name}; equipped by: ${owners(c => c.items.includes(i))}${ref === undefined ? '' : `; bonuses: ${JSON.stringify(i.bonus)}; granted ability: ${i.ability?.name ?? 'none'}`}`).join('\n') || '(empty)';
        }
        if (type === 'ability') {
            const aliasAbility = ref === undefined ? undefined : [...this.aliases.values()].map(m => m.get(ref)).find(Boolean);
            const entries = ref === undefined ? this.abilities.all() : [aliasAbility ? this.abilities.all().find(([, a]) => a === aliasAbility) : this.abilities.get(ref)];
            return entries.map(([id, a]) => `[${id}] ${a.name}; available to: ${owners(c => c.abilities.includes(a))}${ref === undefined ? '' : `; effect: ${this.abilityKinds.get(a) ?? 'built-in'}; aliases: ${[...this.aliases.entries()].flatMap(([c, m]) => [...m].filter(([, v]) => v === a).map(([k]) => `${c.name}:${k}`)).join(', ') || 'none'}`}`).join('\n') || '(empty)';
        }
        throw new Error('Expected char, item or ability.');
    }
}
exports.CharacterSession = CharacterSession;
function registerCharacterActions(reg, session) {
    reg.register('create', 'create <char|item|ability>', (r, io) => session.create((0, command_1.required)(r.args[0], 'type'), io));
    reg.register('add', 'add --char_id <id/name> --id <id/name> [--type item|ability] [--ability_id alias]', (r, io) => io.log(session.add((0, command_1.required)((0, command_1.option)(r, 'char_id'), 'char_id'), (0, command_1.required)((0, command_1.option)(r, 'id'), 'id'), (0, command_1.option)(r, 'type'), (0, command_1.option)(r, 'ability_id'))), [], ['char_id', 'id', 'type', 'ability_id']);
    reg.register('act', 'act <attack|heal|ability> <actor> <target> [--id <id/name>]', (r, io) => io.log(session.act((0, command_1.required)(r.args[0], 'action'), (0, command_1.required)(r.args[1], 'actor'), (0, command_1.required)(r.args[2], 'target'), (0, command_1.option)(r, 'id'))), [], ['id']);
}
function registerCharacterInformation(reg, session) {
    reg.register('ls', 'ls <char|item|ability> [--id <id/name>]', (r, io) => io.log(session.list((0, command_1.required)(r.args[0], 'type'), (0, command_1.option)(r, 'id'))), [], ['id']);
}
/** Backward-compatible registration for other clients. */
function registerCharacters(reg, session) {
    registerCharacterActions(reg, session);
    registerCharacterInformation(reg, session);
}
