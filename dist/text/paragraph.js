"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Paragraph = void 0;
const text_format_1 = require("../core/text-format");
const leaf_1 = require("./leaf");
class Paragraph extends leaf_1.Leaf {
    constructor(content) {
        super(content);
    }
    accept(visitor) { return visitor.visitParagraph(this); }
    toModel() { return { kind: 'paragraph', content: this.content }; }
    render() {
        return (0, text_format_1.formatText)(this.toModel());
    }
}
exports.Paragraph = Paragraph;
