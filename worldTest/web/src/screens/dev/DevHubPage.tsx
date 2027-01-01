import { Layout } from '../../components/layout/Layout';
import { ActionBar } from '../../components/actionBar/ActionBar';
import { Icon } from '../../ui/icons/Icon';
import { Typography } from '../../ui/typography/Typography';
import { useNavigation } from '../../router/NavigationProvider';
import type { PlainRouteName } from '../../router/routes';
import './DevHubPage.css';

type DevToolEntry = {
    route: PlainRouteName;
    path: string;
    title: string;
    description: string;
    symbol: string;
    color: string;
};

const DEV_TOOLS: readonly DevToolEntry[] = [
    {
        route: 'devEffort',
        path: '/dev/effort',
        title: 'Effort Missions Sandbox',
        description: 'Pick effort type, level & preset squad, then test the 100-tick clicker bar live.',
        symbol: 'sprint',
        color: 'var(--gold)',
    },
    {
        route: 'devDialog',
        path: '/dev/dialog',
        title: 'Dialog Showcase',
        description: 'Preview UI presets, story chats, mission lines, travel dialogs & custom editor.',
        symbol: 'forum',
        color: 'var(--accent)',
    },
    {
        route: 'devBattleground',
        path: '/dev/battleground',
        title: 'Battleground Sandbox',
        description: 'Simulate stats, growth curves, AI matchups & jump into live sandbox fights.',
        symbol: 'science',
        color: 'var(--gold)',
    },
    {
        route: 'devBags',
        path: '/dev/bags',
        title: 'Marble Bags Inspector',
        description: 'Inspect & draw from live Common, Rare, Very Rare & Unique travel bags.',
        symbol: 'casino',
        color: 'var(--gold)',
    },
    {
        route: 'ui',
        path: '/ui',
        title: 'UI Kit & Buttons',
        description: 'Reference gallery of button heights, accents, typography & pixel icons.',
        symbol: 'widgets',
        color: 'var(--accent)',
    },
];

/** `/dev`: index page linking every developer tool and UI showcase route. */
export function DevHubPage() {
    const { navigate } = useNavigation();

    return (
        <Layout
            top={
                <>
                    <Typography variant="title" truncate>Dev Tools</Typography>
                    <Icon source={{ symbol: 'terminal', color: 'var(--gold)' }} size="s" />
                </>
            }
            bottom={
                <ActionBar
                    size="lg"
                    banner="/dev · Developer Index"
                    cells={[]}
                    back={{ label: 'Back', onClick: () => navigate({ name: 'settings' }) }}
                />
            }
        >
            <div className="devhub-shell">
                <div className="devhub-intro">
                    <Typography variant="caption" color="muted">DEV SUBPAGES</Typography>
                    <Typography variant="body" color="text">
                        Jump straight to any sandbox, inspector, or UI preview page.
                    </Typography>
                </div>

                <div className="devhub-list">
                    {DEV_TOOLS.map((tool) => (
                        <button
                            key={tool.route}
                            type="button"
                            className="devhub-card"
                            onClick={() => navigate({ name: tool.route })}
                        >
                            <span className="devhub-icon" aria-hidden="true">
                                <Icon source={{ symbol: tool.symbol, color: tool.color }} size="m" />
                            </span>
                            <span className="devhub-body">
                                <span className="devhub-head">
                                    <Typography variant="subtitle" color="accent" truncate>
                                        {tool.title}
                                    </Typography>
                                    <Typography variant="caption" color="gold" className="devhub-path">
                                        {tool.path}
                                    </Typography>
                                </span>
                                <Typography variant="caption" color="muted" className="devhub-desc">
                                    {tool.description}
                                </Typography>
                            </span>
                            <span className="devhub-arrow" aria-hidden="true">
                                <Icon source={{ symbol: 'chevron_right', color: 'var(--muted)' }} size="s" />
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </Layout>
    );
}
