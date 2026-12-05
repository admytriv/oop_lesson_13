import { TextTree } from '../../text/patterns/tree-iterator';
import { Text, HtmlTextFactory, MarkdownTextFactory, convertDocument } from '../../text';
import type { TextData, TextNodeData } from '../../data/models';
import { describeText, restoreText } from '../../data/text-mapper';
import { object, string, array, integer, id } from '../../data/validation';
import { TextDto } from '../../infra/display';
import { Container, Heading, TextFactory, type IText } from '../../text';
import { CommandRegistry, type IO, option, required } from '../command';

type NodeCreator = (io: IO, parent: Container) => Promise<{ name: string; node: IText }>;
/** Extensible registry of text node creators. */
export class TextNodeRegistry {
    private readonly creators = new Map<string, NodeCreator>();
    public register(category: 'container' | 'leaf', type: string, creator: NodeCreator): void {
        const key = `${category}:${type}`;
        if (this.creators.has(key)) throw new Error(`Duplicate node type: ${key}`);
        this.creators.set(key, creator);
    }
    public async create(category: string, type: string, io: IO, parent: Container) {
        const creator = this.creators.get(`${category}:${type}`);
        if (!creator) throw new Error(`Unknown type. Available: ${[...this.creators.keys()].join(', ')}`);
        const result = await creator(io, parent);
        if ((result.node instanceof Container) !== (category === 'container')) throw new Error('Wrong node category.');
        return result;
    }
}
export function defaultTextNodes(): TextNodeRegistry {
    const products = new MarkdownTextFactory();
    const nodes = new TextNodeRegistry();
    nodes.register('container', 'heading', async (io, parent) => {
        const name = required(await io.ask('Heading title: '), 'title');
        if (name.includes('/') || ['.', '..'].includes(name)) throw new Error('Heading name cannot contain / or be . or ..');
        return { name, node: products.createHeading(name, parent instanceof Heading ? parent.level + 1 : 1) };
    });
    nodes.register('leaf', 'paragraph', async io => {
        const content = await io.ask('Paragraph text: ');
        return { name: content || 'paragraph', node: products.createParagraph(content) };
    });
    nodes.register('leaf', 'link', async io => {
        const name = required(await io.ask('Link label: '), 'label');
        return { name, node: products.createLink(name, required(await io.ask('URL: '), 'URL')) };
    });
    nodes.register('leaf', 'image', async io => {
        const source = required(await io.ask('Image source: '), 'source');
        const name = await io.ask('Alt text: ');
        return { name: name || 'image', node: products.createImage(source, name) };
    });
    return nodes;
}
export class TextSession {
    private factory = new TextFactory();
    private metadata = new WeakMap<IText, { id: string; name: string }>();
    private serial = 0;
    public constructor(private readonly creators = defaultTextNodes()) { this.mark(this.factory.build(), 'root'); }
    private mark(node: IText, name: string): void { this.metadata.set(node, { id: `t${++this.serial}`, name }); }
    private meta(node: IText) { const m = this.metadata.get(node); if (!m) throw new Error('Unregistered node.'); return m; }
    public pwd(): string { return '/' + this.factory.currentPath.slice(1).map(n => this.meta(n).name).join('/'); }
    public async add(category: string, type: string, io: IO): Promise<void> {
        const { node, name } = await this.creators.create(category, type, io, this.factory.current);
        if (node instanceof Container && this.factory.current.children.some(n => n instanceof Container && this.meta(n).name === name)) throw new Error('Duplicate sibling heading name.');
        this.factory.addElement(node); this.mark(node, name);
        io.log(`Created ${this.meta(node).id}: ${name}`);
    }
    public print(whole: boolean, ids: boolean): string {
        const node = whole ? this.factory.build() : this.factory.current;
        if (!ids) return new TextDto(node).render();
        const lines: string[] = [];
        for (const { node: n, depth } of new TextTree(node)) {
            const m = this.meta(n);
            lines.push(`${'  '.repeat(depth)}[${m.id}] ${n instanceof Container ? m.name : n.render()}`);
        }
        return lines.join('\n');
    }
    /** Export the full document without changing its current position or storage model. */
    public export(format: string): string {
        if (format === 'markdown') return convertDocument(this.factory.build(), new MarkdownTextFactory()).render();
        if (format === 'html') return convertDocument(this.factory.build(), new HtmlTextFactory()).render();
        throw new Error('Unknown export format. Use markdown or html.');
    }
    public up(): void { this.factory.up(); }
    public cd(path?: string, id?: string): void {
        if (id !== undefined) {
            let found: Container[] | undefined;
            for (const { node, ancestors } of new TextTree(this.factory.build())) {
                if (node instanceof Container && this.meta(node).id === id) {
                    found = [...ancestors, node]; break;
                }
            }
            if (!found) throw new Error(`Container not found: ${id}`);
            this.factory.navigate(found); return;
        }
        const value = required(path, 'path');
        const target = value.startsWith('/') ? [this.factory.build()] : [...this.factory.currentPath];
        for (const part of value.split('/').filter(Boolean)) {
            if (part === '.') continue;
            if (part === '..') { if (target.length > 1) target.pop(); continue; }
            const child = target[target.length - 1].children.find(n => n instanceof Container && this.meta(n).name === part);
            if (!(child instanceof Container)) throw new Error(`Container not found: ${part}`);
            target.push(child);
        }
        this.factory.navigate(target);
    }
    public snapshot(): TextData {
        const walk = (node: IText): TextNodeData => ({ ...this.meta(node), model: describeText(node), children: node instanceof Container ? node.children.map(walk) : [] });
        return { root: walk(this.factory.build()), currentId: this.meta(this.factory.current).id, serial: this.serial };
    }
    public restore(value: unknown): void {
        const data = object(value), serial = integer(data.serial), currentId = id(data.currentId, 't');
        const metadata = new WeakMap<IText, { id: string; name: string }>();
        const seen = new Set<string>(); let current: Container[] | undefined;
        const walk = (value: unknown, path: Container[]): IText => {
            const row = object(value), key = id(row.id, 't'), name = string(row.name);
            if (seen.has(key) || Number(key.slice(1)) > serial) throw new Error('Duplicate or out-of-range text ID.');
            seen.add(key);
            const node = restoreText(row.model, path.length === 0), children = array(row.children);
            metadata.set(node, { id: key, name });
            if (node instanceof Container) {
                if (node instanceof Heading && (!name.trim() || name !== node.title || name.includes('/') || ['.','..'].includes(name))) throw new Error('Invalid heading name.');
                const parent = path[path.length - 1];
                if (node instanceof Heading && parent instanceof Heading && node.level <= parent.level) throw new Error('Invalid heading level.');
                const next = [...path, node];
                if (key === currentId) current = next;
                const names = new Set<string>();
                for (const child of children) {
                    const c = walk(child, next);
                    if (c instanceof Container) { const n = metadata.get(c)!.name; if (names.has(n)) throw new Error('Duplicate heading name.'); names.add(n); }
                    node.addChild(c);
                }
            } else if (children.length) throw new Error('A leaf cannot have children.');
            return node;
        };
        const root = walk(data.root, []);
        if (!(root instanceof Text) || !current) throw new Error('Invalid saved document position.');
        const factory = new TextFactory(undefined, root); factory.navigate(current);
        this.factory = factory; this.metadata = metadata; this.serial = serial;
    }
    public async remove(name: string | undefined, io: IO): Promise<void> {
        const path = this.factory.currentPath;
        let parent = this.factory.current;
        let selected: IText;
        if (name === undefined) {
            if (path.length === 1) throw new Error('Cannot remove root.');
            selected = parent; parent = path[path.length - 2];
        } else {
            const byId = parent.children.find(n => this.meta(n).id === name);
            const matches = byId ? [byId] : parent.children.filter(n => this.meta(n).name === name);
            if (matches.length !== 1) throw new Error('Element not found or ambiguous; use its ID.');
            selected = matches[0];
        }
        if (!/^(y|yes|так)$/i.test((await io.ask(`Remove ${this.meta(selected).name}? [y/N] `)).trim())) { io.log('Cancelled.'); return; }
        parent.remove(parent.children.indexOf(selected));
        if (name === undefined) this.factory.navigate(path.slice(0, -1));
        io.log('Removed.');
    }
}
export function registerText(reg: CommandRegistry, session: TextSession): void {
    reg.register('export', 'export <markdown|html>', (r, io) => io.log(session.export(required(r.args[0], 'format'))));
    reg.register('pwd', 'pwd', (_, io) => io.log(session.pwd()));
    reg.register('print', 'print [--whole] [--id]', (r, io) => io.log(session.print(r.options.has('whole'), r.options.has('id'))), ['whole', 'id']);
    reg.register('add', 'add <container|leaf> <type>', (r, io) => session.add(required(r.args[0], 'category'), required(r.args[1], 'type'), io));
    reg.register('rm', 'rm [name|id]', (r, io) => session.remove(r.args[0], io));
    reg.register('up', 'up', () => session.up());
    reg.register('cd', 'cd <path> | --id <container_id>', r => session.cd(r.args[0], option(r, 'id')), [], ['id']);
}
