"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TextSession = exports.TextNodeRegistry = void 0;
exports.defaultTextNodes = defaultTextNodes;
exports.registerText = registerText;
const tree_iterator_1 = require("../../text/patterns/tree-iterator");
const text_1 = require("../../text");
const text_mapper_1 = require("../../data/text-mapper");
const validation_1 = require("../../data/validation");
const display_1 = require("../../infra/display");
const text_2 = require("../../text");
const command_1 = require("../command");
/** Extensible registry of text node creators. */
class TextNodeRegistry {
    creators = new Map();
    register(category, type, creator) {
        const key = `${category}:${type}`;
        if (this.creators.has(key))
            throw new Error(`Duplicate node type: ${key}`);
        this.creators.set(key, creator);
    }
    async create(category, type, io, parent) {
        const creator = this.creators.get(`${category}:${type}`);
        if (!creator)
            throw new Error(`Unknown type. Available: ${[...this.creators.keys()].join(', ')}`);
        const result = await creator(io, parent);
        if ((result.node instanceof text_2.Container) !== (category === 'container'))
            throw new Error('Wrong node category.');
        return result;
    }
}
exports.TextNodeRegistry = TextNodeRegistry;
function defaultTextNodes() {
    const products = new text_1.MarkdownTextFactory();
    const nodes = new TextNodeRegistry();
    nodes.register('container', 'heading', async (io, parent) => {
        const name = (0, command_1.required)(await io.ask('Heading title: '), 'title');
        if (name.includes('/') || ['.', '..'].includes(name))
            throw new Error('Heading name cannot contain / or be . or ..');
        return { name, node: products.createHeading(name, parent instanceof text_2.Heading ? parent.level + 1 : 1) };
    });
    nodes.register('leaf', 'paragraph', async (io) => {
        const content = await io.ask('Paragraph text: ');
        return { name: content || 'paragraph', node: products.createParagraph(content) };
    });
    nodes.register('leaf', 'link', async (io) => {
        const name = (0, command_1.required)(await io.ask('Link label: '), 'label');
        return { name, node: products.createLink(name, (0, command_1.required)(await io.ask('URL: '), 'URL')) };
    });
    nodes.register('leaf', 'image', async (io) => {
        const source = (0, command_1.required)(await io.ask('Image source: '), 'source');
        const name = await io.ask('Alt text: ');
        return { name: name || 'image', node: products.createImage(source, name) };
    });
    return nodes;
}
class TextSession {
    creators;
    factory = new text_2.TextFactory();
    metadata = new WeakMap();
    serial = 0;
    constructor(creators = defaultTextNodes()) {
        this.creators = creators;
        this.mark(this.factory.build(), 'root');
    }
    mark(node, name) { this.metadata.set(node, { id: `t${++this.serial}`, name }); }
    meta(node) { const m = this.metadata.get(node); if (!m)
        throw new Error('Unregistered node.'); return m; }
    pwd() { return '/' + this.factory.currentPath.slice(1).map(n => this.meta(n).name).join('/'); }
    async add(category, type, io) {
        const { node, name } = await this.creators.create(category, type, io, this.factory.current);
        if (node instanceof text_2.Container && this.factory.current.children.some(n => n instanceof text_2.Container && this.meta(n).name === name))
            throw new Error('Duplicate sibling heading name.');
        this.factory.addElement(node);
        this.mark(node, name);
        io.log(`Created ${this.meta(node).id}: ${name}`);
    }
    print(whole, ids) {
        const node = whole ? this.factory.build() : this.factory.current;
        if (!ids)
            return new display_1.TextDto(node).render();
        const lines = [];
        for (const { node: n, depth } of new tree_iterator_1.TextTree(node)) {
            const m = this.meta(n);
            lines.push(`${'  '.repeat(depth)}[${m.id}] ${n instanceof text_2.Container ? m.name : n.render()}`);
        }
        return lines.join('\n');
    }
    /** Export the full document without changing its current position or storage model. */
    export(format) {
        if (format === 'markdown')
            return (0, text_1.convertDocument)(this.factory.build(), new text_1.MarkdownTextFactory()).render();
        if (format === 'html')
            return (0, text_1.convertDocument)(this.factory.build(), new text_1.HtmlTextFactory()).render();
        throw new Error('Unknown export format. Use markdown or html.');
    }
    up() { this.factory.up(); }
    cd(path, id) {
        if (id !== undefined) {
            let found;
            for (const { node, ancestors } of new tree_iterator_1.TextTree(this.factory.build())) {
                if (node instanceof text_2.Container && this.meta(node).id === id) {
                    found = [...ancestors, node];
                    break;
                }
            }
            if (!found)
                throw new Error(`Container not found: ${id}`);
            this.factory.navigate(found);
            return;
        }
        const value = (0, command_1.required)(path, 'path');
        const target = value.startsWith('/') ? [this.factory.build()] : [...this.factory.currentPath];
        for (const part of value.split('/').filter(Boolean)) {
            if (part === '.')
                continue;
            if (part === '..') {
                if (target.length > 1)
                    target.pop();
                continue;
            }
            const child = target[target.length - 1].children.find(n => n instanceof text_2.Container && this.meta(n).name === part);
            if (!(child instanceof text_2.Container))
                throw new Error(`Container not found: ${part}`);
            target.push(child);
        }
        this.factory.navigate(target);
    }
    snapshot() {
        const walk = (node) => ({ ...this.meta(node), model: (0, text_mapper_1.describeText)(node), children: node instanceof text_2.Container ? node.children.map(walk) : [] });
        return { root: walk(this.factory.build()), currentId: this.meta(this.factory.current).id, serial: this.serial };
    }
    restore(value) {
        const data = (0, validation_1.object)(value), serial = (0, validation_1.integer)(data.serial), currentId = (0, validation_1.id)(data.currentId, 't');
        const metadata = new WeakMap();
        const seen = new Set();
        let current;
        const walk = (value, path) => {
            const row = (0, validation_1.object)(value), key = (0, validation_1.id)(row.id, 't'), name = (0, validation_1.string)(row.name);
            if (seen.has(key) || Number(key.slice(1)) > serial)
                throw new Error('Duplicate or out-of-range text ID.');
            seen.add(key);
            const node = (0, text_mapper_1.restoreText)(row.model, path.length === 0), children = (0, validation_1.array)(row.children);
            metadata.set(node, { id: key, name });
            if (node instanceof text_2.Container) {
                if (node instanceof text_2.Heading && (!name.trim() || name !== node.title || name.includes('/') || ['.', '..'].includes(name)))
                    throw new Error('Invalid heading name.');
                const parent = path[path.length - 1];
                if (node instanceof text_2.Heading && parent instanceof text_2.Heading && node.level <= parent.level)
                    throw new Error('Invalid heading level.');
                const next = [...path, node];
                if (key === currentId)
                    current = next;
                const names = new Set();
                for (const child of children) {
                    const c = walk(child, next);
                    if (c instanceof text_2.Container) {
                        const n = metadata.get(c).name;
                        if (names.has(n))
                            throw new Error('Duplicate heading name.');
                        names.add(n);
                    }
                    node.addChild(c);
                }
            }
            else if (children.length)
                throw new Error('A leaf cannot have children.');
            return node;
        };
        const root = walk(data.root, []);
        if (!(root instanceof text_1.Text) || !current)
            throw new Error('Invalid saved document position.');
        const factory = new text_2.TextFactory(undefined, root);
        factory.navigate(current);
        this.factory = factory;
        this.metadata = metadata;
        this.serial = serial;
    }
    async remove(name, io) {
        const path = this.factory.currentPath;
        let parent = this.factory.current;
        let selected;
        if (name === undefined) {
            if (path.length === 1)
                throw new Error('Cannot remove root.');
            selected = parent;
            parent = path[path.length - 2];
        }
        else {
            const byId = parent.children.find(n => this.meta(n).id === name);
            const matches = byId ? [byId] : parent.children.filter(n => this.meta(n).name === name);
            if (matches.length !== 1)
                throw new Error('Element not found or ambiguous; use its ID.');
            selected = matches[0];
        }
        if (!/^(y|yes|так)$/i.test((await io.ask(`Remove ${this.meta(selected).name}? [y/N] `)).trim())) {
            io.log('Cancelled.');
            return;
        }
        parent.remove(parent.children.indexOf(selected));
        if (name === undefined)
            this.factory.navigate(path.slice(0, -1));
        io.log('Removed.');
    }
}
exports.TextSession = TextSession;
function registerText(reg, session) {
    reg.register('export', 'export <markdown|html>', (r, io) => io.log(session.export((0, command_1.required)(r.args[0], 'format'))));
    reg.register('pwd', 'pwd', (_, io) => io.log(session.pwd()));
    reg.register('print', 'print [--whole] [--id]', (r, io) => io.log(session.print(r.options.has('whole'), r.options.has('id'))), ['whole', 'id']);
    reg.register('add', 'add <container|leaf> <type>', (r, io) => session.add((0, command_1.required)(r.args[0], 'category'), (0, command_1.required)(r.args[1], 'type'), io));
    reg.register('rm', 'rm [name|id]', (r, io) => session.remove(r.args[0], io));
    reg.register('up', 'up', () => session.up());
    reg.register('cd', 'cd <path> | --id <container_id>', r => session.cd(r.args[0], (0, command_1.option)(r, 'id')), [], ['id']);
}
