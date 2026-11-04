import { useState, type ReactNode } from 'react';
import type { Example } from '../types';

/** Paragraphs with `inline code`. Plain text only — no HTML is rendered from content. */
export function Prose({ text }: { text?: string }) {
  if (!text?.trim()) return null;
  return (
    <div className="reading">
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">{p.split(/(`[^`]+`)/).map((s, j) => s.startsWith('`') && s.endsWith('`') ? <code key={j} className="rounded bg-paper-2 px-1">{s.slice(1, -1)}</code> : s)}</p>
      ))}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-7"><h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{title}</h3>{children}</section>
);

export function Examples({ items }: { items: Example[] }) {
  if (!items?.length) return null;
  return (
    <Section title="Examples">
      <div className="space-y-3">
        {items.map((e, i) => (
          <div key={i} className="example text-sm">
            <div className="code"><span className="text-ink-muted">Input&nbsp;&nbsp;</span>{e.input}</div>
            <div className="code"><span className="text-ink-muted">Output&nbsp;</span>{e.output}</div>
            {e.explain && <div className="mt-1 text-ink-muted">{e.explain}</div>}
          </div>
        ))}
      </div>
    </Section>
  );
}

export function Hints({ hints }: { hints: string[] }) {
  const [shown, setShown] = useState(0);
  if (!hints?.length) return null;
  return (
    <Section title={`Hints (${shown}/${hints.length})`}>
      <ol className="space-y-2 text-sm">
        {hints.slice(0, shown).map((h, i) => <li key={i} className="fade-in rounded-md bg-paper-2 px-3 py-2"><span className="mr-2 font-semibold">{i + 1}.</span>{h}</li>)}
      </ol>
      {shown < hints.length && <button className="mt-2 text-sm font-medium text-accent-2 underline-offset-2 hover:underline" onClick={() => setShown(shown + 1)}>Show hint {shown + 1}</button>}
    </Section>
  );
}

/** Learner-facing reading surface, shared by question pages and the Studio preview. */
export function Reading({ doc }: { doc: { scenario?: string; statement: string; io_desc?: string; examples: Example[]; constraints?: string; hints: string[]; image_url?: string; image_alt?: string; image_place?: string } }) {
  const img = doc.image_url && (
    <figure className="my-6"><img src={doc.image_url} alt={doc.image_alt || ''} className="max-h-96 rounded-md border border-paper-2" />{doc.image_alt && <figcaption className="mt-1 text-xs text-ink-muted">{doc.image_alt}</figcaption>}</figure>
  );
  return (
    <div>
      {doc.scenario && <p className="reading mb-5 border-l-2 border-accent-2 pl-4 text-lg italic leading-relaxed">{doc.scenario}</p>}
      {doc.image_place === 'before' && img}
      <div className="statement"><Prose text={doc.statement} /></div>
      {doc.image_place !== 'before' && img}
      {doc.io_desc && <Section title="Input & output"><Prose text={doc.io_desc} /></Section>}
      <Examples items={doc.examples} />
      {doc.constraints && <Section title="Constraints"><Prose text={doc.constraints} /></Section>}
      <Hints hints={doc.hints} />
    </div>
  );
}
