

export type JobStatKey =
    | 'attack'
    | 'defence'
    | 'magicDefence'
    | 'critChance'
    | 'critMultiplier'
    | 'speed'
    | 'magic'
    | 'hp'
    | 'totalHp'
    | 'taunt'
    | 'accuracy'
    | 'evasion'
    | 'manaRegen';


export const STAT_LABELS: Record<JobStatKey, string> = {
    attack: 'Attack',
    defence: 'Defence',
    magicDefence: 'Magic Defence',
    critChance: 'Critical Chance',
    critMultiplier: 'Critical Damage',
    speed: 'Speed',
    magic: 'Magic',
    hp: 'HP',
    totalHp: 'Total HP',
    taunt: 'Taunt',
    accuracy: 'Precision',
    evasion: 'Evasion',
    manaRegen: 'Mana Regen',
};