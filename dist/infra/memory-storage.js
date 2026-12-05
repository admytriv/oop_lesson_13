"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryStorage = void 0;
class MemoryStorage {
    content;
    read() { return this.content; }
    write(content) { this.content = content; }
}
exports.MemoryStorage = MemoryStorage;
