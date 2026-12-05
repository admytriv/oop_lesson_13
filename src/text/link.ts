import type { TextVisitor } from './patterns/text-visitor';
import { formatText } from '../core/text-format';
import type { TextContent } from '../core/models';
import { Leaf } from './leaf';

export class Link extends Leaf {
    public constructor(label: string, private readonly url: string) {
        super(label);
    }

    public accept<T>(visitor: TextVisitor<T>): T { return visitor.visitLink(this); }

    public toModel(): TextContent { return { kind: 'link', content: this.content, url: this.url }; }

    public override render(): string {
        return formatText(this.toModel());
    }
}
