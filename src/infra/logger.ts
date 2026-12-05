import { Displayer } from './display';
export interface Logger { log(message: string): void; }
export class ConsoleLogger implements Logger {
    private readonly displayer = new Displayer(message => console.log(message));
    public log(message: string): void { this.displayer.display(message); }
}
