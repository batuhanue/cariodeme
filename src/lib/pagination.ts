export function encodeCursor(ts: number, id: string): string {
  return `${ts}_${id}`;
}

export function decodeCursor(value?: string | null): { ts: number; id: string } | null {
  if (!value) return null;
  const [ts, id] = value.split('_');
  if (!ts || !id) return null;
  return { ts: Number(ts), id };
}
