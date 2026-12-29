import type { TransportEndSummary } from '@core';
import { Layout } from '../layout/Layout';
import { ActionBar } from '../actionBar/ActionBar';
import { Bar } from '../../ui/bars/Bar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import './TransportEndScreen.css';

function gradeHeading(summary: TransportEndSummary): string {
    if (summary.outcome === 'fled') return 'MISSION RETREATED';
    if (!summary.win || summary.outcome === 'failed') return 'MISSION FAILED';
    if (summary.grade === 'perfect') return 'PERFECT DELIVERY';
    if (summary.grade === 'good') return 'GOOD DELIVERY';
    return 'DELIVERY COMPLETE';
}

function ownerLabel(owner: 'player' | 'missionNpc' | 'escort'): string {
    if (owner === 'player') return 'PARTY';
    if (owner === 'missionNpc') return 'NPC';
    return 'ESCORT';
}

/**
 * Full-screen end report for transport missions (delivery, retreat, or failure).
 * Shows grade, cargo condition, rewards, crew survivors, and chronological road log.
 */
export function TransportEndScreen({
    summary,
    onContinue,
}: {
    summary: TransportEndSummary;
    onContinue: () => void;
}) {
    const heading = gradeHeading(summary);
    const hasRewards = summary.goldGained > 0 ||
        summary.loot.length > 0 ||
        summary.xpRows.length > 0 ||
        summary.jobLevelUps.length > 0;
    const integrityTone = summary.cargo.integrity >= 70 ?
        'hp' :
        summary.cargo.integrity >= 40 ?
            'mana' :
            'hp';

    return (
        <div className="txend-overlay" role="dialog" aria-modal="true" aria-label={heading}>
            <Layout
                top={
                    <>
                        <Typography variant="title" truncate>{summary.title}</Typography>
                        <Icon
                            source={{
                                symbol: summary.win ? 'emoji_events' : 'warning',
                                color: summary.win ? 'var(--gold)' : 'var(--danger)',
                            }}
                            size="s"
                        />
                    </>
                }
                bottom={
                    <ActionBar
                        size="lg"
                        banner={`${summary.originName} → ${summary.destinationName}`}
                        cells={[
                            {
                                id: 'continue',
                                label: 'Continue',
                                sub: summary.win ? `Enter ${summary.destinationName}` : `Return to ${summary.originName}`,
                                icon: {
                                    symbol: 'chevron_right',
                                    color: summary.win ? 'var(--gold)' : 'var(--danger)',
                                },
                                accent: summary.win ? 'gold' : 'danger',
                                width: 'full',
                                onClick: onContinue,
                            },
                        ]}
                    />
                }
            >
                <div className="txend-shell">
                    <div className={`txend-card txend-hero${summary.win ? '' : ' txend-hero--loss'}`}>
                        <Typography variant="title" color={summary.win ? 'gold' : 'danger'}>
                            {heading}
                        </Typography>
                        <Typography variant="caption" color="accent">
                            {summary.originName} → {summary.destinationName}
                        </Typography>
                        <Typography variant="body" color="text">
                            {summary.message}
                        </Typography>
                    </div>

                    <div className="txend-card">
                        <div className="txend-row">
                            <Typography variant="caption" color="muted">CARGO</Typography>
                            <Typography variant="value" color="gold">
                                {summary.cargo.quantity}/{summary.cargo.maxQuantity} · {summary.cargo.integrity}%
                            </Typography>
                        </div>
                        <Bar
                            value={summary.cargo.integrity}
                            max={100}
                            tone={integrityTone}
                            size="sm"
                        />
                    </div>

                    {hasRewards ? (
                        <div className="txend-card">
                            <Typography variant="caption" color="muted">REWARDS</Typography>
                            {summary.xpRows.map((row, index) => (
                                <div key={`${row.name}-${index}`} className="txend-row">
                                    <Typography variant="label" color="text">{row.name}</Typography>
                                    <Typography variant="value" color={row.levels > 0 ? 'gold' : 'xp'}>
                                        +{row.gained} XP{row.levels > 0 ? ` (+${row.levels} LV)` : ''}
                                    </Typography>
                                </div>
                            ))}
                            {summary.goldGained > 0 ? (
                                <div className="txend-row">
                                    <Typography variant="label" color="text">Gold Earned</Typography>
                                    <Typography variant="value" color="gold">+{summary.goldGained} G</Typography>
                                </div>
                            ) : null}
                            {summary.loot.map((item, index) => (
                                <div key={`${item.name}-${index}`} className="txend-row">
                                    <Typography variant="label" color="text">{item.name}</Typography>
                                    <Typography variant="value" color="accent">×{item.quantity}</Typography>
                                </div>
                            ))}
                            {summary.jobLevelUps.map((entry, index) => (
                                <div key={`${entry}-${index}`} className="txend-row">
                                    <Typography variant="label" color="lv">{entry}</Typography>
                                    <Typography variant="value" color="gold">JLv UP</Typography>
                                </div>
                            ))}
                        </div>
                    ) : null}

                    {summary.crew.length > 0 ? (
                        <div className="txend-card">
                            <Typography variant="caption" color="muted">CARAVAN CREW</Typography>
                            {summary.crew.map((member) => (
                                <div key={member.id} className="txend-row">
                                    <span className="txend-crew-left">
                                        <Typography variant="label" color={member.alive ? 'text' : 'danger'} truncate>
                                            {member.name}
                                        </Typography>
                                        <Typography variant="caption" color="muted">
                                            {ownerLabel(member.owner)}
                                        </Typography>
                                    </span>
                                    <Typography variant="caption" color={member.alive ? 'accent' : 'danger'}>
                                        {member.alive ? `${member.hp}/${member.totalHp} HP` : 'DOWN'}
                                    </Typography>
                                </div>
                            ))}
                        </div>
                    ) : null}

                    {summary.journeyLog.length > 0 ? (
                        <div className="txend-card">
                            <Typography variant="caption" color="muted">
                                JOURNEY LOG ({summary.journeyLog.length})
                            </Typography>
                            <div className="txend-log">
                                {summary.journeyLog.map((line, index) => (
                                    <Typography key={`${index}-${line}`} variant="caption" color="text">
                                        · {line}
                                    </Typography>
                                ))}
                            </div>
                        </div>
                    ) : null}
                </div>
            </Layout>
        </div>
    );
}
