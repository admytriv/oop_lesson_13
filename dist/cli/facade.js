"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLI = exports.CommandStrategy = void 0;
const command_1 = require("./command");
/** Adapter for existing registration functions; avoids one class per command. */
class CommandStrategy {
    install;
    constructor(install) {
        this.install = install;
    }
    register(registry) { this.install(registry); }
}
exports.CommandStrategy = CommandStrategy;
/** Facade: a single entry point for the presentation layer. */
class CLI {
    registry;
    constructor(registry = new command_1.CommandRegistry()) {
        this.registry = registry;
    }
    useStrategy(strategy) {
        strategy.register(this.registry);
        return this;
    }
    execCommand(raw, io) { return this.registry.execute(raw, io); }
    display(renderer, value, io) { io.log(renderer.render(value)); }
    help() { return this.registry.help(); }
    // Compatibility with the previous public command registry API.
    execute(raw, io) { return this.execCommand(raw, io); }
    prepare(raw, io) { return this.registry.prepare(raw, io); }
}
exports.CLI = CLI;
