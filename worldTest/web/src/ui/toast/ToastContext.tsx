import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '../icons/Icon';
import { Typography } from '../typography/Typography';
import './Toast.css';

export type ToastTone = 'accent' | 'gold' | 'danger' | 'info';

export type ToastOptions = {
    tone?: ToastTone;
    symbol?: string;
    durationMs?: number;
};

type ToastItem = {
    id: number;
    message: string;
    tone: ToastTone;
    symbol: string;
};

type ToastContextValue = {
    showToast: (message: string, options?: ToastOptions) => void;
    dismissToast: (id: number) => void;
    clearToasts: () => void;
};

const DEFAULT_DURATION_MS = 2600;
const MAX_VISIBLE_TOASTS = 3;

const DEFAULT_SYMBOL_BY_TONE: Record<ToastTone, string> = {
    accent: 'info',
    gold: 'check_circle',
    danger: 'error',
    info: 'notifications',
};

const ICON_COLOR_BY_TONE: Record<ToastTone, string> = {
    accent: 'var(--accent)',
    gold: 'var(--gold)',
    danger: 'var(--danger)',
    info: 'var(--info)',
};

const ToastContext = createContext<ToastContextValue | null>(null);

/**
 * Global toast host mounted inside `.game-canvas` (80u x 160u).
 * Floats cleanly below the top navbar without shifting screen layout and
 * survives route transitions so confirmations remain visible after navigation.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const nextIdRef = useRef(1);
    const timersRef = useRef(new Map<number, number>());

    const dismissToast = useCallback((id: number) => {
        const timer = timersRef.current.get(id);
        if (timer !== undefined) {
            window.clearTimeout(timer);
            timersRef.current.delete(id);
        }
        setToasts((current) => current.filter((item) => item.id !== id));
    }, []);

    const clearToasts = useCallback(() => {
        for (const timer of timersRef.current.values()) {
            window.clearTimeout(timer);
        }
        timersRef.current.clear();
        setToasts([]);
    }, []);

    const showToast = useCallback((message: string, options: ToastOptions = {}) => {
        const trimmed = message.trim();
        if (!trimmed) return;
        const id = nextIdRef.current++;
        const tone: ToastTone = options.tone ?? 'accent';
        const symbol = options.symbol ?? DEFAULT_SYMBOL_BY_TONE[tone];
        const durationMs = options.durationMs ?? DEFAULT_DURATION_MS;

        setToasts((current) => {
            const next = [...current, { id, message: trimmed, tone, symbol }];
            if (next.length <= MAX_VISIBLE_TOASTS) return next;
            const dropped = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
            for (const entry of dropped) {
                const timer = timersRef.current.get(entry.id);
                if (timer !== undefined) {
                    window.clearTimeout(timer);
                    timersRef.current.delete(entry.id);
                }
            }
            return next.slice(-MAX_VISIBLE_TOASTS);
        });

        const timer = window.setTimeout(() => {
            timersRef.current.delete(id);
            setToasts((current) => current.filter((item) => item.id !== id));
        }, durationMs);
        timersRef.current.set(id, timer);
    }, []);

    useEffect(() => {
        const timers = timersRef.current;
        return () => {
            for (const timer of timers.values()) {
                window.clearTimeout(timer);
            }
            timers.clear();
        };
    }, []);

    const value = useMemo<ToastContextValue>(
        () => ({ showToast, dismissToast, clearToasts }),
        [showToast, dismissToast, clearToasts],
    );

    return (
        <ToastContext.Provider value={value}>
            {children}
            {toasts.length > 0 ? (
                <div className="toast-viewport" role="region" aria-label="Notifications" aria-live="polite">
                    {toasts.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`toast-card toast-card--${item.tone}`}
                            role="status"
                            onClick={() => dismissToast(item.id)}
                        >
                            <span className="toast-icon" aria-hidden="true">
                                <Icon
                                    source={{ symbol: item.symbol, color: ICON_COLOR_BY_TONE[item.tone] }}
                                    size="s"
                                />
                            </span>
                            <Typography
                                variant="label"
                                color={item.tone === 'danger' ? 'danger' : item.tone === 'gold' ? 'gold' : 'text'}
                                className="toast-text"
                            >
                                {item.message}
                            </Typography>
                        </button>
                    ))}
                </div>
            ) : null}
        </ToastContext.Provider>
    );
}

export function useToast(): ToastContextValue {
    const value = useContext(ToastContext);
    if (!value) {
        throw new Error('useToast must be used inside ToastProvider.');
    }
    return value;
}
