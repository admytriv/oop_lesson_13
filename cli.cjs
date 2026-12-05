// Node-specific adapter; domain and command dispatch are TypeScript.
const path = require('node:path');
const { terminal, EndOfInput } = require('./infra/terminal.cjs');
const { FileStorage } = require('./infra/file-storage.cjs');
const { JsonRepository } = require('./dist/data/repository');
const { GenshinClient } = require('./dist/infra/genshin-client');
const { startupMode, createCLI } = require('./dist/cli/application');
async function main() {
    let mode = startupMode(process.argv.slice(2));
    const io = terminal();
    const repository = new JsonRepository(new FileStorage(process.env.OOP_SAVE_FILE || path.join(__dirname, 'data', 'saves.json')));
    try {
        while (!mode) {
            const answer = (await io.ask('Choose mode [text/chars]: ')).trim().toLowerCase();
            if (answer === 'text' || answer === 'chars') mode = answer;
            else if (answer === 'exit') return;
            else io.log('Choose text or chars.');
        }
        const cli = createCLI(mode, repository, new GenshinClient(process.env.OOP_API_URL || undefined), process.env.OOP_IMAGE_URL || process.env.OOP_API_URL || undefined);
        io.log(`Mode: ${mode}. Type help for commands.`);
        while (true) {
            const line = await io.ask('> ');
            if (line.trim() === 'exit') break;
            try { await cli.execCommand(line, io); }
            catch (error) { if (error instanceof EndOfInput) throw error; io.log(`Error: ${error.message}`); }
        }
    } catch (error) { if (!(error instanceof EndOfInput)) throw error; }
    finally { io.close(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
