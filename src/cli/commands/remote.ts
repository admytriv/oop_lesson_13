import type { RemoteCatalog } from '../../core/remote-models';
import type { CharacterSession } from './characters';
import { CommandRegistry, required, option } from '../command';
export function registerRemote(reg: CommandRegistry, session: CharacterSession, catalog: RemoteCatalog): void {
    reg.register('remote-list', 'remote-list <char|weapon>', async (r, io) => {
        const kind = required(r.args[0], 'type');
        if (kind !== 'char' && kind !== 'weapon') throw new Error('Expected char or weapon.');
        io.log((await catalog.list(kind === 'char' ? 'characters' : 'weapons')).join('\n') || '(empty)');
    });
    reg.register('import-char', 'import-char <remote-id>', async (r, io) => {
        const profile = await catalog.character(required(r.args[0], 'remote ID'));
        io.log(`Imported ${session.importCharacter(profile)}: ${profile.name}`);
    });
    reg.register('import-weapon', 'import-weapon <remote-id> [--char_id <id/name>]', async (r, io) => {
        const profile = await catalog.weapon(required(r.args[0], 'remote ID'));
        const id = session.importWeapon(profile);
        io.log(`Imported ${id}: ${profile.name}`);
        const actor = option(r, 'char_id'); if (actor) io.log(session.add(actor, id, 'item'));
    }, [], ['char_id']);
    reg.register('report', 'report <char-id/name>', (r, io) => io.log(session.report(required(r.args[0], 'character'))));
}
