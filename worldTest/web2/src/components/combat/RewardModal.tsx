export type RewardModalRow = { name: string; gained: number; levels: number };
export type RewardModalItem = { name: string; quantity: number };

/**
 * The shared end-of-activity reward panel. Battle victory and mission
 * delivery both render through this component so the two paths cannot
 * drift into different layouts.
 */
export function RewardModal({
    title,
    win = false,
    message,
    xpRows,
    jobLevelUps,
    itemsGained,
    goldGained,
    onContinue,
}: {
    title: string;
    win?: boolean;
    message: string;
    xpRows?: RewardModalRow[];
    jobLevelUps?: string[];
    itemsGained?: RewardModalItem[];
    goldGained?: number;
    onContinue: () => void;
}) {
    return (
        <div className="fight-overlay fight-end-overlay">
            <div className="pixel-panel fight-end-modal">
                <div className={`fight-end-title${win ? ' fight-end-title--win' : ''}`}>
                    {title}
                </div>
                {xpRows && xpRows.length > 0 ? (
                    <div className="fight-end-section">
                        {xpRows.map((row) => (
                            <div key={row.name} className="fight-end-row">
                                <span className="fight-end-row-name">{row.name}</span>
                                <span className="fight-end-row-value">
                                    +{row.gained} XP
                                    {row.levels > 0 ? ' · level up!' : ''}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : null}
                {jobLevelUps && jobLevelUps.length > 0 ? (
                    <div className="fight-end-section">
                        {jobLevelUps.map((name) => (
                            <div key={name} className="fight-end-row fight-end-row--gold">
                                <span className="fight-end-row-name">✦ {name}</span>
                                <span className="fight-end-row-value">level up available</span>
                            </div>
                        ))}
                    </div>
                ) : null}
                {itemsGained && itemsGained.length > 0 ? (
                    <div className="fight-end-section">
                        {itemsGained.map((item) => (
                            <div key={item.name} className="fight-end-row">
                                <span className="fight-end-row-name">{item.name}</span>
                                <span className="fight-end-row-value">×{item.quantity}</span>
                            </div>
                        ))}
                    </div>
                ) : null}
                {goldGained ? (
                    <div className="fight-end-row fight-end-row--gold">
                        <span className="fight-end-row-name">Gold</span>
                        <span className="fight-end-row-value">+{goldGained} G</span>
                    </div>
                ) : null}
                <div className="fight-end-message">{message}</div>
                <button
                    type="button"
                    className="pixel-btn pixel-btn--primary"
                    onClick={onContinue}
                >
                    Continue
                </button>
            </div>
        </div>
    );
}
