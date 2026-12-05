const readline = require('node:readline');
const { Displayer } = require('../dist/infra/display');
class EndOfInput extends Error {}
function terminal(input = process.stdin, output = process.stdout) {
    const rl = readline.createInterface({input, crlfDelay: Infinity, terminal: Boolean(input.isTTY)});
    const lines = rl[Symbol.asyncIterator]();
    const display = new Displayer(message => output.write(message + '\n'));
    return {
        log: message => display.display(message),
        async ask(prompt) { output.write(prompt); const next = await lines.next(); if (next.done) throw new EndOfInput(); return next.value; },
        close: () => rl.close(),
    };
}
module.exports = { terminal, EndOfInput };
