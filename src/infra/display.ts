import { formatCharacterSummary, type CharacterSummary } from '../core/models';
export interface IDisplayable { render(): string; }
export interface IDisplayer { display(value: string | IDisplayable): void; }
export class Displayer implements IDisplayer {
    public constructor(private readonly output: (message: string) => void) {}
    public display(value: string | IDisplayable): void { this.output(typeof value === 'string' ? value : value.render()); }
}
export class CharacterDto implements IDisplayable {
    private readonly data: CharacterSummary;
    public constructor(c: CharacterSummary) { this.data = { name: c.name, health: c.health, stats: { ...c.stats } }; }
    public render(): string { return formatCharacterSummary(this.data); }
}
export class TextDto implements IDisplayable {
    private readonly content: string;
    public constructor(value: IDisplayable) { this.content = value.render(); }
    public render(): string { return this.content; }
}
