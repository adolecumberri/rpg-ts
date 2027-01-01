/** When true, the guard lets any URL through for development. */
export const ALLOW_DIRECT_ROUTES = import.meta.env.VITE_ALLOW_DIRECT_ROUTES === 'true';

/** When true, Settings displays the /dev tools shortcuts (always on in dev, opt-in via env in builds). */
export const SHOW_DEV_TOOLS = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEV_TOOLS === 'true';
