"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatText = formatText;
/** Pure formatting of a text data model; independent of I/O. */
function formatText(model, body = '', hasChildren = false) {
    switch (model.kind) {
        case 'root': return !model.title ? body : body ? `# ${model.title}\n\n${body}` : `# ${model.title}`;
        case 'heading': {
            const heading = `${'#'.repeat(model.level)} ${model.title}`;
            return hasChildren ? `${heading}\n\n${body}` : heading;
        }
        case 'paragraph': return model.content;
        case 'link': return `[${model.content}](${model.url})`;
        case 'image': return `![${model.content}](${model.source})`;
    }
}
