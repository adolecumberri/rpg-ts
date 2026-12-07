/* eslint-disable spaced-comment */
/// <reference types="vite/client" />
/* eslint-enable spaced-comment */

interface ImportMetaEnv {
    readonly VITE_UI_WIDTH?: string;
    readonly VITE_UI_HEIGHT?: string;
    readonly VITE_ALLOW_DIRECT_ROUTES?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
