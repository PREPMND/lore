import { useNavigate } from 'react-router-dom';
import { api, useSession } from '../lib';
import type { User } from '../types';
import { AmbientWorld } from '../world/WorldExplorer';
import { LinkedAccounts } from '../components/LinkedAccounts';

export default function Welcome() {
  const { user, setUser } = useSession();
  const nav = useNavigate();
  const finish = async () => { setUser(await api<User>('/auth/me', { method: 'PATCH', body: { onboarded: 1 } })); nav('/'); };
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0"><AmbientWorld /></div>
      <div className="pointer-events-none absolute inset-0 bg-bg/40" />
      <div className="relative grid min-h-screen place-items-center p-4">
        <div className="journal fade-in w-full max-w-2xl p-7 md:p-10">
          <p className="eyebrow">Before you set out</p>
          <h1 className="h-display mt-2 text-4xl">Bring your past routes, {user?.name}.</h1>
          <p className="mt-3 text-muted">Link your coding profiles so the map shows what you have already practised. Each region shows how many problems you solved with its tags. You can change this later in Settings.</p>
          <div className="ornament my-6" />
          <LinkedAccounts cta="Link & continue" onDone={(s) => s && !Object.keys(s.errors).length && finish()} />
          <button className="mt-4 text-sm text-muted hover:text-text hover:underline" onClick={finish}>Skip for now</button>
        </div>
      </div>
    </div>
  );
}
