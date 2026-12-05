"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TextElement = void 0;
/** Base class shared by containers and leaves. */
class TextElement {
    toString() {
        return this.render();
    }
}
exports.TextElement = TextElement;
