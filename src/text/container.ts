import { IText, TextElement } from './text-element';

/** A node that can contain other text nodes in a defined order. */
export abstract class Container extends TextElement {
    private readonly elements: IText[] = [];

    public get children(): readonly IText[] {
        return [...this.elements];
    }

    public addChild(element: IText): void {
        if (element === this || (element instanceof Container && element.contains(this))) {
            throw new Error('A text tree cannot contain a cycle.');
        }
        this.elements.push(element);
    }

    public remove(index: number): IText {
        this.checkIndex(index);
        return this.elements.splice(index, 1)[0];
    }

    public move(from: number, to: number): void {
        this.checkIndex(from);
        this.checkIndex(to);
        const element = this.elements.splice(from, 1)[0];
        this.elements.splice(to, 0, element);
    }

    protected renderChildren(): string {
        return this.elements.map(element => element.render()).join('\n\n');
    }

    private contains(target: IText): boolean {
        return this.elements.some(element => element === target ||
            (element instanceof Container && element.contains(target)));
    }

    private checkIndex(index: number): void {
        if (!Number.isInteger(index) || index < 0 || index >= this.elements.length) {
            throw new RangeError('Element index is out of range.');
        }
    }
}
