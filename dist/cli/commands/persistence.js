"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerPersistence = registerPersistence;
const command_1 = require("../command");
function registerPersistence(reg, mode, session, repo) {
    reg.register('save', 'save <name>', (r, io) => { const name = (0, command_1.required)(r.args[0], 'name'); repo.save(mode, name, session.snapshot()); io.log(`Saved: ${name}`); });
    reg.register('load', 'load <name>', (r, io) => { const name = (0, command_1.required)(r.args[0], 'name'); session.restore(repo.load(mode, name)); io.log(`Loaded: ${name}`); });
    reg.register('saves', 'saves', (_, io) => io.log(repo.list(mode).map(s => `${s.name} — ${s.modified}`).join('\n') || '(empty)'));
    reg.register('delete-save', 'delete-save <name>', async (r, io) => { const name = (0, command_1.required)(r.args[0], 'name'); if (!/^(y|yes|так)$/i.test((await io.ask(`Delete save ${name}? [y/N] `)).trim())) {
        io.log('Cancelled.');
        return;
    } repo.remove(mode, name); io.log(`Deleted: ${name}`); });
}
