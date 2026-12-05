import type { Handler, IO, Request } from '../command';

/** Command: encapsulates a request and its receiver for later execution. */
export interface Command {
    execute(): void | Promise<void>;
}

export class BoundCommand implements Command {
    public constructor(
        private readonly handler: Handler,
        private readonly request: Request,
        private readonly io: IO,
    ) {}

    public execute(): void | Promise<void> {
        // A local reference preserves the ordinary callback calling convention.
        const run = this.handler;
        return run(this.request, this.io);
    }
}
