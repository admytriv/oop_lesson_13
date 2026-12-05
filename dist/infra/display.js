"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TextDto = exports.CharacterDto = exports.Displayer = void 0;
const models_1 = require("../core/models");
class Displayer {
    output;
    constructor(output) {
        this.output = output;
    }
    display(value) { this.output(typeof value === 'string' ? value : value.render()); }
}
exports.Displayer = Displayer;
class CharacterDto {
    data;
    constructor(c) { this.data = { name: c.name, health: c.health, stats: { ...c.stats } }; }
    render() { return (0, models_1.formatCharacterSummary)(this.data); }
}
exports.CharacterDto = CharacterDto;
class TextDto {
    content;
    constructor(value) { this.content = value.render(); }
    render() { return this.content; }
}
exports.TextDto = TextDto;
