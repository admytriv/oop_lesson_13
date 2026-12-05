"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Link = void 0;
const text_format_1 = require("../core/text-format");
const leaf_1 = require("./leaf");
class Link extends leaf_1.Leaf {
    url;
    constructor(label, url) {
        super(label);
        this.url = url;
    }
    accept(visitor) { return visitor.visitLink(this); }
    toModel() { return { kind: 'link', content: this.content, url: this.url }; }
    render() {
        return (0, text_format_1.formatText)(this.toModel());
    }
}
exports.Link = Link;
