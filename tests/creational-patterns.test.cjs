const test = require('node:test');
const assert = require('node:assert/strict');
const { DocumentBuilder, MarkdownTextFactory, HtmlTextFactory, TextFactory, Text, Heading, Paragraph, Link, Image, HtmlText, HtmlHeading, HtmlParagraph, HtmlLink, HtmlImage, convertDocument } = require('../dist/text');
const { createRegistry } = require('../dist/cli/application');
const { TextSession } = require('../dist/cli/commands/text');

function documentWith(factory) {
    return new DocumentBuilder(factory, 'Doc').addHeading('Top').addParagraph('Hello')
        .addHeading('Inner').addLink('Site', '/ref').up().addImage('/img.png', 'Image').up();
}

test('Abstract Factory creates all five matching Markdown and HTML products', () => {
    // Arrange
    const markdown = new MarkdownTextFactory(), html = new HtmlTextFactory();
    // Act
    const create = factory => [factory.createRoot('Doc'), factory.createHeading('Top', 1), factory.createParagraph('Text'), factory.createLink('Site', '/ref'), factory.createImage('/img.png', 'Image')];
    // Assert
    assert.deepEqual(create(markdown).map(x => x.constructor), [Text, Heading, Paragraph, Link, Image]);
    assert.deepEqual(create(html).map(x => x.constructor), [HtmlText, HtmlHeading, HtmlParagraph, HtmlLink, HtmlImage]);
});

test('Builder constructs the same nested document with two product families', () => {
    // Arrange / Act
    const markdown = documentWith(new MarkdownTextFactory()), html = documentWith(new HtmlTextFactory());
    // Assert
    assert.equal(markdown.render(), '# Doc\n\n# Top\n\nHello\n\n## Inner\n\n[Site](/ref)\n\n![Image](/img.png)');
    assert.equal(html.render(), '<article>\n<h1>Doc</h1>\n<section>\n<h1>Top</h1>\n<p>Hello</p>\n\n<section>\n<h2>Inner</h2>\n<a href="/ref">Site</a>\n</section>\n\n<img src="/img.png" alt="Image">\n</section>\n</article>');
    assert.equal(html.build().tableOfContents(), markdown.build().tableOfContents());
    assert.equal(html.current, html.build());
});

test('Builder delegates creation to an injected factory rather than concrete constructors', () => {
    // Arrange
    const products = new MarkdownTextFactory();
    const calls = [];
    const recording = Object.fromEntries(['createRoot', 'createHeading', 'createParagraph', 'createLink', 'createImage'].map(name => [name, (...args) => { calls.push([name, ...args]); return products[name](...args); }]));
    // Act
    documentWith(recording);
    // Assert
    assert.deepEqual(calls, [['createRoot', 'Doc'], ['createHeading', 'Top', 1], ['createParagraph', 'Hello'], ['createHeading', 'Inner', 2], ['createLink', 'Site', '/ref'], ['createImage', '/img.png', 'Image']]);
});

test('Independent builders each own a different document root', () => {
    const factory = new HtmlTextFactory();
    const a = new DocumentBuilder(factory, 'A'), b = new DocumentBuilder(factory, 'B');
    a.addParagraph('A only');
    assert.notEqual(a.build(), b.build());
    assert.equal(b.build().children.length, 0);
    assert.equal(a.build(), a.build());
});

test('Builder preserves parent navigation and rejects invalid heading nesting', () => {
    const builder = new DocumentBuilder(new HtmlTextFactory()).addHeading('Deep', 6);
    const before = builder.render();
    assert.throws(() => builder.addHeading('Too deep'), RangeError);
    assert.throws(() => builder.addHeading('Invalid', 5), RangeError);
    assert.equal(builder.render(), before);
    builder.up().up().addHeading('Sibling');
    assert.equal(builder.build().children.length, 2);
});

test('HTML products escape text and attributes and reject executable URL schemes', () => {
    const builder = new DocumentBuilder(new HtmlTextFactory(), '<Title>').addParagraph('<b>&</b>')
        .addLink('"Link"', '/path?a=1&b=2').addImage('/x', '" alt');
    const html = builder.render();
    assert.match(html, /&lt;Title&gt;/);
    assert.match(html, /&lt;b&gt;&amp;&lt;\/b&gt;/);
    assert.match(html, /href="\/path\?a=1&amp;b=2"/);
    assert.match(html, /alt="&quot; alt"/);
    assert.throws(() => new HtmlTextFactory().createLink('bad', 'javascript:example').render(), /scheme/);
    assert.throws(() => new HtmlTextFactory().createImage('java\nscript:example', 'bad').render(), /whitespace/);
});

test('Converting a document copies all built-in nodes without changing source', () => {
    const original = documentWith(new MarkdownTextFactory());
    const before = original.render();
    const converted = convertDocument(original.build(), new HtmlTextFactory());
    assert.equal(converted.render(), documentWith(new HtmlTextFactory()).render());
    assert.notEqual(converted.children[0], original.build().children[0]);
    assert.equal(convertDocument(converted, new MarkdownTextFactory()).render(), before);
    converted.remove(0);
    assert.equal(original.render(), before);
});

test('Conversion refuses unsupported custom nodes rather than silently dropping data', () => {
    const original = new TextFactory().addElement({ render: () => 'Custom', toString: () => 'Custom' });
    assert.throws(() => convertDocument(original.build(), new HtmlTextFactory()), /Unsupported/);
    assert.equal(original.render(), 'Custom');
});

test('CLI export supports both families and leaves navigation and saved data unchanged', async () => {
    // Arrange
    const session = new TextSession();
    const io = { ask: async () => 'Top', log() {} };
    await session.add('container', 'heading', io);
    await session.add('leaf', 'paragraph', { ...io, ask: async () => 'Body' });
    const before = session.snapshot();
    // Act / Assert
    assert.equal(session.export('markdown'), '# Top\n\nBody');
    assert.match(session.export('html'), /<section>\n<h1>Top<\/h1>\n<p>Body<\/p>/);
    assert.equal(session.pwd(), '/Top');
    assert.deepEqual(session.snapshot(), before);
    assert.throws(() => session.export('pdf'), /Unknown export format/);
});

test('CLI registry exposes export and handles format errors', async () => {
    const registry = createRegistry('text');
    const output = [];
    const io = { ask: async () => 'Paragraph', log: value => output.push(value) };
    await registry.execute('add leaf paragraph', io);
    await registry.execute('export html', io);
    assert.match(output.at(-1), /<p>Paragraph<\/p>/);
    await registry.execute('export markdown', io);
    assert.equal(output.at(-1), 'Paragraph');
    await assert.rejects(registry.execute('export', io), /Required/);
    await assert.rejects(registry.execute('export pdf', io), /Unknown export format/);
});
