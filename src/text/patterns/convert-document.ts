import { Text } from '../text';
import { Heading } from '../heading';
import { Container } from '../container';
import { Paragraph } from '../paragraph';
import { Link } from '../link';
import { Image } from '../image';
import type { IText } from '../text-element';
import type { TextProductFactory } from './product-factory';
import type { TextVisitor } from './text-visitor';

/** Concrete Visitor: rebuilds a document in an injected product family. */
export class ConversionVisitor implements TextVisitor<IText> {
    public constructor(private readonly products: TextProductFactory) {}

    public copy(node: IText): IText {
        // Preserve the old contract: arbitrary IText implementations are not convertible.
        if (node instanceof Text || node instanceof Heading || node instanceof Paragraph || node instanceof Link || node instanceof Image) {
            return node.accept(this);
        }
        throw new Error('Unsupported node for document conversion.');
    }

    private copyChildren(source: Container, result: IText): IText {
        if (result instanceof Container) {
            for (const child of source.children) result.addChild(this.copy(child));
        }
        return result;
    }

    public visitRoot(node: Text): IText {
        const model = node.toModel();
        if (model.kind !== 'root') throw new Error('Invalid root model.');
        return this.copyChildren(node, this.products.createRoot(model.title));
    }
    public visitHeading(node: Heading): IText {
        const model = node.toModel();
        if (model.kind !== 'heading') throw new Error('Invalid heading model.');
        return this.copyChildren(node, this.products.createHeading(model.title, model.level));
    }
    public visitParagraph(node: Paragraph): IText {
        const model = node.toModel();
        if (model.kind !== 'paragraph') throw new Error('Invalid paragraph model.');
        return this.products.createParagraph(model.content);
    }
    public visitLink(node: Link): IText {
        const model = node.toModel();
        if (model.kind !== 'link') throw new Error('Invalid link model.');
        return this.products.createLink(model.content, model.url);
    }
    public visitImage(node: Image): IText {
        const model = node.toModel();
        if (model.kind !== 'image') throw new Error('Invalid image model.');
        return this.products.createImage(model.source, model.content);
    }
}

/** Compatibility facade for existing callers. The visitor never mutates the source. */
export function convertDocument(root: Text, products: TextProductFactory): Text {
    const result = new ConversionVisitor(products).copy(root);
    if (!(result instanceof Text)) throw new Error('Factory did not create a document root.');
    return result;
}
