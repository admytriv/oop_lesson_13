import type { TextVisitor } from './patterns/text-visitor';
import { formatText } from '../core/text-format';
import type { TextContent } from '../core/models';
import { Leaf } from './leaf';

export class Image extends Leaf {
    public constructor(private readonly source: string, alt: string) {
        super(alt);
    }

    public accept<T>(visitor: TextVisitor<T>): T { return visitor.visitImage(this); }

    public toModel(): TextContent { return { kind: 'image', content: this.content, source: this.source }; }

    public override render(): string {
        return formatText(this.toModel());
    }
}
