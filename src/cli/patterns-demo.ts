import { DocumentBuilder, MarkdownTextFactory, HtmlTextFactory, type TextProductFactory } from '../text';

function createDocument(factory: TextProductFactory): string {
    return new DocumentBuilder(factory, 'Course notes')
        .addHeading('Design patterns')
        .addParagraph('One tree, two output formats.')
        .addHeading('Creational patterns')
        .addParagraph('Abstract Factory and Builder.')
        .up().addLink('Reference', 'https://example.org/patterns')
        .up().addImage('/diagram.png', 'Tree diagram')
        .render();
}
console.log('--- Markdown ---');
console.log(createDocument(new MarkdownTextFactory()));
console.log('\n--- HTML ---');
console.log(createDocument(new HtmlTextFactory()));
