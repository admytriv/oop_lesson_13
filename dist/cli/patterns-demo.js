"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const text_1 = require("../text");
function createDocument(factory) {
    return new text_1.DocumentBuilder(factory, 'Course notes')
        .addHeading('Design patterns')
        .addParagraph('One tree, two output formats.')
        .addHeading('Creational patterns')
        .addParagraph('Abstract Factory and Builder.')
        .up().addLink('Reference', 'https://example.org/patterns')
        .up().addImage('/diagram.png', 'Tree diagram')
        .render();
}
console.log('--- Markdown ---');
console.log(createDocument(new text_1.MarkdownTextFactory()));
console.log('\n--- HTML ---');
console.log(createDocument(new text_1.HtmlTextFactory()));
