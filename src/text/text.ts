import { TextTree } from './patterns/tree-iterator';
import type { TextVisitor } from './patterns/text-visitor';
import { formatText } from '../core/text-format';
import type { TextContent } from '../core/models';
import { Container } from './container';
import { Heading } from './heading';
import { IText } from './text-element';

/** Root container; retains the original document API. */
export class Text extends Container {
    public constructor(public readonly title?: string) {
        super();
    }

    public add(element: IText): void {
        this.addChild(element);
    }

    public accept<T>(visitor: TextVisitor<T>): T { return visitor.visitRoot(this); }

    public toModel(): TextContent { return { kind: 'root', title: this.title }; }

    public override render(): string {
        return formatText(this.toModel(), this.renderChildren());
    }

    public tableOfContents(): string {
        const lines: string[] = [];
        for (const { node, depth } of new TextTree(this)) {
            if (depth > 0 && node instanceof Heading) {
                lines.push(`${'  '.repeat(node.level - 1)}${node.title}`);
            }
        }
        return lines.join('\n');
    }
}
