export const TEMOIN = 'gira_session';
export const json = (code: number, corps: unknown, entetes: Record<string, string> = {}) => new Response(JSON.stringify(corps), { status: code, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...entetes } });
export const temoinDe = (r: Request) => r.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${TEMOIN}=([^;]+)`))?.[1] ?? '';
