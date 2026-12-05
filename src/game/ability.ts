import type { Character } from './character';

/** A named game ability with a polymorphic effect. */
export interface Ability {
    readonly name: string;
    use(actor: Character, target: Character): string;
}
