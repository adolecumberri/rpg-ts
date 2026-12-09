import { useState } from 'react';
import type { BattleFighterStats, BattleReport, DamageKindTotals } from '@core';
import { Bar } from '../../ui/bars';
import type { BarSegment, BarTone } from '../../ui/bars';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';

export type BattleReportSide = {
    name: string;
    ids: string[];
};

export type BattleReportData = {
    report: BattleReport;
    sides: [BattleReportSide, BattleReportSide];
    nameOf: (id: string) => string;
};

type ReportSectionId = 'dealt' | 'healing' | 'taken';

type ReportCellTone = 'physical' | 'magical' | 'true' | 'heal' | 'hp' | 'barrier';

type ReportCell = {
    value: number;
    tone: ReportCellTone;
};

type ReportSection = {
    title: string;
    measure: (stats: BattleFighterStats) => number;
    cells: (stats: BattleFighterStats) => ReportCell[];
    headers: readonly { label: string; tone: ReportCellTone }[];
    keepZeroRows?: boolean;
};

function totalOf(totals: DamageKindTotals): number {
    return totals.physical + totals.magical + totals.true;
}

function healingTotalOf(stats: BattleFighterStats): number {
    return stats.healingGiven + stats.healingReceived + stats.barrierAbsorbed;
}

const SECTIONS: Record<ReportSectionId, ReportSection> = {
    dealt: {
        title: 'Dealt',
        measure: (stats) => totalOf(stats.damageDealt),
        cells: (stats) => [
            { value: stats.damageDealt.physical, tone: 'physical' },
            { value: stats.damageDealt.magical, tone: 'magical' },
            { value: stats.damageDealt.true, tone: 'true' },
        ],
        headers: [
            { label: 'PHYS', tone: 'physical' },
            { label: 'MAG', tone: 'magical' },
            { label: 'TRUE', tone: 'true' },
        ],
    },
    healing: {
        title: 'Healing',
        measure: healingTotalOf,
        cells: (stats) => [
            { value: stats.healingGiven, tone: 'heal' },
            { value: stats.healingReceived, tone: 'hp' },
            { value: stats.barrierAbsorbed, tone: 'barrier' },
        ],
        headers: [
            { label: 'GIVEN', tone: 'heal' },
            { label: 'REC', tone: 'hp' },
            { label: 'BARR', tone: 'barrier' },
        ],
        keepZeroRows: true,
    },
    taken: {
        title: 'Taken',
        measure: (stats) => totalOf(stats.damageReceived),
        cells: (stats) => [
            { value: stats.damageReceived.physical, tone: 'physical' },
            { value: stats.damageReceived.magical, tone: 'magical' },
            { value: stats.damageReceived.true, tone: 'true' },
        ],
        headers: [
            { label: 'PHYS', tone: 'physical' },
            { label: 'MAG', tone: 'magical' },
            { label: 'TRUE', tone: 'true' },
        ],
    },
};

function KindTotals({ totals }: { totals: DamageKindTotals }) {
    const raw: { key: string; tone: ReportCellTone; value: number }[] = [
        { key: 'physical', tone: 'physical', value: Math.round(totals.physical) },
        { key: 'magical', tone: 'magical', value: Math.round(totals.magical) },
        { key: 'true', tone: 'true', value: Math.round(totals.true) },
    ];
    const entries = raw.filter((entry) => entry.value > 0);

    if (entries.length === 0) {
        return <Typography variant="caption" color="muted">—</Typography>;
    }

    return (
        <span className="report-kinds">
            {entries.map((entry) => (
                <Typography
                    key={entry.key}
                    variant="caption"
                    className={`report-tone--${entry.tone}`}
                >
                    {entry.value}
                </Typography>
            ))}
        </span>
    );
}

/**
 * Full-screen (320x640) post-battle report showing team totals, tabbed
 * Dealt / Healing / Taken tables, aligned columns, and shared <Bar> gauges.
 */
export function BattleReportPanel({
    data,
    limit = 6,
    onClose,
}: {
    data: BattleReportData;
    limit?: number;
    onClose: () => void;
}) {
    const { report, sides, nameOf } = data;
    const statsById = new Map(report.map((entry) => [entry.id, entry.stats]));
    const [team, setTeam] = useState(0);
    const [section, setSection] = useState<ReportSectionId>('dealt');

    const fighters = sides[team].ids
        .map((id) => ({ id, stats: statsById.get(id) }))
        .filter((entry): entry is { id: string; stats: BattleFighterStats } => Boolean(entry.stats));

    const dealt: DamageKindTotals = { physical: 0, magical: 0, true: 0 };
    const received: DamageKindTotals = { physical: 0, magical: 0, true: 0 };
    let healing = 0;
    let barrier = 0;
    let kills = 0;
    for (const fighter of fighters) {
        dealt.physical += fighter.stats.damageDealt.physical;
        dealt.magical += fighter.stats.damageDealt.magical;
        dealt.true += fighter.stats.damageDealt.true;
        received.physical += fighter.stats.damageReceived.physical;
        received.magical += fighter.stats.damageReceived.magical;
        received.true += fighter.stats.damageReceived.true;
        healing += fighter.stats.healingGiven;
        barrier += fighter.stats.barrierAbsorbed;
        kills += fighter.stats.kills;
    }

    const active = SECTIONS[section];
    const rows = [...fighters]
        .filter((fighter) => active.keepZeroRows || active.measure(fighter.stats) > 0)
        .sort((a, b) => active.measure(b.stats) - active.measure(a.stats))
        .slice(0, limit);

    const maxMeasure = Math.max(0, ...rows.map((fighter) => active.measure(fighter.stats)));

    const columnSums = rows.reduce((sums, fighter) => {
        active.cells(fighter.stats).forEach((cell, index) => {
            sums[index] = (sums[index] ?? 0) + cell.value;
        });
        return sums;
    }, [] as number[]);

    const barSegments = (stats: BattleFighterStats): BarSegment[] => {
        if (maxMeasure <= 0) return [];
        return active.cells(stats)
            .map((cell) => ({
                tone: cell.tone as BarTone,
                pct: (cell.value / maxMeasure) * 100,
            }))
            .filter((segment) => segment.pct > 0);
    };

    return (
        <div className="report-fullscreen" role="region" aria-label="Battle report">
            <header className="report-head">
                <Typography variant="title" color="gold">BATTLE REPORT</Typography>
                <Button
                    label="Close report"
                    iconOnly
                    height="sm"
                    iconNode={<Icon source={{ symbol: 'close', color: 'var(--text-cream)' }} size="s" />}
                    onClick={onClose}
                />
            </header>

            <div className="report-body">
                <div className="report-tabs">
                    {sides.map((side, index) => (
                        <Button
                            key={side.name}
                            label={side.name}
                            height="sm"
                            selected={team === index}
                            onClick={() => setTeam(index)}
                        />
                    ))}
                </div>

                <div className="report-side-total">
                    <Typography variant="caption" color="muted">Dealt</Typography>
                    <KindTotals totals={dealt} />
                    <Typography variant="caption" color="muted">· Rec {Math.round(totalOf(received))}</Typography>
                    <Typography variant="caption" color="heal">· Heal {Math.round(healing)}</Typography>
                    {barrier > 0 ? (
                        <Typography variant="caption" color="text">· Barr {Math.round(barrier)}</Typography>
                    ) : null}
                    <Typography variant="caption" color="gold">· K {kills}</Typography>
                </div>

                <div className="report-tabs">
                    {(Object.keys(SECTIONS) as ReportSectionId[]).map((id) => (
                        <Button
                            key={id}
                            label={SECTIONS[id].title}
                            height="sm"
                            selected={section === id}
                            onClick={() => setSection(id)}
                        />
                    ))}
                </div>

                <div className="report-columns">
                    <Typography variant="caption" color="muted" className="report-name">COMBATANT</Typography>
                    <span className="report-cells">
                        {active.headers.map((header) => (
                            <Typography
                                key={header.label}
                                variant="caption"
                                className={`report-col report-tone--${header.tone}`}
                            >
                                {header.label}
                            </Typography>
                        ))}
                    </span>
                </div>

                {rows.length === 0 ? (
                    <div className="report-empty">
                        <Typography variant="caption" color="muted">Nothing to show.</Typography>
                    </div>
                ) : (
                    <div className="report-list">
                        {rows.map((fighter) => {
                            const cells = active.cells(fighter.stats);
                            return (
                                <div key={fighter.id} className="report-entry">
                                    <div className="report-row">
                                        <div className="report-name-wrap">
                                            <Typography variant="label" color="text" truncate>
                                                {nameOf(fighter.id)}
                                            </Typography>
                                            {section === 'dealt' && fighter.stats.kills > 0 ? (
                                                <Typography variant="caption" color="gold">
                                                    ×{fighter.stats.kills}
                                                </Typography>
                                            ) : null}
                                        </div>
                                        <span className="report-cells">
                                            {cells.map((cell, index) => (
                                                <Typography
                                                    key={`${cell.tone}-${index}`}
                                                    variant="value"
                                                    className={`report-col report-tone--${cell.tone}`}
                                                >
                                                    {Math.round(cell.value)}
                                                </Typography>
                                            ))}
                                        </span>
                                    </div>
                                    <Bar size="sm" segments={barSegments(fighter.stats)} />
                                </div>
                            );
                        })}
                    </div>
                )}

                {rows.length > 0 ? (
                    <div className="report-total">
                        <Typography variant="label" color="gold">TOTAL</Typography>
                        <span className="report-cells">
                            {columnSums.map((sum, index) => (
                                <Typography
                                    key={`${active.headers[index].label}-${index}`}
                                    variant="value"
                                    className={`report-col report-tone--${active.headers[index].tone}`}
                                >
                                    {Math.round(sum)}
                                </Typography>
                            ))}
                        </span>
                    </div>
                ) : null}
            </div>

            <footer className="report-footer">
                <Button label="Back to Summary" height="md" accent="gold" onClick={onClose} />
            </footer>
        </div>
    );
}
