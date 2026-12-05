import type { Repository } from '../../data/repository';
import type { Mode } from '../../data/models';
import { CommandRegistry, required } from '../command';
interface Persistable { snapshot(): unknown; restore(value: unknown): void; }
export function registerPersistence(reg: CommandRegistry, mode: Mode, session: Persistable, repo: Repository): void {
    reg.register('save', 'save <name>', (r,io) => { const name = required(r.args[0],'name'); repo.save(mode,name,session.snapshot()); io.log(`Saved: ${name}`); });
    reg.register('load', 'load <name>', (r,io) => { const name = required(r.args[0],'name'); session.restore(repo.load(mode,name)); io.log(`Loaded: ${name}`); });
    reg.register('saves', 'saves', (_,io) => io.log(repo.list(mode).map(s => `${s.name} — ${s.modified}`).join('\n') || '(empty)'));
    reg.register('delete-save', 'delete-save <name>', async (r,io) => { const name = required(r.args[0],'name'); if (!/^(y|yes|так)$/i.test((await io.ask(`Delete save ${name}? [y/N] `)).trim())) { io.log('Cancelled.'); return; } repo.remove(mode,name); io.log(`Deleted: ${name}`); });
}
