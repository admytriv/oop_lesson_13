import type { RemoteCatalog } from '../core/remote-models';
import { GenshinClient } from '../infra/genshin-client';
import { registerRemote } from './commands/remote';
import { JsonRepository, type Repository } from '../data/repository';
import { MemoryStorage } from '../infra/memory-storage';
import { registerPersistence } from './commands/persistence';
import { CommandRegistry, parse } from './command';
import { CharacterSession, registerCharacterActions, registerCharacterInformation } from './commands/characters';
import { TextSession, registerText } from './commands/text';
import { CLI, CommandStrategy } from './facade';
import { CharacterCatalogService } from '../core/character-catalog';
import { CatalogInformationStrategy, CatalogInfrastructureStrategy, CharacterProfileRenderer } from './commands/catalog';
export type Mode = 'text' | 'chars';
export function startupMode(args: readonly string[]): Mode | undefined {
    const req = parse(['program', ...args], ['text','chars']);
    if (req.args.length || [...req.options.keys()].some(k => k !== 'text' && k !== 'chars') || req.options.size > 1) throw new Error('Usage: npm start -- [--text|--chars]');
    return req.options.has('text') ? 'text' : req.options.has('chars') ? 'chars' : undefined;
}
function configure(mode: Mode, cli: CLI, repository: Repository, catalog: RemoteCatalog, imageBase: string): CLI {
    if (mode === 'text') {
        const session = new TextSession();
        cli.useStrategy(new CommandStrategy(reg => registerText(reg, session)))
           .useStrategy(new CommandStrategy(reg => registerPersistence(reg, mode, session, repository)));
    } else {
        const session = new CharacterSession(), index = new CharacterCatalogService(catalog);
        cli.useStrategy(new CommandStrategy(reg => registerCharacterActions(reg, session)))
           .useStrategy(new CommandStrategy(reg => registerCharacterInformation(reg, session)))
           .useStrategy(new CatalogInformationStrategy(cli, index, session, new CharacterProfileRenderer(imageBase)))
           .useStrategy(new CatalogInfrastructureStrategy(cli, index))
           .useStrategy(new CommandStrategy(reg => registerRemote(reg, session, catalog)))
           .useStrategy(new CommandStrategy(reg => registerPersistence(reg, mode, session, repository)));
    }
    cli.useStrategy(new CommandStrategy(reg => reg.register('help', 'help', (_,io) => io.log(cli.help() + '\nexit'))));
    return cli;
}
export function createCLI(mode: Mode, repository: Repository = new JsonRepository(new MemoryStorage()), catalog: RemoteCatalog = new GenshinClient(), imageBase = 'https://genshin.jmp.blue'): CLI {
    return configure(mode, new CLI(), repository, catalog, imageBase);
}
/** Preserve the registry API used by previous practical assignments. */
export function createRegistry(mode: Mode, repository: Repository = new JsonRepository(new MemoryStorage()), catalog: RemoteCatalog = new GenshinClient()): CommandRegistry {
    const registry = new CommandRegistry();
    configure(mode, new CLI(registry), repository, catalog, 'https://genshin.jmp.blue');
    return registry;
}
