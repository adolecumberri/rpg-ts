import { useState } from 'react';
import { Button } from '../../ui/buttons/Button';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { BattleReportPanel } from '../combat/BattleReportPanel';
import type { BattleReportData } from '../combat/BattleReportPanel';
import './RewardModal.css';

export type RewardSummary = {
    title: string;
    win: boolean;
    message: string;
    goldGained: number;
    xpRows?: readonly { name: string; gained: number; levels: number }[];
    affinityXpRows?: readonly { name: string; gained: number; levels: number }[];
    jobLevelUps: readonly string[];
    itemsGained: readonly { name: string; quantity: number }[];
};

/** Reusable outcome modal for transport deliveries, retreats, and combat rewards. */
export function RewardModal({
    summary,
    reportData,
    onContinue,
}: {
    summary: RewardSummary;
    reportData?: BattleReportData;
    onContinue: () => void;
}) {
    const [showReport, setShowReport] = useState(false);
    const xpRows = summary.xpRows ?? [];
    const affinityXpRows = summary.affinityXpRows ?? [];
    const hasDetails = summary.goldGained > 0 ||
        xpRows.length > 0 ||
        affinityXpRows.length > 0 ||
        summary.itemsGained.length > 0 ||
        summary.jobLevelUps.length > 0;
    const hasReport = Boolean(reportData && reportData.report.length > 0);

    if (showReport && reportData) {
        return (
            <div className="reward-overlay reward-overlay--fullscreen" role="dialog" aria-modal="true" aria-label="Battle report">
                <BattleReportPanel
                    data={reportData}
                    onClose={() => setShowReport(false)}
                />
            </div>
        );
    }

    return (
        <div className="reward-overlay" role="dialog" aria-modal="true" aria-label={summary.title}>
            <div className={`reward-modal${summary.win ? '' : ' reward-modal--loss'}`}>
                <div className="reward-header">
                    <Typography variant="title" color={summary.win ? 'gold' : 'danger'} truncate>
                        {summary.title}
                    </Typography>
                    {hasReport ? (
                        <Button
                            label="Battle Report"
                            iconOnly
                            height="sm"
                            accent="info"
                            iconNode={<Icon source={{ symbol: 'bar_chart', color: 'var(--info)' }} size="s" />}
                            onClick={() => setShowReport(true)}
                        />
                    ) : null}
                </div>
                <Typography variant="body" color="text">
                    {summary.message}
                </Typography>
                {hasDetails ? (
                    <div className="reward-rows">
                        {xpRows.map((row, index) => (
                            <div key={`${row.name}-${index}`} className="reward-row">
                                <Typography variant="label" color="text">{row.name}</Typography>
                                <Typography variant="value" color={row.levels > 0 ? 'gold' : 'xp'}>
                                    +{row.gained} XP{row.levels > 0 ? ` (+${row.levels} LV)` : ''}
                                </Typography>
                            </div>
                        ))}
                        {affinityXpRows.map((row, index) => (
                            <div key={`aff-${row.name}-${index}`} className="reward-row">
                                <Typography variant="label" color="lv">{row.name} · Affinity</Typography>
                                <Typography variant="value" color={row.levels > 0 ? 'gold' : 'accent'}>
                                    +{row.gained} AXP{row.levels > 0 ? ` (+${row.levels} ALV)` : ''}
                                </Typography>
                            </div>
                        ))}
                        {summary.goldGained > 0 ? (
                            <div className="reward-row">
                                <Typography variant="label" color="muted">Gold</Typography>
                                <Typography variant="value" color="gold">+{summary.goldGained} G</Typography>
                            </div>
                        ) : null}
                        {summary.itemsGained.map((item, index) => (
                            <div key={`${item.name}-${index}`} className="reward-row">
                                <Typography variant="label" color="text">{item.name}</Typography>
                                <Typography variant="value" color="accent">×{item.quantity}</Typography>
                            </div>
                        ))}
                        {summary.jobLevelUps.map((entry, index) => (
                            <div key={`${entry}-${index}`} className="reward-row">
                                <Typography variant="label" color="lv">{entry}</Typography>
                                <Typography variant="value" color="gold">LV UP</Typography>
                            </div>
                        ))}
                    </div>
                ) : null}
                <Button
                    label="Continue"
                    height="md"
                    accent={summary.win ? 'gold' : 'danger'}
                    onClick={onContinue}
                />
            </div>
        </div>
    );
}
