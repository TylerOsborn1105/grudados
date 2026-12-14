import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { getState, type State } from './api';
import { DEMO, onDemoChange } from './demo';
import { loadProfile, storeProfile, type LocalProfile } from './profile';
import { ensureUser } from './supabase';
import { captureLinks, getJoinCode } from './track';

type AppState = {
  loading: boolean;
  profile: LocalProfile;
  updateProfile: (patch: Partial<LocalProfile>) => Promise<void>;
  state: State;
  setState: (s: State) => void;
  refresh: () => Promise<void>;
  /** A partner's invite code from the link (?j=), until they join. */
  joinCode: string | null;
  setJoinCode: (c: string | null) => void;
};

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<LocalProfile>({ ageOk: false });
  const latest = useRef(profile);
  const [state, setState] = useState<State>({ couple: null });
  const [joinCode, setJoinCode] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setState(await getState());
    } catch {
      /* offline: keep what we have */
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const p = await loadProfile();
        latest.current = p;
        setProfile(p);
        await captureLinks();
        setJoinCode(await getJoinCode());
        if (!DEMO) await ensureUser().catch(() => {});
        await refresh();
      } finally {
        setLoading(false);
      }
    })();
  }, [refresh]);

  // The partner's answer arrives while the app is open: check when the tab comes back and every 20s while waiting.
  const waiting = !!state.couple && (!state.couple.paired || (!!state.today?.mine && !state.today?.partner));
  useEffect(() => {
    if (DEMO) return onDemoChange(() => { void refresh(); });
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onVis = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', onVis);
    const t = waiting ? setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 20000) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (t) clearInterval(t);
    };
  }, [refresh, waiting]);

  const updateProfile = useCallback(async (patch: Partial<LocalProfile>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setProfile(next);
    await storeProfile(next);
  }, []);

  return (
    <Ctx.Provider value={{ loading, profile, updateProfile, state, setState, refresh, joinCode, setJoinCode }}>
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
}
