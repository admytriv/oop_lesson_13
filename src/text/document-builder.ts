import { Container } from './container';
import { Heading } from './heading';
import { Text } from './text';
import type { IText } from './text-element';
import type { TextProductFactory } from './patterns/product-factory';

/** Builder: constructs a tree step by step using an injected product family. */
export class DocumentBuilder {
    private readonly root: Text;
    private readonly path: Container[];

    public constructor(private readonly products: TextProductFactory, title?: string, root?: Text) {
        this.root = root ?? products.createRoot(title);
        this.path = [this.root];
    }

    public get current(): Container {
        return this.path[this.path.length - 1];
    }

    public addHeading(title: string, level?: number): this {
        const minLevel = this.current instanceof Heading ? this.current.level + 1 : 1;
        return this.addElement(this.products.createHeading(title, level ?? minLevel));
    }

    /** Generic extension point; concrete node types can be registered outside the factory. */
    public addElement(element: IText): this {
        const parent = this.current;
        if (element instanceof Heading && parent instanceof Heading && element.level <= parent.level) {
            throw new RangeError('A nested heading must have a greater level than its parent. Use up() first.');
        }
        parent.addChild(element);
        if (element instanceof Container) this.path.push(element);
        return this;
    }

    public addParagraph(content: string): this { return this.addElement(this.products.createParagraph(content)); }
    public addLink(label: string, url: string): this { return this.addElement(this.products.createLink(label, url)); }
    public addImage(source: string, alt: string): this { return this.addElement(this.products.createImage(source, alt)); }

    public get currentPath(): readonly Container[] { return [...this.path]; }

    public navigate(path: readonly Container[]): void {
        if (path[0] !== this.root || path.some((node, i) => i > 0 && !path[i - 1].children.includes(node))) {
            throw new Error('Invalid document path.');
        }
        this.path.splice(0, this.path.length, ...path);
    }

    /** Returns to the parent section; at the root this is a safe no-op. */
    public up(): this {
        if (this.path.length > 1) this.path.pop();
        return this;
    }

    /** Returns the current document (not a snapshot). */
    public build(): Text {
        return this.root;
    }

    public render(): string {
        return this.root.render();
    }

    public toString(): string {
        return this.render();
    }
}
