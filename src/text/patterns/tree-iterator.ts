import { Container } from '../container';
import type { IText } from '../text-element';

export interface TreeEntry {
    readonly node: IText;
    readonly depth: number;
    /** Ancestors, ordered from the traversal root to the immediate parent. */
    readonly ancestors: readonly Container[];
}

/** Iterator: a reusable, lazy, pre-order traversal of a Composite tree. */
export class TextTree implements Iterable<TreeEntry> {
    public constructor(private readonly root: IText) {}

    public *[Symbol.iterator](): IterableIterator<TreeEntry> {
        // Each call creates its own generator and traversal state.
        function* walk(node: IText, ancestors: readonly Container[]): IterableIterator<TreeEntry> {
            yield { node, depth: ancestors.length, ancestors: Object.freeze([...ancestors]) };
            if (node instanceof Container) {
                for (const child of node.children) yield* walk(child, [...ancestors, node]);
            }
        }
        yield* walk(this.root, []);
    }
}
