/** Common rendering contract for all nodes, independent of implementation. */
export interface IText {
    render(): string;
    toString(): string;
}

/** Base class shared by containers and leaves. */
export abstract class TextElement implements IText {
    public abstract render(): string;

    public toString(): string {
        return this.render();
    }
}
