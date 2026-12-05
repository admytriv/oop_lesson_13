"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentBuilder = void 0;
const container_1 = require("./container");
const heading_1 = require("./heading");
/** Builder: constructs a tree step by step using an injected product family. */
class DocumentBuilder {
    products;
    root;
    path;
    constructor(products, title, root) {
        this.products = products;
        this.root = root ?? products.createRoot(title);
        this.path = [this.root];
    }
    get current() {
        return this.path[this.path.length - 1];
    }
    addHeading(title, level) {
        const minLevel = this.current instanceof heading_1.Heading ? this.current.level + 1 : 1;
        return this.addElement(this.products.createHeading(title, level ?? minLevel));
    }
    /** Generic extension point; concrete node types can be registered outside the factory. */
    addElement(element) {
        const parent = this.current;
        if (element instanceof heading_1.Heading && parent instanceof heading_1.Heading && element.level <= parent.level) {
            throw new RangeError('A nested heading must have a greater level than its parent. Use up() first.');
        }
        parent.addChild(element);
        if (element instanceof container_1.Container)
            this.path.push(element);
        return this;
    }
    addParagraph(content) { return this.addElement(this.products.createParagraph(content)); }
    addLink(label, url) { return this.addElement(this.products.createLink(label, url)); }
    addImage(source, alt) { return this.addElement(this.products.createImage(source, alt)); }
    get currentPath() { return [...this.path]; }
    navigate(path) {
        if (path[0] !== this.root || path.some((node, i) => i > 0 && !path[i - 1].children.includes(node))) {
            throw new Error('Invalid document path.');
        }
        this.path.splice(0, this.path.length, ...path);
    }
    /** Returns to the parent section; at the root this is a safe no-op. */
    up() {
        if (this.path.length > 1)
            this.path.pop();
        return this;
    }
    /** Returns the current document (not a snapshot). */
    build() {
        return this.root;
    }
    render() {
        return this.root.render();
    }
    toString() {
        return this.render();
    }
}
exports.DocumentBuilder = DocumentBuilder;
