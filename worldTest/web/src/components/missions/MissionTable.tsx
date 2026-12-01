import './MissionTable.css';
import type { BoardMission } from '../../screens/missions/boardMission';
import { Typography } from '../../ui/typography/Typography';

export function MissionRow({
    mission,
    onSelect,
}: {
    mission: BoardMission;
    onSelect?: (id: string) => void;
}) {
    return (
        <button
            type="button"
            className="mission-row"
            onClick={() => onSelect?.(mission.id)}
        >
            <span className="mission-cell mission-cell--title">
                {mission.repeat ? (
                    <Typography variant="value" color="accent" as="span">✓</Typography>
                ) : null}
                {mission.kind === 'transport' ? (
                    <Typography variant="caption" color="accent2" as="span" className="mission-tag">T</Typography>
                ) : null}
                <Typography variant="body" color="accent" as="span" className="mission-title-text">
                    {mission.title}
                </Typography>
            </span>
            <Typography variant="body" as="span" className="mission-cell--num">
                {mission.level}
            </Typography>
            <Typography variant="body" as="span" className="mission-cell--num">
                {mission.days}
            </Typography>
            <Typography variant="value" color="gold" as="span" className="mission-cell--num">
                {mission.commission}
            </Typography>
        </button>
    );
}

export function MissionTable({
    missions,
    onSelect,
}: {
    missions: BoardMission[];
    onSelect?: (id: string) => void;
}) {
    return (
        <div className="mission-table">
            <div style={{
                display: "grid",
                gridTemplateColumns: 'minmax(0, 1fr) var(--s8) var(--s16) var(--s12)',
                gap: "var(--s1)",
                padding: '0 var(--s1)',
                textTransform: "uppercase",
            }}>
                <Typography variant="caption" as="span" className="mission-cell--title">Mission</Typography>
                <Typography variant="caption" as="span" className="mission-cell--num">Lvl</Typography>
                <Typography variant="caption" as="span" className="mission-cell--num">Days</Typography>
                <Typography variant="caption" as="span" className="mission-cell--num">Comis</Typography>
            </div>
            {
                missions.length === 0 ? (
                    <Typography variant="caption" as="div" className="mission-table-empty">
                        No missions here.
                    </Typography>
                ) : (
                    missions.map((mission) => (
                        <MissionRow
                            key={mission.id}
                            mission={mission}
                            onSelect={onSelect}
                        />
                    ))
                )
            }
        </div >
    );
}
