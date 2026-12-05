import { Text } from '../text';
import { Heading } from '../heading';
import { Paragraph } from '../paragraph';
import { Link } from '../link';
import { Image } from '../image';

function escapeHtml(value: string): string {
    const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return value.replace(/[&<>"']/g, char => entities[char]);
}

/** Accept relative paths and ordinary web URLs; never emit executable URL schemes. */
function escapeUrl(value: string, allowMail = false): string {
    const normalized = value.trim();
    if (/[\u0000-\u0020\u007f]/.test(normalized)) throw new Error('URL contains whitespace or control characters.');
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(normalized)?.[1].toLowerCase();
    if (scheme && !['http', 'https', ...(allowMail ? ['mailto'] : [])].includes(scheme)) {
        throw new Error('Unsupported HTML URL scheme.');
    }
    return escapeHtml(normalized);
}

/** HTML family: the same node contracts, with format-specific rendering. */
export class HtmlText extends Text {
    public override render(): string {
        const title = this.title ? `<h1>${escapeHtml(this.title)}</h1>\n` : '';
        return `<article>\n${title}${this.renderChildren()}\n</article>`;
    }
}
export class HtmlHeading extends Heading {
    public override render(): string {
        const title = `<h${this.level}>${escapeHtml(this.title)}</h${this.level}>`;
        return `<section>\n${title}${this.children.length ? '\n' + this.renderChildren() : ''}\n</section>`;
    }
}
export class HtmlParagraph extends Paragraph {
    public override render(): string { return `<p>${escapeHtml(this.content)}</p>`; }
}
export class HtmlLink extends Link {
    public override render(): string {
        const model = this.toModel();
        if (model.kind !== 'link') throw new Error('Invalid link model.');
        return `<a href="${escapeUrl(model.url, true)}">${escapeHtml(model.content)}</a>`;
    }
}
export class HtmlImage extends Image {
    public override render(): string {
        const model = this.toModel();
        if (model.kind !== 'image') throw new Error('Invalid image model.');
        return `<img src="${escapeUrl(model.source)}" alt="${escapeHtml(model.content)}">`;
    }
}
