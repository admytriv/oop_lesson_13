"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Heading = void 0;
const text_format_1 = require("../core/text-format");
const container_1 = require("./container");
/** A section with a Markdown heading and optional nested elements. */
class Heading extends container_1.Container {
    title;
    level;
    constructor(title, level = 1) {
        super();
        this.title = title;
        this.level = level;
        if (!Number.isInteger(level) || level < 1 || level > 6) {
            throw new RangeError('Heading level must be between 1 and 6.');
        }
    }
    accept(visitor) { return visitor.visitHeading(this); }
    toModel() { return { kind: 'heading', title: this.title, level: this.level }; }
    render() {
        return (0, text_format_1.formatText)(this.toModel(), this.renderChildren(), this.children.length > 0);
    }
}
exports.Heading = Heading;
