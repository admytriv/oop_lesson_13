"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommandRegistry = void 0;
exports.tokenize = tokenize;
exports.parse = parse;
exports.option = option;
exports.required = required;
exports.number = number;
const bound_command_1 = require("./patterns/bound-command");
function tokenize(line) {
    const result = [];
    let token = '', quote = '', started = false;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '\\' && i + 1 < line.length && ['\\', '"', "'", ' '].includes(line[i + 1])) {
            token += line[++i];
            started = true;
        }
        else if (quote) {
            if (c === quote)
                quote = '';
            else
                token += c;
        }
        else if (c === '"' || c === "'") {
            quote = c;
            started = true;
        }
        else if (/\s/.test(c)) {
            if (started)
                result.push(token);
            token = '';
            started = false;
        }
        else {
            token += c;
            started = true;
        }
    }
    if (quote)
        throw new Error('Unclosed quotation mark.');
    if (started)
        result.push(token);
    return result;
}
function parse(tokens, flags = []) {
    const [selector = '', ...rest] = tokens;
    const args = [], options = new Map();
    let positionalOnly = false;
    for (let i = 0; i < rest.length; i++) {
        const token = rest[i];
        if (token === '--' && !positionalOnly) {
            positionalOnly = true;
            continue;
        }
        if (positionalOnly || !/^--?[a-zA-Z]/.test(token)) {
            args.push(token);
            continue;
        }
        const eq = token.indexOf('=');
        const raw = eq === -1 ? token : token.slice(0, eq);
        const key = raw.replace(/^--?/, '');
        if (options.has(key))
            throw new Error(`Duplicate option: ${raw}`);
        if (flags.includes(key)) {
            if (eq !== -1)
                throw new Error(`${raw} is a flag.`);
            options.set(key, true);
        }
        else {
            const value = eq !== -1 ? token.slice(eq + 1) : rest[++i];
            if (value === undefined || (eq === -1 && /^--?[a-zA-Z]/.test(value)))
                throw new Error(`Missing value for ${raw}`);
            options.set(key, value);
        }
    }
    return { selector, args, options };
}
function option(req, key) {
    const value = req.options.get(key);
    if (value === true)
        throw new Error(`Missing value for --${key}`);
    return value;
}
function required(value, label) {
    if (!value?.trim())
        throw new Error(`Required: ${label}`);
    return value.trim();
}
function number(value, label) {
    const n = Number(value);
    if (!value.trim() || !Number.isSafeInteger(n) || n < 0)
        throw new Error(`${label}: expected a nonnegative integer.`);
    return n;
}
class CommandRegistry {
    handlers = new Map();
    register(name, help, run, flags = [], options = []) {
        if (this.handlers.has(name))
            throw new Error(`Duplicate command: ${name}`);
        this.handlers.set(name, { help, run, flags, options });
    }
    help() { return [...this.handlers.values()].map(c => c.help).join('\n'); }
    /** Parses and validates a request before creating an executable command. */
    prepare(line, io) {
        const tokens = tokenize(line);
        if (!tokens.length)
            return;
        const command = this.handlers.get(tokens[0]);
        if (!command)
            throw new Error(`Unknown command: ${tokens[0]}. Use help.`);
        const req = parse(tokens, command.flags);
        for (const key of req.options.keys())
            if (!command.options.includes(key) && !command.flags.includes(key))
                throw new Error(`Unknown option: --${key}`);
        return new bound_command_1.BoundCommand((request, receiver) => command.run(request, receiver), req, io);
    }
    async execute(line, io) {
        await this.prepare(line, io)?.execute();
    }
}
exports.CommandRegistry = CommandRegistry;
