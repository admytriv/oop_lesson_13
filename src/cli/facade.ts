import { CommandRegistry, type IO } from './command';

/** Strategy: each command family owns its registrations. */
export interface ICommandStrategy {
    register(registry: CommandRegistry): void;
}

/** Adapter for existing registration functions; avoids one class per command. */
export class CommandStrategy implements ICommandStrategy {
    public constructor(private readonly install: (registry: CommandRegistry) => void) {}
    public register(registry: CommandRegistry): void { this.install(registry); }
}

export interface IRenderer<T> { render(value: T): string; }

/** Facade: a single entry point for the presentation layer. */
export class CLI {
    public constructor(private readonly registry = new CommandRegistry()) {}
    public useStrategy(strategy: ICommandStrategy): this {
        strategy.register(this.registry);
        return this;
    }
    public execCommand(raw: string, io: IO): Promise<void> { return this.registry.execute(raw, io); }
    public display<T>(renderer: IRenderer<T>, value: T, io: IO): void { io.log(renderer.render(value)); }
    public help(): string { return this.registry.help(); }
    // Compatibility with the previous public command registry API.
    public execute(raw: string, io: IO): Promise<void> { return this.execCommand(raw, io); }
    public prepare(raw: string, io: IO) { return this.registry.prepare(raw, io); }
}
