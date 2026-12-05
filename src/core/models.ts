/** Pure domain data, independent of CLI, filesystem and class instances. */
export interface Stats { readonly maxHealth: number; readonly armor: number; readonly attack: number; }
export type StatBonus = Partial<Stats>;
export interface CharacterState { readonly health: number; readonly guarding: boolean; }
export type AbilityDefinition =
    | { readonly kind: 'power-strike' | 'restoration'; readonly name: string }
    | { readonly kind: 'heal' | 'attack'; readonly name: string; readonly amount: number };
export type TextContent =
    | { readonly kind: 'root'; readonly title?: string }
    | { readonly kind: 'heading'; readonly title: string; readonly level: number }
    | { readonly kind: 'paragraph'; readonly content: string }
    | { readonly kind: 'link'; readonly content: string; readonly url: string }
    | { readonly kind: 'image'; readonly content: string; readonly source: string };
export interface CharacterSummary { readonly name: string; readonly health: number; readonly stats: Stats; }
export function formatCharacterSummary(c: CharacterSummary): string {
    return `${c.name}: HP ${c.health}/${c.stats.maxHealth}, armor ${c.stats.armor}, attack ${c.stats.attack}`;
}
