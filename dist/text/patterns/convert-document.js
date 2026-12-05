"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConversionVisitor = void 0;
exports.convertDocument = convertDocument;
const text_1 = require("../text");
const heading_1 = require("../heading");
const container_1 = require("../container");
const paragraph_1 = require("../paragraph");
const link_1 = require("../link");
const image_1 = require("../image");
/** Concrete Visitor: rebuilds a document in an injected product family. */
class ConversionVisitor {
    products;
    constructor(products) {
        this.products = products;
    }
    copy(node) {
        // Preserve the old contract: arbitrary IText implementations are not convertible.
        if (node instanceof text_1.Text || node instanceof heading_1.Heading || node instanceof paragraph_1.Paragraph || node instanceof link_1.Link || node instanceof image_1.Image) {
            return node.accept(this);
        }
        throw new Error('Unsupported node for document conversion.');
    }
    copyChildren(source, result) {
        if (result instanceof container_1.Container) {
            for (const child of source.children)
                result.addChild(this.copy(child));
        }
        return result;
    }
    visitRoot(node) {
        const model = node.toModel();
        if (model.kind !== 'root')
            throw new Error('Invalid root model.');
        return this.copyChildren(node, this.products.createRoot(model.title));
    }
    visitHeading(node) {
        const model = node.toModel();
        if (model.kind !== 'heading')
            throw new Error('Invalid heading model.');
        return this.copyChildren(node, this.products.createHeading(model.title, model.level));
    }
    visitParagraph(node) {
        const model = node.toModel();
        if (model.kind !== 'paragraph')
            throw new Error('Invalid paragraph model.');
        return this.products.createParagraph(model.content);
    }
    visitLink(node) {
        const model = node.toModel();
        if (model.kind !== 'link')
            throw new Error('Invalid link model.');
        return this.products.createLink(model.content, model.url);
    }
    visitImage(node) {
        const model = node.toModel();
        if (model.kind !== 'image')
            throw new Error('Invalid image model.');
        return this.products.createImage(model.source, model.content);
    }
}
exports.ConversionVisitor = ConversionVisitor;
/** Compatibility facade for existing callers. The visitor never mutates the source. */
function convertDocument(root, products) {
    const result = new ConversionVisitor(products).copy(root);
    if (!(result instanceof text_1.Text))
        throw new Error('Factory did not create a document root.');
    return result;
}
