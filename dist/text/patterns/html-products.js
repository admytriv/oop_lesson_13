"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HtmlImage = exports.HtmlLink = exports.HtmlParagraph = exports.HtmlHeading = exports.HtmlText = void 0;
const text_1 = require("../text");
const heading_1 = require("../heading");
const paragraph_1 = require("../paragraph");
const link_1 = require("../link");
const image_1 = require("../image");
function escapeHtml(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return value.replace(/[&<>"']/g, char => entities[char]);
}
/** Accept relative paths and ordinary web URLs; never emit executable URL schemes. */
function escapeUrl(value, allowMail = false) {
    const normalized = value.trim();
    if (/[\u0000-\u0020\u007f]/.test(normalized))
        throw new Error('URL contains whitespace or control characters.');
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(normalized)?.[1].toLowerCase();
    if (scheme && !['http', 'https', ...(allowMail ? ['mailto'] : [])].includes(scheme)) {
        throw new Error('Unsupported HTML URL scheme.');
    }
    return escapeHtml(normalized);
}
/** HTML family: the same node contracts, with format-specific rendering. */
class HtmlText extends text_1.Text {
    render() {
        const title = this.title ? `<h1>${escapeHtml(this.title)}</h1>\n` : '';
        return `<article>\n${title}${this.renderChildren()}\n</article>`;
    }
}
exports.HtmlText = HtmlText;
class HtmlHeading extends heading_1.Heading {
    render() {
        const title = `<h${this.level}>${escapeHtml(this.title)}</h${this.level}>`;
        return `<section>\n${title}${this.children.length ? '\n' + this.renderChildren() : ''}\n</section>`;
    }
}
exports.HtmlHeading = HtmlHeading;
class HtmlParagraph extends paragraph_1.Paragraph {
    render() { return `<p>${escapeHtml(this.content)}</p>`; }
}
exports.HtmlParagraph = HtmlParagraph;
class HtmlLink extends link_1.Link {
    render() {
        const model = this.toModel();
        if (model.kind !== 'link')
            throw new Error('Invalid link model.');
        return `<a href="${escapeUrl(model.url, true)}">${escapeHtml(model.content)}</a>`;
    }
}
exports.HtmlLink = HtmlLink;
class HtmlImage extends image_1.Image {
    render() {
        const model = this.toModel();
        if (model.kind !== 'image')
            throw new Error('Invalid image model.');
        return `<img src="${escapeUrl(model.source)}" alt="${escapeHtml(model.content)}">`;
    }
}
exports.HtmlImage = HtmlImage;
