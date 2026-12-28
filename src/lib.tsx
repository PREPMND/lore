import { createContext, useCallback, useContext, useEffect, useState, type ReactNode , useRef } from 'react';
import type { ThemeId, User, TopicState, Status } from './types';
import { DEFAULT_THEME, isThemeId, THEMES } from './themes';
import { loadFonts } from './fonts';

export class ApiError extends Error { constructor(message: string, public status: number, public errors?: Record<string, string>) { super(message); } }

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch(`/api${path}`, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: opts.body ? { 'content-type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data.error || `Request failed (${r.status})`, r.status, data.errors);
  return data;
}

/** Fetch on mount / when deps change. `reload` re-runs it. */
export function useApi<T = any>(path: string | null, deps: unknown[] = []) {
  const [state, set] = useState<{ data?: T; error?: string; status?: number; loading: boolean }>({ loading: !!path });
  const load = useCallback(() => {
    if (!path) return;
    set((s) => ({ ...s, loading: true, error: undefined }));
    api<T>(path).then((data) => set({ data, loading: false })).catch((e) => set({ error: e.message, status: e.status, loading: false }));
  }, [path, ...deps]);
  useEffect(load, [load]);
  return { ...state, reload: load, setData: (data: T) => set({ data, loading: false }) };
}

// ---------- session + theme ----------
interface Session {
  user: User | null; loading: boolean; setUser: (u: User | null) => void;
  theme: ThemeId; setTheme: (t: ThemeId) => void; toast: (msg: string, tone?: 'ok' | 'err') => void;
  /** A premium theme being tried on without saving; `theme` already reflects it. */
  preview: ThemeId | null; setPreview: (t: ThemeId | null) => void;
  /** Whether this user may use a theme (free themes always; premium ones with Premium or a purchase). */
  canUse: (t: ThemeId) => boolean;
  /** Focus mode: no ambient effects or decorations, plain theme colours, for low-power devices and deep work. */
  lite: boolean; setLite: (on: boolean) => void;
}
const Ctx = createContext<Session>(null as any);
export const useSession = () => useContext(Ctx);

const readTheme = (): ThemeId => { try { const t = localStorage.getItem('dsa-theme') || ''; return isThemeId(t) ? t : DEFAULT_THEME; } catch { return DEFAULT_THEME; } };

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<ThemeId>(readTheme);
  const [preview, setPreviewState] = useState<ThemeId | null>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // previews end on their own after 90 seconds
  const setPreview = (t: ThemeId | null) => { clearTimeout(previewTimer.current); setPreviewState(t); if (t) previewTimer.current = setTimeout(() => setPreviewState(null), 90e3); };
  const [lite, setLiteState] = useState(() => { try { const m = new URLSearchParams(location.search).get('mode'); if (m === 'lite' || m === 'full') localStorage.setItem('dsa-lite', m === 'lite' ? '1' : '0'); return localStorage.getItem('dsa-lite') === '1'; } catch { return false; } });
  const setLite = (on: boolean) => { setLiteState(on); try { localStorage.setItem('dsa-lite', on ? '1' : '0'); } catch { /* storage unavailable */ } };
  useEffect(() => { if (lite) document.documentElement.dataset.lite = '1'; else delete document.documentElement.dataset.lite; }, [lite]);
  const [toasts, setToasts] = useState<{ id: number; msg: string; tone: string }[]>([]);

  const unlocked = (u: User | null, t: ThemeId) => !THEMES[t].premium || !!u?.unlocked?.some((id) => id === '*' || id === `theme:${t}`);
  useEffect(() => { api<User>('/auth/me').then((u) => { setUser(u); if (isThemeId(u.theme)) setThemeState(unlocked(u, u.theme) ? u.theme : DEFAULT_THEME); }).catch(() => {}).finally(() => setLoading(false)); }, []);
  const shown = preview ?? theme;
  useEffect(() => {
    document.documentElement.dataset.theme = shown;
    loadFonts(shown);
    try { localStorage.setItem('dsa-theme', theme); } catch { /* storage unavailable */ }
  }, [theme, shown]);
  useEffect(() => { document.documentElement.dataset.plan = user?.plan === 'premium' ? 'premium' : 'free'; }, [user?.plan]);
  useEffect(() => { document.documentElement.dataset.motion = user?.reduced_motion ? 'reduced' : 'full'; }, [user?.reduced_motion]);

  const canUse = (t: ThemeId) => unlocked(user, t);
  // a locked theme opens as a preview instead of being saved
  const setTheme = (t: ThemeId) => {
    if (!canUse(t)) { setPreview(t); return; }
    setPreview(null); setThemeState(t);
    if (user) api<User>('/auth/me', { method: 'PATCH', body: { theme: t } }).then(setUser).catch(() => {});
  };
  const toast = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  };
  return (
    <Ctx.Provider value={{ user, loading, setUser, theme: shown, setTheme, toast, preview, setPreview, canUse, lite, setLite }}>
      {children}
      <div className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 md:bottom-6" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`fade-in card max-w-sm px-4 py-3 text-sm shadow-xl ${t.tone === 'err' ? 'border-danger/60 text-danger' : ''}`}>{t.msg}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

// ---------- shared vocabulary ----------
export const STATE_META: Record<TopicState, { label: string; glyph: string; desc: string }> = {
  unexplored: { label: 'Unexplored', glyph: '○', desc: 'No recorded activity yet' },
  progress: { label: 'In progress', glyph: '◔', desc: 'Activity recorded, under half solved' },
  practiced: { label: 'Practiced', glyph: '◑', desc: '≥ 50% of questions solved' },
  strong: { label: 'Strong', glyph: '●', desc: '≥ 80% solved (min. 3) and nothing due' },
  revision: { label: 'Needs revision', glyph: '↺', desc: 'At least one question is due for revision' },
};
export const STATUS_META: Record<Exclude<Status, null>, { label: string; short: string }> = {
  attempted: { label: 'Attempted', short: 'Attempted' },
  solved_hints: { label: 'Solved with hints', short: 'With hints' },
  solved_independent: { label: 'Solved independently', short: 'Solved' },
  viewed_solution: { label: 'Viewed solution', short: 'Viewed sol.' },
  mastered: { label: 'Mastered', short: 'Mastered' },
};
export const SOLVED: Status[] = ['solved_independent', 'solved_hints', 'mastered'];
export const fmtDate = (s?: string | null) => (s ? new Date(s.length === 10 ? s + 'T00:00:00' : s.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—');
export const relDays = (d?: string | null) => {
  if (!d) return '';
  const diff = Math.round((new Date(d + 'T00:00:00').getTime() - new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00').getTime()) / 864e5);
  return diff < 0 ? `${-diff}d overdue` : diff === 0 ? 'due today' : `in ${diff}d`;
};
