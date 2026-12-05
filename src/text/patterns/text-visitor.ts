import type { Text } from '../text';
import type { Heading } from '../heading';
import type { Paragraph } from '../paragraph';
import type { Link } from '../link';
import type { Image } from '../image';

/** Visitor: a new operation on built-in text elements without changing their classes. */
export interface TextVisitor<T> {
    visitRoot(node: Text): T;
    visitHeading(node: Heading): T;
    visitParagraph(node: Paragraph): T;
    visitLink(node: Link): T;
    visitImage(node: Image): T;
}
