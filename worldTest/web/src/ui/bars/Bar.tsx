import { Typography } from '../typography/Typography';
import './Bar.css';

export type BarTone =
    | 'hp'
    | 'enemy-hp'
    | 'mana'
    | 'barrier'
    | 'exp'
    | 'heal'
    | 'physical'
    | 'magical'
    | 'true';

export type BarSize = 'xs' | 'sm' | 'md' | 'lg';

export type BarSegment = {
    tone: BarTone;
    /** Segment width as a percentage of the full track (0..100). */
    pct: number;
};

type BarCommonProps = {
    size?: BarSize;
    label?: string;
    className?: string;
};

type SingleBarProps = BarCommonProps & {
    value: number;
    max: number;
    tone: BarTone;
    segments?: undefined;
};

type SegmentedBarProps = BarCommonProps & {
    segments: readonly BarSegment[];
    value?: undefined;
    max?: undefined;
    tone?: undefined;
};

export type BarProps = SingleBarProps | SegmentedBarProps;

function clampPct(pct: number): number {
    if (!Number.isFinite(pct)) return 0;
    return Math.max(0, Math.min(100, pct));
}

/**
 * Shared UI progress & distribution bar primitive.
 * Supports single-tone meters (HP, Enemy HP, Mana, Barrier, XP) and
 * multi-segment stacked bars (physical / magical / true damage, healing).
 */
export function Bar({
    size = 'md',
    label,
    className,
    ...rest
}: BarProps) {
    const segments: readonly BarSegment[] = rest.segments !== undefined ?
        rest.segments :
        [{
            tone: rest.tone,
            pct: rest.max > 0 ? clampPct((rest.value / rest.max) * 100) : 0,
        }];

    const classes = [
        'ui-bar',
        `ui-bar--${size}`,
        label ? 'ui-bar--labeled' : '',
        className ?? '',
    ].filter(Boolean).join(' ');

    return (
        <span className={classes}>
            <span className="ui-bar-segments">
                {segments.map((segment, index) => {
                    const width = clampPct(segment.pct);
                    if (width <= 0) return null;
                    return (
                        <span
                            key={`${segment.tone}-${index}`}
                            className={`ui-bar-fill ui-bar-fill--${segment.tone}`}
                            style={{ width: `${width}%` }}
                        />
                    );
                })}
            </span>
            {label ? (
                <Typography variant="caption" size="inherit" className="ui-bar-label">
                    {label}
                </Typography>
            ) : null}
        </span>
    );
}
