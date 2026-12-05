import { BoundCommand, type Command } from './patterns/bound-command';

/** Core interpreter depends only on these contracts, not on either domain. */
export interface IO { ask(prompt: string): Promise<string>; log(message: string): void; }
export interface Request { selector: string; args: string[]; options: ReadonlyMap<string, string | true>; }
export type Handler = (request: Request, io: IO) => void | Promise<void>;

export function tokenize(line: string): string[] {
    const result: string[] = [];
    let token = '', quote = '', started = false;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '\\' && i + 1 < line.length && ['\\', '"', "'", ' '].includes(line[i + 1])) {
            token += line[++i]; started = true;
        } else if (quote) {
            if (c === quote) quote = ''; else token += c;
        } else if (c === '"' || c === "'") { quote = c; started = true; }
        else if (/\s/.test(c)) {
            if (started) result.push(token);
            token = ''; started = false;
        } else { token += c; started = true; }
    }
    if (quote) throw new Error('Unclosed quotation mark.');
    if (started) result.push(token);
    return result;
}

export function parse(tokens: readonly string[], flags: readonly string[] = []): Request {
    const [selector = '', ...rest] = tokens;
    const args: string[] = [], options = new Map<string, string | true>();
    let positionalOnly = false;
    for (let i = 0; i < rest.length; i++) {
        const token = rest[i];
        if (token === '--' && !positionalOnly) { positionalOnly = true; continue; }
        if (positionalOnly || !/^--?[a-zA-Z]/.test(token)) { args.push(token); continue; }
        const eq = token.indexOf('=');
        const raw = eq === -1 ? token : token.slice(0, eq);
        const key = raw.replace(/^--?/, '');
        if (options.has(key)) throw new Error(`Duplicate option: ${raw}`);
        if (flags.includes(key)) {
            if (eq !== -1) throw new Error(`${raw} is a flag.`);
            options.set(key, true);
        } else {
            const value = eq !== -1 ? token.slice(eq + 1) : rest[++i];
            if (value === undefined || (eq === -1 && /^--?[a-zA-Z]/.test(value))) throw new Error(`Missing value for ${raw}`);
            options.set(key, value);
        }
    }
    return { selector, args, options };
}

export function option(req: Request, key: string): string | undefined {
    const value = req.options.get(key);
    if (value === true) throw new Error(`Missing value for --${key}`);
    return value;
}
export function required(value: string | undefined, label: string): string {
    if (!value?.trim()) throw new Error(`Required: ${label}`);
    return value.trim();
}
export function number(value: string, label: string): number {
    const n = Number(value);
    if (!value.trim() || !Number.isSafeInteger(n) || n < 0) throw new Error(`${label}: expected a nonnegative integer.`);
    return n;
}
export class CommandRegistry {
    private readonly handlers = new Map<string, { help: string; run: Handler; flags: readonly string[]; options: readonly string[] }>();
    public register(name: string, help: string, run: Handler, flags: readonly string[] = [], options: readonly string[] = []): void {
        if (this.handlers.has(name)) throw new Error(`Duplicate command: ${name}`);
        this.handlers.set(name, { help, run, flags, options });
    }
    public help(): string { return [...this.handlers.values()].map(c => c.help).join('\n'); }
    /** Parses and validates a request before creating an executable command. */
    public prepare(line: string, io: IO): Command | undefined {
        const tokens = tokenize(line);
        if (!tokens.length) return;
        const command = this.handlers.get(tokens[0]);
        if (!command) throw new Error(`Unknown command: ${tokens[0]}. Use help.`);
        const req = parse(tokens, command.flags);
        for (const key of req.options.keys()) if (!command.options.includes(key) && !command.flags.includes(key)) throw new Error(`Unknown option: --${key}`);
        return new BoundCommand((request, receiver) => command.run(request, receiver), req, io);
    }
    public async execute(line: string, io: IO): Promise<void> {
        await this.prepare(line, io)?.execute();
    }
}
