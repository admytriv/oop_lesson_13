import type { TextVisitor } from './patterns/text-visitor';
import { formatText } from '../core/text-format';
import type { TextContent } from '../core/models';
import { Leaf } from './leaf';

export class Paragraph extends Leaf {
    public constructor(content: string) {
        super(content);
    }

    public accept<T>(visitor: TextVisitor<T>): T { return visitor.visitParagraph(this); }

    public toModel(): TextContent { return { kind: 'paragraph', content: this.content }; }

    public override render(): string {
        return formatText(this.toModel());
    }
}
