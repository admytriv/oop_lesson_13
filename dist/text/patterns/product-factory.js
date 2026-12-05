"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HtmlTextFactory = exports.MarkdownTextFactory = void 0;
const text_1 = require("../text");
const heading_1 = require("../heading");
const paragraph_1 = require("../paragraph");
const link_1 = require("../link");
const image_1 = require("../image");
const html_products_1 = require("./html-products");
class MarkdownTextFactory {
    createRoot(title) { return new text_1.Text(title); }
    createHeading(title, level) { return new heading_1.Heading(title, level); }
    createParagraph(content) { return new paragraph_1.Paragraph(content); }
    createLink(label, url) { return new link_1.Link(label, url); }
    createImage(source, alt) { return new image_1.Image(source, alt); }
}
exports.MarkdownTextFactory = MarkdownTextFactory;
class HtmlTextFactory {
    createRoot(title) { return new html_products_1.HtmlText(title); }
    createHeading(title, level) { return new html_products_1.HtmlHeading(title, level); }
    createParagraph(content) { return new html_products_1.HtmlParagraph(content); }
    createLink(label, url) { return new html_products_1.HtmlLink(label, url); }
    createImage(source, alt) { return new html_products_1.HtmlImage(source, alt); }
}
exports.HtmlTextFactory = HtmlTextFactory;
