"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Leaf = void 0;
const text_element_1 = require("./text-element");
/** A terminal node with content but no child collection. */
class Leaf extends text_element_1.TextElement {
    content;
    constructor(content) {
        super();
        this.content = content;
    }
}
exports.Leaf = Leaf;
