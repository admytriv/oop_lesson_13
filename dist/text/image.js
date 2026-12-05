"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Image = void 0;
const text_format_1 = require("../core/text-format");
const leaf_1 = require("./leaf");
class Image extends leaf_1.Leaf {
    source;
    constructor(source, alt) {
        super(alt);
        this.source = source;
    }
    accept(visitor) { return visitor.visitImage(this); }
    toModel() { return { kind: 'image', content: this.content, source: this.source }; }
    render() {
        return (0, text_format_1.formatText)(this.toModel());
    }
}
exports.Image = Image;
