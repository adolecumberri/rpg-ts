import { useCallback, useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { Button } from '../../ui/buttons/Button';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell, ActionBarSize } from '../../components/actionBar/ActionBar';
import {
    ICON_WIDTH_OPTIONS,
    initialIconSet,
    randomizeIconSet,
} from './buttonIcons';
import type { IconSet, IconWidth } from './buttonIcons';
import { Typography } from '../../ui/typography/Typography';
import type { TypographyVariant } from '../../ui/typography/Typography';


const TABS = ['icons', 'text', 'main'] as const;
type TestPage = typeof TABS[number];

const LABELS: Record<TestPage, string> = {
    icons: 'Icons',
    text: 'Text',
    main: 'Main',
};

type SetButtons = (cells: ActionBarCell[]) => void;

/** The 'main' tab: the plain Button primitives. */
function MainTab() {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--s2)',
                padding: 'var(--s2)',
            }}
        >
            <Button label="sm" height="sm" />
            <Button label="md" height="md" />
            <Button label="lg" height="lg" />
            <Button label="selected" height="md" selected />
            <Button label="danger" height="md" accent="danger" />
            <Button label="gold" height="md" accent="gold" />
            <Button label="disabled" height="md" disabled />
        </div >
    );
}

const TEXT_VARIANTS: TypographyVariant[] = [
    'title', 'subtitle', 'label', 'body', 'caption', 'value',
];

/** The 'text' tab: pick a role and watch the sample text change. */
function TextTab() {
    const [variant, setVariant] = useState<TypographyVariant>('body');

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            gap: 'var(--s1)',
        }}>
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 'var(--s1)',
            }}>
                {TEXT_VARIANTS.map((value) => (
                    <Button
                        key={value}
                        height="sm"
                        label={value}
                        selected={variant === value}
                        onClick={() => setVariant(value)}
                    />
                ))}
            </div>

            <div style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 'var(--s2)',
            }}>
                <Typography variant={variant} as="div">
                    The quick brown fox jumps over the lazy dog
                </Typography>
            </div>
        </div>
    );
}

const TEST_COUNTS = [1, 4, 8, 16, 20, 50] as const;

function iconCells(set: IconSet, width: IconWidth, count: number): ActionBarCell[] {
    return Array.from({ length: count }, (_, index) => {
        const item = set.icons[index % set.icons.length];
        return {
            id: `${item.id}-${index}`,
            label: item.label,
            icon: { icon: item.id },
            accent: set.accent,
            selected: set.states[index % set.states.length] === 'selected',
            disabled: set.states[index % set.states.length] === 'disabled',
            iconOnly: width === 'icon',
            width,
        };
    });
}

/** The 'icons' tab: the width controls; the icons render in the footer. */
function IconsTab({
    setButtons,
    height,
    setHeight,
}: {
    setButtons: SetButtons;
    height: ActionBarSize;
    setHeight: (height: ActionBarSize) => void;
}) {
    const [width, setWidth] = useState<IconWidth>('icon');
    const [set, setSet] = useState(initialIconSet);
    const [count, setCount] = useState<number>(4);

    useEffect(() => {
        setButtons(iconCells(set, width, count));
    }, [set, width, count, setButtons]);

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            gap: 'var(--s1)',
        }}>
            <div>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, 1fr)',
                    gap: 'var(--s1)',
                }}>
                    {ICON_WIDTH_OPTIONS.map((option) => (
                        <Button
                            key={String(option.value)}
                            height="sm"
                            label={option.label}
                            selected={width === option.value}
                            onClick={() => setWidth(option.value)}
                        />
                    ))}
                </div>
            </div>

            <div>
                <Button
                    height="sm"
                    label="Randomize icons"
                    onClick={() => setSet(randomizeIconSet())}
                />
            </div>

            <div>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, 1fr)',
                    gap: 'var(--s1)',
                }}>
                    {TEST_COUNTS.map((value) => (
                        <Button
                            key={value}
                            height="sm"
                            label={String(value)}
                            selected={count === value}
                            onClick={() => setCount(value)}
                        />
                    ))}
                </div>
            </div>

            <div>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 'var(--s1)',
                }}>
                    {(['lg', 'md', 'sm'] as const).map((value) => (
                        <Button
                            key={value}
                            height="sm"
                            label={value.toUpperCase()}
                            selected={height === value}
                            onClick={() => setHeight(value)}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

/** The dev page: navbar tabs switch the body; the footer shows the tab's cells. */
export function ButtonsPage() {
    const [page, setPage] = useState<TestPage>('main');
    const [cells, setCells] = useState<ActionBarCell[]>([]);
    const [height, setHeight] = useState<ActionBarSize>('lg');

    useEffect(() => {
        if (page !== 'icons') setCells([]);
    }, [page]);

    const setButtons: SetButtons = useCallback((next) => setCells(next), []);

    return (
        <Layout
            top={
                <div style={{
                    display: 'flex',
                    gap: 'var(--s1)',
                    width: '100%',
                }}>
                    {
                        TABS.map((id) => (
                            <Button
                                key={id}
                                label={LABELS[id]}
                                height="sm"
                                selected={page === id}
                                onClick={() => setPage(id)}
                                style={{ flex: 1 }}
                            />
                        ))
                    }
                </div >
            }
            bottom={< ActionBar cells={cells} size={height} />}
        >
            {page === 'icons' ? (
                <IconsTab setButtons={setButtons} height={height} setHeight={setHeight} />
            ) : page === 'text' ? (
                <TextTab />
            ) : page === 'main' ? (
                <MainTab />
            ) : null}
        </Layout >
    );
}
