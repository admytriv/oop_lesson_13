import type { Storage } from '../data/repository';
export class MemoryStorage implements Storage {
    private content?: string;
    public read(): string | undefined { return this.content; }
    public write(content: string): void { this.content = content; }
}
