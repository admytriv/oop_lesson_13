"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BoundCommand = void 0;
class BoundCommand {
    handler;
    request;
    io;
    constructor(handler, request, io) {
        this.handler = handler;
        this.request = request;
        this.io = io;
    }
    execute() {
        // A local reference preserves the ordinary callback calling convention.
        const run = this.handler;
        return run(this.request, this.io);
    }
}
exports.BoundCommand = BoundCommand;
