const test = require('node:test');
const assert = require('node:assert/strict');
const { Text, TextElement, Container, Leaf, Heading, Paragraph, Link, Image, TextFactory } = require('../dist/text');

test('containers and leaves implement common rendering contract', () => {
    const root = new Text();
    const section = new Heading('Section');
    const paragraph = new Paragraph('Body');
    assert.ok(root instanceof Container && section instanceof Container);
    assert.ok(paragraph instanceof Leaf && new Link('x', '/x') instanceof Leaf && new Image('/x', 'x') instanceof Leaf);
    assert.ok(section instanceof TextElement && paragraph instanceof TextElement);
    root.addChild(section);
    section.addChild(paragraph);
    assert.equal(root.render(), '# Section\n\nBody');
    assert.equal(String(root), root.render());
});

test('factory builds nested sections and up returns to the parent', () => {
    const factory = new TextFactory('Doc');
    factory.addParagraph('Intro').addHeading('Top').addParagraph('First')
        .addHeading('Inner').addParagraph('Nested').up().addParagraph('End');
    const root = factory.build();
    const top = root.children[1];
    const inner = top.children[1];
    assert.ok(top instanceof Heading && inner instanceof Heading);
    assert.equal(inner.level, 2);
    assert.equal(inner.children.length, 1);
    assert.equal(top.children.length, 3);
    assert.equal(factory.render(), '# Doc\n\nIntro\n\n# Top\n\nFirst\n\n## Inner\n\nNested\n\nEnd');
    assert.equal(root.tableOfContents(), 'Top\n  Inner');
});

test('factory supports link, image and empty paragraph at root', () => {
    const factory = new TextFactory();
    assert.equal(factory.up(), factory);
    factory.addParagraph('').addLink('Link', '/a').addImage('/b', 'Alt');
    assert.equal(String(factory), '\n\n[Link](/a)\n\n![Alt](/b)');
    assert.equal(factory.build().children.length, 3);
});

test('root navigation permits siblings and explicit heading levels', () => {
    const factory = new TextFactory();
    factory.addHeading('A', 2).up().up().addHeading('B', 3);
    assert.equal(factory.build().children.length, 2);
    assert.equal(factory.render(), '## A\n\n### B');
});

test('factory rejects invalid levels without changing the tree', () => {
    const factory = new TextFactory();
    factory.addHeading('Deep', 6);
    assert.throws(() => factory.addHeading('Too deep'), RangeError);
    assert.throws(() => factory.addHeading('Wrong', 2), RangeError);
    assert.equal(factory.render(), '###### Deep');
});

test('container protects its collection and rejects cycles', () => {
    const root = new Text();
    const child = new Heading('Child');
    root.addChild(child);
    assert.throws(() => child.addChild(root), /cycle/);
    assert.throws(() => child.addChild(child), /cycle/);
    root.children.pop();
    assert.equal(root.children.length, 1);
});

test('polymorphic rendering accepts an additional node without container changes', () => {
    class Quote extends Leaf { constructor(content) { super(content); } render() { return `> ${this.content}`; } }
    const root = new Text();
    root.add(new Quote('Example'));
    root.add({ render: () => 'Custom', toString: () => 'Custom' });
    assert.equal(root.render(), '> Example\n\nCustom');
});
