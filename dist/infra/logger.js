"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConsoleLogger = void 0;
const display_1 = require("./display");
class ConsoleLogger {
    displayer = new display_1.Displayer(message => console.log(message));
    log(message) { this.displayer.display(message); }
}
exports.ConsoleLogger = ConsoleLogger;
