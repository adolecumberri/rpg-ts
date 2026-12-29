import { useMemo } from 'react';
import type { Character, TeamPosition } from '@rpg';
import {
    affinityLevelOf,
    affinityOf,
    equipRefusal,
    equippedItemsOf,
    heldJobOf,
    jobLevelOf,
    loadoutOf,
    pendingAffinityPicks,
    pendingJobPicks,
    secondaryJobOf,
    SLOT_ORDER,
    slotDefinitionFor,
    slotItemsOf,
} from '@core';
import type { EquipOutcome, EquipmentSection, EquipmentSlot, WorldItem, WorldSession } from '@core';
import { portraitIdOf, portraitUrl } from '../../constants/portraits';
import { STAT_CATALOG } from '../../constants/stats';
import type { IconId } from '../../ui/icons/Icon';
import { useSessionRevision } from '../session';
import { statsOfItems } from './equipmentStats';
import type { StatRowView } from './equipmentStats';

export type LoadoutHoleView = {
    key: string;
    slot: EquipmentSlot;
    slotLabel: string;
    index: number;
    icon: IconId;
    item?: WorldItem;
    /** True when Hand 2 is occupied by a two-handed weapon in Hand 1. */
    disabled?: boolean;
    disabledLabel?: string;
};

export type EquipCandidateView = {
    slotId: string;
    item: WorldItem;
    icon: IconId;
    available: number;
    total: number;
    refusal: EquipOutcome | null;
    statPreview: readonly StatRowView[];
    skills: readonly { name: string; description: string }[];
};

export type CharacterView = {
    character: Character;
    portraitUrl: string;
    jobTitle: string;
    jobLevel: number;
    secondaryJobTitle: string | null;
    affinityTitle: string | null;
    affinityLevel: number;
    level: number;
    xp: number;
    nextLevelXp: number;
    hp: number;
    totalHp: number;
    mana: number;
    totalMana: number;
    position: TeamPosition;
    pendingPicks: number;
    stats: readonly StatRowView[];
    equippedBonusStats: readonly StatRowView[];
    holes: readonly LoadoutHoleView[];
    candidatesBySection: Record<EquipmentSection, readonly EquipCandidateView[]>;
};

const SLOT_LABELS: Record<EquipmentSlot, string> = {
    hand: 'Hand',
    hat: 'Head',
    armor: 'Armor',
    accessory: 'Accessory',
};

export function resolveCharacter(session: WorldSession, characterId: string): Character | undefined {
    return session.team.getCharacter(characterId) ?? session.roster.character(characterId);
}

export function characterViewOf(
    session: WorldSession,
    characterId: string,
    targetSlot?: EquipmentSlot,
): CharacterView | undefined {
    const character = resolveCharacter(session, characterId);
    if (!character) return undefined;

    const job = heldJobOf(character);
    const secondary = secondaryJobOf(character);
    const affinity = affinityOf(character);
    loadoutOf(character);

    const stats: StatRowView[] = STAT_CATALOG.map((entry) => {
        const raw = Math.round(character.getStat(entry.key));
        return {
            key: entry.key,
            icon: entry.icon,
            label: entry.label,
            value: `${entry.prefix ?? ''}${raw}${entry.suffix ?? ''}`,
            colorVar: entry.colorVar,
        };
    });

    const holes: LoadoutHoleView[] = SLOT_ORDER.flatMap((slot) => {
        const definition = slotDefinitionFor(character, slot);
        const items = slotItemsOf(character, slot) as WorldItem[];
        const twoHanded = slot === 'hand' && items.some((entry) => (entry.definition.hands ?? 1) >= 2);
        return Array.from({ length: definition.capacity }, (_, index) => {
            const occupiedByTwoHanded = twoHanded && index > 0 && !items[index];
            return {
                key: `${slot}_${index}`,
                slot,
                slotLabel: definition.capacity > 1 ? `${SLOT_LABELS[slot]} ${index + 1}` : SLOT_LABELS[slot],
                index,
                icon: (items[index]?.definition.icon ?? definition.icon) as IconId,
                item: items[index],
                disabled: occupiedByTwoHanded,
                disabledLabel: occupiedByTwoHanded ? '2H Weapon' : undefined,
            };
        });
    });

    const candidatesBySection: Record<EquipmentSection, EquipCandidateView[]> = {
        espadas: [],
        varas: [],
        arcos: [],
        cascos: [],
        ropa: [],
        escudos: [],
        accesorios: [],
    };

    const inventorySlots = session.team.inventory
        .getAllItems()
        .filter((slot) => slot.totalQuantity > 0);

    for (const invSlot of inventorySlots) {
        const item = invSlot.item as WorldItem;
        const section = item.definition.section;
        if (section === 'otros' || !(section in candidatesBySection)) continue;
        const check = targetSlot ? equipRefusal(character, targetSlot, item) : null;
        const refusal = check && !check.ok ? check.code : null;
        candidatesBySection[section].push({
            slotId: invSlot.id,
            item,
            icon: item.definition.icon ?? 'default',
            available: invSlot.quantity,
            total: invSlot.totalQuantity,
            refusal,
            statPreview: statsOfItems([item]),
            skills: item.definition.skills ?? [],
        });
    }

    return {
        character,
        portraitUrl: portraitUrl(portraitIdOf(character)),
        jobTitle: job?.title ?? 'Freelancer',
        jobLevel: jobLevelOf(character),
        secondaryJobTitle: secondary?.title ?? null,
        affinityTitle: affinity?.title ?? null,
        affinityLevel: affinity ? affinityLevelOf(character) : 0,
        level: character.experience.level,
        xp: character.experience.currentXp,
        nextLevelXp: character.experience.getXpToNextLevel(),
        hp: Math.round(character.stats.hp),
        totalHp: Math.round(character.stats.totalHp),
        mana: Math.round(character.stats.mana),
        totalMana: Math.round(character.stats.totalMana),
        position: character.position,
        pendingPicks: pendingJobPicks(character) + pendingAffinityPicks(character),
        stats,
        equippedBonusStats: statsOfItems(equippedItemsOf(character)),
        holes,
        candidatesBySection,
    };
}

/** Reactive read model for `/team/:characterId`. */
export function useCharacterView(
    session: WorldSession,
    characterId: string,
    targetSlot?: EquipmentSlot,
): CharacterView | undefined {
    const revision = useSessionRevision();
    return useMemo(
        () => characterViewOf(session, characterId, targetSlot),
        // `revision` invalidates the memo when WorldSession mutates in place.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [session, characterId, targetSlot, revision],
    );
}
