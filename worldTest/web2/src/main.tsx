import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// The curated UI stylesheet (the pixel-art tokens live here too).
// Old pixelUI classes are kept as compatibility aliases while screens
// are migrated to the new `.button` primitives.
import './ui/buttons/Button.css';
import './style.css';
import './ui/icons/icons.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);
