import { DocumentBuilder } from './document-builder';
import { MarkdownTextFactory } from './patterns/product-factory';
import type { Text } from './text';

/** Compatibility facade for the original Markdown API (practicals 3–7). */
export class TextFactory extends DocumentBuilder {
    public constructor(title?: string, root?: Text) {
        super(new MarkdownTextFactory(), title, root);
    }
}
