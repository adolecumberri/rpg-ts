/**
 * Normalizes a mission description (either a paragraph array or a text block
 * separated by blank lines) into clean paragraph strings for CSS text wrapping.
 */
export function missionParagraphs(description: string | readonly string[]): string[] {
    if (Array.isArray(description)) {
        return description
            .map((paragraph) => paragraph.trim())
            .filter(Boolean);
    }

    return (description as string)
        .split(/\r?\n\s*\r?\n/)
        .map((chunk) => chunk.replace(/\s*\r?\n\s*/g, ' ').trim())
        .filter(Boolean);
}
