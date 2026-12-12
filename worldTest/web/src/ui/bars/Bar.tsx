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
    /** Draws vertical LoL-style tick dividers every N units (e.g. 20 HP). */
    tickEvery?: number;
    /** Draws a slightly thicker major divider every M units (default tickEvery * 5). */
    majorTickEvery?: number;
    segments?: undefined;
};

type SegmentedBarProps = BarCommonProps & {
    segments: readonly BarSegment[];
    value?: undefined;
    max?: undefined;
    tone?: undefined;
    tickEvery?: undefined;
    majorTickEvery?: undefined;
};

export type BarProps = SingleBarProps | SegmentedBarProps;

const MAX_MINOR_TICKS = 15;

type BarTick = {
    pct: number;
    major: boolean;
};

function clampPct(pct: number): number {
    if (!Number.isFinite(pct)) return 0;
    return Math.max(0, Math.min(100, pct));
}

function buildTicks(max: number, tickEvery?: number, majorTickEvery?: number): BarTick[] {
    if (!tickEvery || tickEvery <= 0 || !Number.isFinite(max) || max <= tickEvery) return [];
    const majorStep = majorTickEvery && majorTickEvery > 0 ? majorTickEvery : tickEvery * 5;
    const rawCount = Math.floor((max - 0.001) / tickEvery);
    // Keep very high-HP boss bars readable instead of turning solid black.
    const step = rawCount > MAX_MINOR_TICKS ? majorStep : tickEvery;
    const ticks: BarTick[] = [];
    for (let mark = step; mark < max; mark += step) {
        ticks.push({
            pct: (mark / max) * 100,
            major: mark % majorStep === 0,
        });
    }
    return ticks;
}

/**
 * Shared UI progress & distribution bar primitive.
 * Supports single-tone meters (HP, Enemy HP, Mana, Barrier, XP),
 * optional LoL-style unit tick marks (`tickEvery`), and multi-segment stacked bars.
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

    const ticks = rest.segments === undefined ?
        buildTicks(rest.max, rest.tickEvery, rest.majorTickEvery) :
        [];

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
            {ticks.length > 0 ? (
                <span className="ui-bar-ticks" aria-hidden="true">
                    {ticks.map((tick, index) => (
                        <span
                            key={index}
                            className={`ui-bar-tick${tick.major ? ' ui-bar-tick--major' : ''}`}
                            style={{ left: `${tick.pct}%` }}
                        />
                    ))}
                </span>
            ) : null}
            {label ? (
                <Typography variant="caption" size="inherit" className="ui-bar-label">
                    {label}
                </Typography>
            ) : null}
        </span>
    );
}
