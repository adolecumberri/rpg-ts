import type { ReactNode } from 'react';
import { Icon } from './Icon';
import type { ActionBarCell } from './ActionBar';
import { Button } from '../../ui/buttons/Button';

/**
 * The icon of an action button: a single character (emoji, '✓'), an
 * image ({src}), a dictionary icon ({icon: id}) rendered at a fixed
 * size so nothing overflows the cell, a flat vector SVG ({svg: path})
 * from the design (no outline), or a Material Symbol ({symbol: name})
 * from the icon font.
 */
export type ActionIcon =
    | string
    | { src: string; alt?: string }
    | { icon: string; size?: number }
    | { svg: string; color?: string }
    | { symbol: string; color?: string };

// Default icon sizes per bar size, in UI units (1u = 4px): fixed so
// nothing overflows the cell.
const ICON_SIZES: Record<'sm' | 'md' | 'lg', number> = {
    sm: 3.5,
    md: 4.5,
    lg: 5.5,
};

/**
 * The button's props: the bar cell WITHOUT its identity fields (the
 * cell owns id/custom; the button owns size and click). One shape, not
 * a parallel copy.
 */
export type ActionButtonProps = Omit<ActionBarCell, 'id' | 'custom' | 'onClick'> & {
    size?: 'sm' | 'md' | 'lg';
    onClick?: () => void;
};

/**
 * Action-bar adapter over the shared Button primitive. All visual and
 * interactive behavior comes from Button; this wrapper only maps the
 * action-bar cell (icon node, tone, slot) into Button props.
 */
export function ActionButton({
    label,
    icon,
    size = 'lg',
    tone = 'default',
    accent,
    disabled,
    selected,
    mark,
    badge,
    slot,
    wide,
    sub,
    tip,
    onClick,
}: ActionButtonProps) {
    let iconNode: ReactNode;
    if (icon) {
        if (typeof icon === 'string') {
            iconNode = <span className="action-btn-icon">{icon}</span>;
        } else if ('src' in icon) {
            iconNode = (
                <img
                    className="action-btn-icon action-btn-icon--img"
                    src={icon.src}
                    alt={icon.alt ?? ''}
                />
            );
        } else if ('svg' in icon) {
            iconNode = (
                <svg
                    className="action-btn-svg"
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    style={{ color: icon.color ?? 'currentColor' }}
                    aria-hidden="true"
                >
                    <path d={icon.svg} />
                </svg>
            );
        } else if ('symbol' in icon) {
            iconNode = (
                <span
                    className="action-btn-icon action-btn-symbol material-symbol"
                    style={{ color: icon.color ?? 'currentColor' }}
                    aria-hidden="true"
                >
                    {icon.symbol}
                </span>
            );
        } else {
            iconNode = <Icon id={icon.icon} size={icon.size ?? ICON_SIZES[size]} />;
        }
    } else {
        // No icon: fall back to the default pixel icon of the system.
        iconNode = <Icon id="default" size={ICON_SIZES[size]} />;
    }

    // Legacy tones are kept as class names while the remaining screens
    // migrate to the game Button; the new Button itself has no
    // primary/danger variants.
    const toneClass = tone === 'primary' ?
        'pixel-btn--primary' :
        tone === 'danger' ? 'pixel-btn--danger' : '';

    return (
        <Button
            actionBar
            label={label}
            sublabel={sub}
            iconNode={iconNode}
            height={size}
            selected={selected}
            mark={mark}
            badge={badge}
            tip={tip}
            gridSlot={slot}
            wide={wide}
            accentColor={accent}
            disabled={disabled}
            onClick={onClick}
            className={toneClass}
        />
    );
}
