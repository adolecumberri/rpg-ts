import type { Character } from '@rpg';
import type { FloatingHit } from '../../state/combat';
import { Bar } from '../../ui/bars';
import { Typography } from '../../ui/typography/Typography';
import { FloatingDamageLayer } from './FloatingDamageLayer';

function SquadUnitCard({
    character,
    enemy,
    active,
    selected,
    onClick,
}: {
    character: Character;
    enemy: boolean;
    active: boolean;
    selected: boolean;
    onClick?: () => void;
}) {
    const hp = Math.round(character.stats.hp);
    const maxHp = Math.round(character.stats.totalHp);
    const dead = hp <= 0;

    return (
        <div
            data-unit-id={character.id}
            role="button"
            tabIndex={dead ? -1 : 0}
            className={[
                'combat-big-card',
                enemy ? 'combat-big-card--enemy' : 'combat-big-card--ally',
                active ? 'combat-big-card--active' : '',
                selected ? 'combat-big-card--selected' : '',
                dead ? 'combat-big-card--dead' : '',
            ].filter(Boolean).join(' ')}
            onClick={dead ? undefined : onClick}
            onKeyDown={(event) => {
                if (!dead && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    onClick?.();
                }
            }}
        >
            <div className="combat-big-card-head">
                <Typography variant="label" color="text" truncate>{character.name}</Typography>
                <Typography variant="caption" color="gold">Lv.{character.experience.level}</Typography>
            </div>
            <Bar value={hp} max={maxHp} tone={enemy ? 'enemy-hp' : 'hp'} size="md" />
            <Typography variant="caption" color="muted">{hp}/{maxHp} HP</Typography>
        </div>
    );
}

/** Compact 2-column squad battlefield for large battles (> 10 combatants). */
export function CombatBigField({
    allies,
    enemies,
    activeId,
    selection,
    promptText,
    hits,
    onSelectUnit,
    onHitDone,
}: {
    allies: readonly Character[];
    enemies: readonly Character[];
    activeId?: string;
    selection: readonly string[];
    promptText: string;
    hits: readonly FloatingHit[];
    onSelectUnit: (id: string, enemy: boolean) => void;
    onHitDone: (id: number) => void;
}) {
    return (
        <div className="combat-big-field">
            <FloatingDamageLayer hits={hits} onDone={onHitDone} />
            <div className="combat-big-banner">
                <Typography variant="label" color="accent" truncate>{promptText}</Typography>
            </div>
            <div className="combat-big-columns">
                <div className="combat-big-column">
                    <Typography variant="caption" color="heal">ALLIES ({allies.length})</Typography>
                    {allies.map((character) => (
                        <SquadUnitCard
                            key={character.id}
                            character={character}
                            enemy={false}
                            active={character.id === activeId}
                            selected={selection.includes(character.id)}
                            onClick={() => onSelectUnit(character.id, false)}
                        />
                    ))}
                </div>
                <div className="combat-big-column">
                    <Typography variant="caption" color="danger">ENEMIES ({enemies.length})</Typography>
                    {enemies.map((character) => (
                        <SquadUnitCard
                            key={character.id}
                            character={character}
                            enemy
                            active={character.id === activeId}
                            selected={selection.includes(character.id)}
                            onClick={() => onSelectUnit(character.id, true)}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
