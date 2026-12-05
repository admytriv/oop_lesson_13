import type { TextVisitor } from './patterns/text-visitor';
import { formatText } from '../core/text-format';
import type { TextContent } from '../core/models';
import { Container } from './container';

/** A section with a Markdown heading and optional nested elements. */
export class Heading extends Container {
    public constructor(
        public readonly title: string,
        public readonly level: number = 1,
    ) {
        super();
        if (!Number.isInteger(level) || level < 1 || level > 6) {
            throw new RangeError('Heading level must be between 1 and 6.');
        }
    }

    public accept<T>(visitor: TextVisitor<T>): T { return visitor.visitHeading(this); }

    public toModel(): TextContent { return { kind: 'heading', title: this.title, level: this.level }; }

    public override render(): string {
        return formatText(this.toModel(), this.renderChildren(), this.children.length > 0);
    }
}
