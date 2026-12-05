import { Text } from '../text';
import { Heading } from '../heading';
import { Paragraph } from '../paragraph';
import { Link } from '../link';
import { Image } from '../image';
import { HtmlText, HtmlHeading, HtmlParagraph, HtmlLink, HtmlImage } from './html-products';

/** Abstract Factory: creates a complete family of compatible text products. */
export interface TextProductFactory {
    createRoot(title?: string): Text;
    createHeading(title: string, level: number): Heading;
    createParagraph(content: string): Paragraph;
    createLink(label: string, url: string): Link;
    createImage(source: string, alt: string): Image;
}

export class MarkdownTextFactory implements TextProductFactory {
    public createRoot(title?: string): Text { return new Text(title); }
    public createHeading(title: string, level: number): Heading { return new Heading(title, level); }
    public createParagraph(content: string): Paragraph { return new Paragraph(content); }
    public createLink(label: string, url: string): Link { return new Link(label, url); }
    public createImage(source: string, alt: string): Image { return new Image(source, alt); }
}

export class HtmlTextFactory implements TextProductFactory {
    public createRoot(title?: string): Text { return new HtmlText(title); }
    public createHeading(title: string, level: number): Heading { return new HtmlHeading(title, level); }
    public createParagraph(content: string): Paragraph { return new HtmlParagraph(content); }
    public createLink(label: string, url: string): Link { return new HtmlLink(label, url); }
    public createImage(source: string, alt: string): Image { return new HtmlImage(source, alt); }
}
