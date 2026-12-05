"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Container = void 0;
const text_element_1 = require("./text-element");
/** A node that can contain other text nodes in a defined order. */
class Container extends text_element_1.TextElement {
    elements = [];
    get children() {
        return [...this.elements];
    }
    addChild(element) {
        if (element === this || (element instanceof Container && element.contains(this))) {
            throw new Error('A text tree cannot contain a cycle.');
        }
        this.elements.push(element);
    }
    remove(index) {
        this.checkIndex(index);
        return this.elements.splice(index, 1)[0];
    }
    move(from, to) {
        this.checkIndex(from);
        this.checkIndex(to);
        const element = this.elements.splice(from, 1)[0];
        this.elements.splice(to, 0, element);
    }
    renderChildren() {
        return this.elements.map(element => element.render()).join('\n\n');
    }
    contains(target) {
        return this.elements.some(element => element === target ||
            (element instanceof Container && element.contains(target)));
    }
    checkIndex(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.elements.length) {
            throw new RangeError('Element index is out of range.');
        }
    }
}
exports.Container = Container;
