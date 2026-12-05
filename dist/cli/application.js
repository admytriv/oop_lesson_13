"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startupMode = startupMode;
exports.createCLI = createCLI;
exports.createRegistry = createRegistry;
const genshin_client_1 = require("../infra/genshin-client");
const remote_1 = require("./commands/remote");
const repository_1 = require("../data/repository");
const memory_storage_1 = require("../infra/memory-storage");
const persistence_1 = require("./commands/persistence");
const command_1 = require("./command");
const characters_1 = require("./commands/characters");
const text_1 = require("./commands/text");
const facade_1 = require("./facade");
const character_catalog_1 = require("../core/character-catalog");
const catalog_1 = require("./commands/catalog");
function startupMode(args) {
    const req = (0, command_1.parse)(['program', ...args], ['text', 'chars']);
    if (req.args.length || [...req.options.keys()].some(k => k !== 'text' && k !== 'chars') || req.options.size > 1)
        throw new Error('Usage: npm start -- [--text|--chars]');
    return req.options.has('text') ? 'text' : req.options.has('chars') ? 'chars' : undefined;
}
function configure(mode, cli, repository, catalog, imageBase) {
    if (mode === 'text') {
        const session = new text_1.TextSession();
        cli.useStrategy(new facade_1.CommandStrategy(reg => (0, text_1.registerText)(reg, session)))
            .useStrategy(new facade_1.CommandStrategy(reg => (0, persistence_1.registerPersistence)(reg, mode, session, repository)));
    }
    else {
        const session = new characters_1.CharacterSession(), index = new character_catalog_1.CharacterCatalogService(catalog);
        cli.useStrategy(new facade_1.CommandStrategy(reg => (0, characters_1.registerCharacterActions)(reg, session)))
            .useStrategy(new facade_1.CommandStrategy(reg => (0, characters_1.registerCharacterInformation)(reg, session)))
            .useStrategy(new catalog_1.CatalogInformationStrategy(cli, index, session, new catalog_1.CharacterProfileRenderer(imageBase)))
            .useStrategy(new catalog_1.CatalogInfrastructureStrategy(cli, index))
            .useStrategy(new facade_1.CommandStrategy(reg => (0, remote_1.registerRemote)(reg, session, catalog)))
            .useStrategy(new facade_1.CommandStrategy(reg => (0, persistence_1.registerPersistence)(reg, mode, session, repository)));
    }
    cli.useStrategy(new facade_1.CommandStrategy(reg => reg.register('help', 'help', (_, io) => io.log(cli.help() + '\nexit'))));
    return cli;
}
function createCLI(mode, repository = new repository_1.JsonRepository(new memory_storage_1.MemoryStorage()), catalog = new genshin_client_1.GenshinClient(), imageBase = 'https://genshin.jmp.blue') {
    return configure(mode, new facade_1.CLI(), repository, catalog, imageBase);
}
/** Preserve the registry API used by previous practical assignments. */
function createRegistry(mode, repository = new repository_1.JsonRepository(new memory_storage_1.MemoryStorage()), catalog = new genshin_client_1.GenshinClient()) {
    const registry = new command_1.CommandRegistry();
    configure(mode, new facade_1.CLI(registry), repository, catalog, 'https://genshin.jmp.blue');
    return registry;
}
