"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TextTree = void 0;
const container_1 = require("../container");
/** Iterator: a reusable, lazy, pre-order traversal of a Composite tree. */
class TextTree {
    root;
    constructor(root) {
        this.root = root;
    }
    *[Symbol.iterator]() {
        // Each call creates its own generator and traversal state.
        function* walk(node, ancestors) {
            yield { node, depth: ancestors.length, ancestors: Object.freeze([...ancestors]) };
            if (node instanceof container_1.Container) {
                for (const child of node.children)
                    yield* walk(child, [...ancestors, node]);
            }
        }
        yield* walk(this.root, []);
    }
}
exports.TextTree = TextTree;
