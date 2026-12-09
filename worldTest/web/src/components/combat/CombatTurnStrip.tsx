import type { Character } from '@rpg';
import { COMBAT_ORDER_CHIPS_MAX } from '../../constants/combat';
import { SPRITES, spriteBoxStyle, spriteFrameStyle, spriteRoleOf } from '../../assets/sprites';
import type { TurnQueueEntry } from '../../state/combat';

/** Compact sprite-chip turn order strip rendered in the battle Navbar. */
export function CombatTurnStrip({
    allies,
    enemies,
    order,
    activeId,
    maxChips = COMBAT_ORDER_CHIPS_MAX,
}: {
    allies: readonly Character[];
    enemies: readonly Character[];
    order: readonly TurnQueueEntry[];
    activeId?: string;
    maxChips?: number;
}) {
    const fallbackOrder: TurnQueueEntry[] = order.length > 0 ?
        [...order] :
        [
            ...allies.map((entry) => ({ id: entry.id, enemy: false })),
            ...enemies.map((entry) => ({ id: entry.id, enemy: true })),
        ];

    const chips = fallbackOrder
        .slice(0, maxChips)
        .map((entry) => {
            const character = allies.find((candidate) => candidate.id === entry.id) ??
                enemies.find((candidate) => candidate.id === entry.id);
            const animation = character ? SPRITES[spriteRoleOf(character) ?? 'warrior'].idle : undefined;
            return {
                ...entry,
                name: character?.name ?? entry.id,
                animation,
            };
        })
        .filter((entry) => Boolean(entry.animation));

    const currentId = order[0]?.id ?? activeId;

    return (
        <div className="combat-turn-strip" aria-label="Turn order">
            {chips.map((chip, index) => (
                <span
                    key={`${chip.id}-${index}`}
                    title={chip.name}
                    className={[
                        'combat-order-chip',
                        chip.enemy ? 'combat-order-chip--enemy' : '',
                        chip.id === currentId ? 'combat-order-chip--current' : '',
                    ].filter(Boolean).join(' ')}
                    style={chip.animation ? {
                        ...spriteBoxStyle(chip.animation, 28),
                        ...spriteFrameStyle(chip.animation, 0, 28 / chip.animation.frameWidth),
                    } : undefined}
                />
            ))}
        </div>
    );
}
