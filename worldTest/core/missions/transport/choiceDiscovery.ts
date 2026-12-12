import type { TransportDialogueChoice } from './types';

// ---------------------------------------------------------------------------
// Progressive choice discovery: dialogue options start opaque (level 0),
// reveal a high-level category hint after 1 pick (level 1), and unlock the
// full numerical breakdown after 2+ picks (level 2). Stored in session.flags
// so discovery persists automatically across saves.
// ---------------------------------------------------------------------------

export type ChoiceKnowledgeLevel = 0 | 1 | 2;

export function choiceFlagKey(choiceKey: string, tier: 1 | 2): string {
    return `choice:seen:${choiceKey}:${tier}`;
}

export function transportChoiceKey(
    missionId: string,
    dialogueId: string,
    lineIndex: number,
    choiceIndex: number,
    explicitId?: string,
): string {
    return explicitId ?? `${missionId}:${dialogueId}:${lineIndex}:${choiceIndex}`;
}

function formatPartialHint(choice: TransportDialogueChoice): string {
    if (choice.hint) return choice.hint;
    const effects = choice.effects;
    if (!effects) return 'No effect';
    const parts: string[] = [];
    if (effects.gold) parts.push(effects.gold > 0 ? '+Gold' : 'Costs Gold');
    if (effects.cargo?.integrity) {
        parts.push(effects.cargo.integrity > 0 ? '+Cargo' : 'Risks Cargo');
    }
    if (effects.cargo?.quantity) {
        parts.push(effects.cargo.quantity > 0 ? '+Supplies' : 'Loses Supplies');
    }
    if (effects.items && effects.items.length > 0) {
        parts.push('+Item');
    }
    return parts.length > 0 ? parts.join(' · ') : 'No effect';
}

function formatFullDetail(
    choice: TransportDialogueChoice,
    resolveItemName?: (itemId: string) => string,
): string {
    if (choice.detail) return choice.detail;
    const effects = choice.effects;
    if (!effects) return 'No cost · No effect';
    const parts: string[] = [];
    if (effects.gold) {
        parts.push(`${effects.gold > 0 ? '+' : ''}${effects.gold} G`);
    }
    if (effects.cargo?.integrity) {
        parts.push(`${effects.cargo.integrity > 0 ? '+' : ''}${effects.cargo.integrity}% Cargo`);
    }
    if (effects.cargo?.quantity) {
        parts.push(`${effects.cargo.quantity > 0 ? '+' : ''}${effects.cargo.quantity} Qty`);
    }
    for (const item of effects.items ?? []) {
        const name = resolveItemName ? resolveItemName(item.itemId) : item.itemId;
        parts.push(`+${item.quantity} ${name}`);
    }
    return parts.length > 0 ? parts.join(' · ') : 'No cost · No effect';
}

/**
 * Subtitle shown under a dialogue choice button based on how many times
 * the player has previously picked it:
 *   0 -> undefined (unknown — nothing revealed yet)
 *   1 -> partial category hint (e.g. "Costs Gold · +Cargo")
 *   2 -> exact breakdown (e.g. "-15 G · +10% Cargo")
 */
export function choiceSubtitleAtKnowledge(
    choice: TransportDialogueChoice,
    knowledge: ChoiceKnowledgeLevel,
    resolveItemName?: (itemId: string) => string,
): string | undefined {
    if (knowledge <= 0) return undefined;
    if (knowledge === 1) return formatPartialHint(choice);
    return formatFullDetail(choice, resolveItemName);
}
