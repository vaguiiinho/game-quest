export const isFuture = (iso: string | null | undefined, now = Date.now()) => !!iso && new Date(iso).getTime() > now;
