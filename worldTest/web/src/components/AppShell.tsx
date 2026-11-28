import { Outlet } from 'react-router-dom';
import { Layout } from './layout/Layout';

/** The app shell: every route renders inside the shared layout. */
export function AppShell() {
    return (
        <Layout>
            <Outlet />
        </Layout>
    );
}
