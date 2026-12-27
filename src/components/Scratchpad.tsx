import { useEffect, useMemo, useRef, useState } from 'react';
import { api, useSession } from '../lib';
import { LANGS, parseSignature, renameFunction, stub, type Lang } from '../stubs';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor';
import { Select } from './Select';
import { Console } from '../run/Console';
import type { Example } from '../types';

/**
 * Practice editor: starts from the admin's template for this language, else a stub generated from the
 * question's real signature, else empty. Autosaves per question. With `consoleKey`, a console under the
 * editor runs C++ against your own cases or the examples.
 */
export function Scratchpad({ questionId, initial, initialLang, sourceUrl, fill, signature, templates, hideName, examples, consoleKey }: {
  questionId: number; initial?: string | null; initialLang?: string | null; sourceUrl?: string; fill?: boolean;
  signature?: string | null; templates?: Record<string, string>;
  /** while the canonical problem is hidden, rename the template's function to the scenario's */
  hideName?: boolean;
  examples?: Example[];
  /** localStorage key for the console's input box; no key, no console */
  consoleKey?: string;
}) {
  const { toast } = useSession();
  const ed = useRef<CodeEditorHandle>(null);
  const sig = useMemo(() => parseSignature(signature), [signature]);
  // order: source/admin template (function renamed while hidden) → stub from the signature → empty
  const starter = (l: Lang) => templates?.[l]?.trim() ? (hideName ? renameFunction(templates[l], sig?.name || 'solve') : templates[l]) : sig ? stub(l, sig) : '';
  const [lang, setLang] = useState<Lang>((LANGS as readonly string[]).includes(initialLang || '') ? (initialLang as Lang) : (Object.keys(templates || {})[0] as Lang) || 'Python');
  const seed = useMemo(() => initial || starter(lang), []);
  const [code, setCode] = useState(seed.replace('¦', ''));
  const [state, setState] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const first = useRef(true);
  // editor colours are separate from the world theme: some people want a calm, plain editor
  const [edTheme, setEdTheme] = useState(() => { try { return localStorage.getItem('dsa-editor-theme') || 'world'; } catch { return 'world'; } });
  const pickEdTheme = (t: string) => { setEdTheme(t); try { localStorage.setItem('dsa-editor-theme', t); } catch { /* ignore */ } };
  const hasStarter = !!starter(lang);
  const saved = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const [font, setFontState] = useState(() => Math.min(22, Math.max(11, +saved('dsa-ed-font', '14') || 14)));
  const [wrap, setWrapState] = useState(() => saved('dsa-ed-wrap', '0') === '1');
  const setFont = (n: number) => { const v = Math.min(22, Math.max(11, n)); setFontState(v); try { localStorage.setItem('dsa-ed-font', String(v)); } catch { /* ignore */ } };
  const setWrap = (w: boolean) => { setWrapState(w); try { localStorage.setItem('dsa-ed-wrap', w ? '1' : '0'); } catch { /* ignore */ } };

  const changeLang = (l: Lang) => {
    // untouched = empty, or exactly some language's starter (also covers code saved under another language)
    const norm = (s: string) => s.replace('¦', '').trim();
    const pristine = !code.trim() || LANGS.some((x) => norm(starter(x)) === code.trim());
    setLang(l);
    if (pristine) ed.current?.load(starter(l));
    else toast(`Kept your code. Press Reset to load the ${l} starter instead.`);
  };

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setState('dirty');
    const t = setTimeout(async () => {
      setState('saving');
      try { await api(`/questions/${questionId}/progress`, { body: { code, code_lang: lang } }); setState('saved'); }
      catch (e: any) { setState('dirty'); toast(e.message, 'err'); }
    }, 900);
    return () => clearTimeout(t);
  }, [code, lang]);

  return (
    <section className={`scratchpad card flex flex-col overflow-hidden ${fill ? 'h-full' : ''}`} data-ed={edTheme} aria-label="Practice editor">
      <header className="ed-toolbar">
        <span className="ed-state" aria-live="polite" data-state={state} title="Your code is saved to your account."><i aria-hidden /><b>{state === 'saving' ? 'Saving…' : state === 'dirty' ? 'Unsaved' : 'Saved'}</b></span>
        <Select className="input !w-auto !py-1 text-xs" value={edTheme} onChange={(e) => pickEdTheme(e.target.value)} aria-label="Editor colours" title="Editor colours">
          <option value="world">World colours</option><option value="calm">Calm dark</option><option value="light">Soft light</option><option value="mono">Plain mono</option>
        </Select>
        <Select className="input !w-auto !py-1 text-xs" value={lang} onChange={(e) => changeLang(e.target.value as Lang)} aria-label="Language">{LANGS.map((l) => <option key={l}>{l}</option>)}</Select>
        <span className="ed-size" role="group" aria-label="Text size"><button type="button" onClick={() => setFont(font - 1)} disabled={font <= 11} aria-label="Smaller text">A−</button><span aria-live="polite">{font}</span><button type="button" onClick={() => setFont(font + 1)} disabled={font >= 22} aria-label="Bigger text">A+</button></span>
        <button type="button" className={`btn-ghost !min-h-8 !px-3 !text-xs ${wrap ? '!border-gold !text-gold' : ''}`} aria-pressed={wrap} onClick={() => setWrap(!wrap)} title="Wrap long lines">Wrap</button>
        {hasStarter && <button className="btn-ghost !min-h-8 !px-3 !text-xs" onClick={() => ed.current?.load(starter(lang))} title="Replace the editor contents with the starter code">Reset</button>}
        <button className="btn-ghost !min-h-8 !px-3 !text-xs" onClick={() => navigator.clipboard.writeText(code).then(() => toast('Copied to clipboard'), () => toast('Copy failed', 'err'))}>Copy</button>
        {sourceUrl && <a className="btn-ghost !min-h-8 !px-3 !text-xs" href={sourceUrl} target="_blank" rel="noreferrer">Submit on source ↗</a>}
      </header>
      <CodeEditor ref={ed} value={seed} lang={lang} onChange={setCode} label={`${lang} solution`} fontSize={font} wrap={wrap}
        placeholder={hasStarter ? undefined : 'Write your solution here.'}
        className={`relative ${fill ? 'min-h-0 flex-1' : 'h-[min(62vh,560px)]'}`} />
      {consoleKey && <Console storeKey={consoleKey} lang={lang} code={code} examples={examples} />}
    </section>
  );
}
