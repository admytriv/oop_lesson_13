"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Text = void 0;
const tree_iterator_1 = require("./patterns/tree-iterator");
const text_format_1 = require("../core/text-format");
const container_1 = require("./container");
const heading_1 = require("./heading");
/** Root container; retains the original document API. */
class Text extends container_1.Container {
    title;
    constructor(title) {
        super();
        this.title = title;
    }
    add(element) {
        this.addChild(element);
    }
    accept(visitor) { return visitor.visitRoot(this); }
    toModel() { return { kind: 'root', title: this.title }; }
    render() {
        return (0, text_format_1.formatText)(this.toModel(), this.renderChildren());
    }
    tableOfContents() {
        const lines = [];
        for (const { node, depth } of new tree_iterator_1.TextTree(this)) {
            if (depth > 0 && node instanceof heading_1.Heading) {
                lines.push(`${'  '.repeat(node.level - 1)}${node.title}`);
            }
        }
        return lines.join('\n');
    }
}
exports.Text = Text;
