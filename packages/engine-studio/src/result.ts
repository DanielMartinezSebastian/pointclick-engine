/** What every order to the studio answers: what it made, or what is wrong and how to put it right. `code` does not change; the rest is to be read. */
export type Result<T = void> = { ok: true; value: T } | { ok: false; error: { code: string; message: string; hint?: string } };

export const done = <T>(value: T): Result<T> => ({ ok: true, value });
export const failed = (code: string, message: string, hint?: string): Result<never> => ({ ok: false, error: { code, message, ...(hint ? { hint } : {}) } });
