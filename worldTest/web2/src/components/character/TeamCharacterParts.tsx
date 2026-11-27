import type { Character, Item } from '@rpg';
import { SLOT_ORDER, slotDefinitionFor, slotItemsOf } from '@core';
import { portraitIdOf, portraitUrl } from '../../constants/portraits';
import { Icon } from '../chrome/Icon';

/** The framed character portrait shared by the card and data panel. */
export function TeamPortrait({
    character,
    imgClassName = 'team-data-portrait',
}: {
    character: Character;
    imgClassName?: string;
}) {
    return (
        <div className="team-data-portrait-wrap">
            <span className="team-data-portrait-name">{character.name}</span>
            <img
                className={imgClassName}
                src={portraitUrl(portraitIdOf(character))}
                alt={character.name}
            />
        </div>
    );
}

/** The five loadout holes, with or without the item names. */
export function TeamGear({
    character,
    showNames = false,
}: {
    character: Character;
    showNames?: boolean;
}) {
    const lines: Array<{ key: string; icon: string; item?: Item }> = SLOT_ORDER.flatMap((slot) => {
        const definition = slotDefinitionFor(character, slot);
        const items = slotItemsOf(character, slot);
        return Array.from({ length: definition.capacity }, (_, index) => ({
            key: `${slot}_${index}`,
            icon: items[index]?.definition.icon ?? definition.icon,
            item: items[index],
        }));
    });

    return (
        <>
            {lines.map((line) => (
                showNames ? (
                    <div key={line.key} className="equip-line">
                        <span className="inv-item-icon">
                            <Icon id={line.icon} size="m" />
                        </span>
                        <span className={line.item ? 'equip-line-item' : 'equip-line-empty'}>
                            {line.item ? line.item.name : 'Empty'}
                        </span>
                    </div>
                ) : (
                    <Icon key={line.key} id={line.icon} size="m" />
                )
            ))}
        </>
    );
}
