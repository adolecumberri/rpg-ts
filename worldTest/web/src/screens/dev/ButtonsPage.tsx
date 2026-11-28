import { useCallback, useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { Button } from '../../ui/buttons/Button';
import { ActionBar } from '../../components/actionBar/ActionBar';
import type { ActionBarCell } from '../../components/actionBar/ActionBar';
import {
    ICON_WIDTH_OPTIONS,
    initialIconSet,
    randomizeIconSet,
} from './buttonIcons';
import type { IconSet, IconWidth } from './buttonIcons';
import './ButtonsPage.css';

const TABS = ['sizes', 'states', 'icons', 'main'] as const;
type TestPage = typeof TABS[number];

const LABELS: Record<TestPage, string> = {
    sizes: 'Sizes',
    states: 'States',
    icons: 'Icons',
    main: 'Main',
};

type SetButtons = (cells: ActionBarCell[]) => void;

/** The 'main' tab: the plain Button primitives. */
function MainTab() {
    return (
        <div className="buttons-page">
            <Button label="sm" height="sm" />
            <Button label="md" height="md" />
            <Button label="lg" height="lg" />
            <Button label="selected" height="md" selected />
            <Button label="danger" height="md" accent="danger" />
            <Button label="gold" height="md" accent="gold" />
            <Button label="disabled" height="md" disabled />
        </div>
    );
}

function iconCells(set: IconSet, width: IconWidth): ActionBarCell[] {
    if (width === 'square') {
        return set.icons.map((item, index) => ({
            id: item.id,
            label: item.label,
            icon: { icon: item.id },
            accent: set.accent,
            selected: set.states[index] === 'selected',
            disabled: set.states[index] === 'disabled',
            iconOnly: true,
        }));
    }
    return set.icons.slice(0, 5).map((item, index) => ({
        id: item.id,
        label: item.label,
        icon: { icon: item.id },
        accent: set.accent,
        selected: set.states[index] === 'selected',
        disabled: set.states[index] === 'disabled',
        width,
    }));
}

/** The 'icons' tab: the width controls; the icons render in the footer. */
function IconsTab({ setButtons }: { setButtons: SetButtons }) {
    const [width, setWidth] = useState<IconWidth>('square');
    const [set, setSet] = useState(initialIconSet);

    useEffect(() => {
        setButtons(iconCells(set, width));
    }, [set, width, setButtons]);

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            gap: 'var(--s1)',
        }}>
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

            <Button
                height="sm"
                label="Randomize icons"
                onClick={() => setSet(randomizeIconSet())}
            />
        </div>
    );
}

/** The dev page: navbar tabs switch the body; the footer shows the tab's cells. */
export function ButtonsPage() {
    const [page, setPage] = useState<TestPage>('main');
    const [cells, setCells] = useState<ActionBarCell[]>([]);

    useEffect(() => {
        if (page !== 'icons') setCells([]);
    }, [page]);

    const setButtons: SetButtons = useCallback((next) => setCells(next), []);

    return (
        <Layout
            top={
                <div className="dev-tabs">
                    {TABS.map((id) => (
                        <Button
                            key={id}
                            label={LABELS[id]}
                            height="sm"
                            selected={page === id}
                            onClick={() => setPage(id)}
                        />
                    ))}
                </div>
            }
            bottom={<ActionBar cells={cells} />}
        >
            {page === 'icons' ? (
                <IconsTab setButtons={setButtons} />
            ) : page === 'main' ? (
                <MainTab />
            ) : null}
        </Layout>
    );
}
