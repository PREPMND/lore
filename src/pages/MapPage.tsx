import { useSearchParams } from 'react-router-dom';
import { useApi, useSession } from '../lib';
import { THEMES } from '../themes';
import type { Topic, TopicLink } from '../types';
import { WorldExplorer, Legend } from '../world/WorldExplorer';
import { Trail } from '../components/Trail';
import { ErrorBox, Loading } from '../components/ui';

/** The world on its own screen: click a landmark to focus it, then "Open region" for its questions. */
export default function MapPage() {
  const { theme } = useSession();
  const words = THEMES[theme].words;
  const { data, error, loading, reload } = useApi<{ topics: Topic[]; links: TopicLink[] }>('/topics');
  const route = useApi<any>('/dashboard').data?.route || [];
  const [params, setParams] = useSearchParams();
  const sel = params.get('t'); // selection lives in the URL so returning from a region restores it
  const select = (s: string | null) => setParams(s ? { t: s } : {}, { replace: true });
  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox msg={error} retry={reload} />;
  const { topics, links } = data!;
  return (
    <div className="fade-in space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="eyebrow">World map</p><h1 className="h-display mt-1 text-3xl">{words.world}</h1></div>
        <div className="space-y-1 text-right"><Legend /><p className="text-xs text-muted">Click a landmark, then Open region · keys: arrows, + / −, Q / E, 0</p></div>
      </header>
      <WorldExplorer topics={topics} links={links} route={route} selected={sel} onSelect={select} full />
      <section className="journal p-6"><h2 className="banner !text-lg">{words.trail}</h2><Trail topics={topics} selected={sel} onSelect={select} /></section>
    </div>
  );
}
