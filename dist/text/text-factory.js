"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TextFactory = void 0;
const document_builder_1 = require("./document-builder");
const product_factory_1 = require("./patterns/product-factory");
/** Compatibility facade for the original Markdown API (practicals 3–7). */
class TextFactory extends document_builder_1.DocumentBuilder {
    constructor(title, root) {
        super(new product_factory_1.MarkdownTextFactory(), title, root);
    }
}
exports.TextFactory = TextFactory;
