import { TextElement } from './text-element';

/** A terminal node with content but no child collection. */
export abstract class Leaf extends TextElement {
    protected constructor(protected readonly content: string) {
        super();
    }
}
