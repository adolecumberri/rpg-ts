/**
 * The app's one error sink. Every catch that matters reports here so a
 * failure leaves a trace in the console (and can later be forwarded to
 * telemetry) instead of disappearing into a toast.
 */
export function reportError(context: string, error: unknown): void {
    // eslint-disable-next-line no-console
    console.error(`[rpg-ts] ${context}`, error);
}
