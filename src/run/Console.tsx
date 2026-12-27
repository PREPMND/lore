import { useEffect, useRef, useState } from 'react';
import { api } from '../lib';
import type { Example } from '../types';
import { build, cleanErr, examplesToCases, inputToCases, parseMethod, same, splitOutput, type Case } from './cpp';

type Row = Case & { got: string; debug: string; pass?: boolean };
type Outcome =
  | { kind: 'rows'; title: string; rows: Row[]; stderr: string; ms: number; runtime?: string }
  | { kind: 'raw'; out: string; err: string; ms: number; phase: string }
  | { kind: 'compile'; err: string }
  | { kind: 'note'; text: string };
type RunRes = { ok: boolean; phase: string; out: string; err: string; ms: number };

/**
 * The console under the editor: your own input cases, Run (your cases) and Check (the examples).
 * C++ runs on a free public compiler through our server; other languages keep the plain notes box.
 */
export function Console({ storeKey, lang, code, examples }: { storeKey: string; lang: string; code: string; examples?: Example[] }) {
  const [open, setOpenState] = useState(() => { try { return localStorage.getItem('dsa-console-open') === '1'; } catch { return false; } });
  const setOpen = (v: boolean) => { setOpenState(v); try { localStorage.setItem('dsa-console-open', v ? '1' : '0'); } catch { /* ignore */ } };
  const [tab, setTab] = useState<'input' | 'result'>('input');
  const [input, setInputState] = useState(() => { try { return localStorage.getItem(storeKey) || ''; } catch { return ''; } });
  const setInput = (v: string) => { setInputState(v); try { if (v) localStorage.setItem(storeKey, v); else localStorage.removeItem(storeKey); } catch { /* ignore */ } };
  const [busy, setBusy] = useState<'' | 'run' | 'check'>('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const cpp = lang === 'C++';
  const exCases = examplesToCases(examples);
  const method = cpp ? parseMethod(code) : null;
  const hint = method ? method.params.map((p) => `${p.name} = …`).join(', ') : '';
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== "'" || !cpp) return;
      e.preventDefault(); go(e.shiftKey ? 'run' : 'check');
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const exec = async (source: string, stdin = '') => api<RunRes>('/run', { body: { code: source, stdin } });

  async function go(mode: 'run' | 'check') {
    if (busy || !cpp) return;
    setOpen(true); setTab('result'); setBusy(mode);
    try {
      const raw = /\bint\s+main\s*\(/.test(code);
      if (raw) {
        if (mode === 'check') { setOutcome({ kind: 'note', text: 'Your code has its own main(), so Check can\'t call your function. Press Run: the Input box goes to standard input.' }); return; }
        const r = await exec('#include <bits/stdc++.h>\nusing namespace std;\n' + code, input);
        setOutcome(r.phase === 'compile' ? { kind: 'compile', err: cleanErr(r.err) } : { kind: 'raw', out: r.out, err: cleanErr(r.err), ms: r.ms, phase: r.phase });
        return;
      }
      const cases = mode === 'check' ? exCases : inputToCases(input);
      if (!cases.length) {
        setOutcome({ kind: 'note', text: mode === 'check' ? 'This question has no examples to check against. Add your own cases in Input and press Run.' : `Write one case per line in Input, for example:\n${hint || 'nums = [2, 7, 11, 15], target = 9'}` });
        if (mode === 'run') setTab('input');
        return;
      }
      const b = build(code, cases);
      if (b.ok === false) { setOutcome({ kind: 'note', text: b.reason }); return; }
      const r = await exec(b.source);
      if (r.phase === 'compile') { setOutcome({ kind: 'compile', err: cleanErr(r.err) }); return; }
      const parts = splitOutput(r.out, b.cases.length);
      const rows: Row[] = b.cases.map((c, i) => ({ ...c, got: parts[i].result, debug: parts[i].debug, pass: c.expected != null && parts[i].result !== '' ? same(parts[i].result, c.expected) : undefined }));
      const runtime = r.phase === 'timeout' ? 'Time limit: the program ran too long. Look for an endless loop.' : r.phase === 'runtime' ? 'The program crashed (runtime error). Common causes: reading past the end of a vector, or dividing by zero.' : undefined;
      setOutcome({ kind: 'rows', title: mode === 'check' ? 'Examples' : 'Your cases', rows, stderr: cleanErr(r.err), ms: r.ms, runtime });
    } catch (e: any) {
      setOutcome({ kind: 'note', text: e.message || 'Run failed.' });
    } finally { setBusy(''); }
  }

  const passed = outcome?.kind === 'rows' ? outcome.rows.filter((r) => r.pass).length : 0;
  const judged = outcome?.kind === 'rows' ? outcome.rows.filter((r) => r.pass !== undefined).length : 0;

  return (
    <div className={`console ${open ? 'is-open' : ''}`}>
      <div className="console-bar">
        <button type="button" className="console-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="console-caret" aria-hidden>▸</span> Console
        </button>
        {open && (
          <div className="console-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'input'} onClick={() => setTab('input')}>Input</button>
            <button role="tab" aria-selected={tab === 'result'} onClick={() => setTab('result')}>
              Result{outcome?.kind === 'rows' && judged > 0 && <span className={`console-score ${passed === judged ? 'is-pass' : 'is-fail'}`}>{passed}/{judged}</span>}
            </button>
          </div>
        )}
        <span className="flex-1" />
        {cpp ? (
          <>
            <button type="button" className="btn-ghost console-run" disabled={!!busy} onClick={() => go('run')} title="Run your own cases from Input (Ctrl+Shift+')">{busy === 'run' ? <span className="console-spin" aria-label="Running" /> : '▶'} Run</button>
            <button type="button" className="btn-primary console-check" disabled={!!busy} onClick={() => go('check')} title="Run the question's examples and compare (Ctrl+')">{busy === 'check' ? <span className="console-spin" aria-label="Checking" /> : '✓'} Check</button>
          </>
        ) : <span className="console-soon" title="C++ runs today. Other languages are coming.">Run works in C++</span>}
      </div>

      {open && (
        <div className="console-body">
          {tab === 'input' ? (
            <textarea ref={box} className="console-input" spellCheck={false} value={input} onChange={(e) => setInput(e.target.value)} aria-label="Your own test cases"
              placeholder={cpp ? `One case per line, then press Run.\n${hint || 'nums = [2, 7, 11, 15], target = 9'}\n\nLines starting with // are notes and are skipped.` : 'Notes, edge cases, a trace by hand. Kept on this device.'} />
          ) : busy ? (
            <p className="console-wait"><span className="console-spin" /> {busy === 'check' ? 'Compiling and checking the examples…' : 'Compiling and running…'} The first run can take a few seconds.</p>
          ) : !outcome ? (
            <p className="console-empty">Press <b>Check</b> to run the examples, or <b>Run</b> for your own cases.</p>
          ) : outcome.kind === 'note' ? (
            <p className="console-note">{outcome.text}</p>
          ) : outcome.kind === 'compile' ? (
            <div><p className="console-verdict is-fail">Compile error</p><pre className="console-pre is-err">{outcome.err}</pre></div>
          ) : outcome.kind === 'raw' ? (
            <div>
              <p className={`console-verdict ${outcome.phase === 'done' ? 'is-ok' : 'is-fail'}`}>{outcome.phase === 'done' ? 'Finished' : outcome.phase === 'timeout' ? 'Time limit' : 'Runtime error'}{outcome.ms ? <span className="console-ms"> · {outcome.ms} ms</span> : null}</p>
              <pre className="console-pre">{outcome.out || '(no output)'}</pre>
              {outcome.err && <pre className="console-pre is-err">{outcome.err}</pre>}
            </div>
          ) : (
            <div>
              <p className={`console-verdict ${judged === 0 ? 'is-ok' : passed === judged ? 'is-pass' : 'is-fail'}`}>
                {judged === 0 ? 'Finished' : passed === judged ? `All ${judged} match` : `${passed} of ${judged} match`}
                {outcome.ms ? <span className="console-ms"> · {outcome.ms} ms</span> : null}
              </p>
              {outcome.runtime && <p className="console-note is-err">{outcome.runtime}</p>}
              <div className="console-cases">
                {outcome.rows.map((r, i) => (
                  <section key={i} className={`console-case ${r.pass === true ? 'is-pass' : r.pass === false ? 'is-fail' : ''}`}>
                    <header><span className="console-dot" aria-hidden />{r.label}{r.pass === true ? ' · matches' : r.pass === false ? ' · differs' : ''}</header>
                    <dl>
                      <dt>Input</dt><dd><code>{r.input}</code></dd>
                      <dt>Output</dt><dd><code>{r.got || '(nothing)'}</code></dd>
                      {r.expected != null && <><dt>Expected</dt><dd><code>{r.expected}</code></dd></>}
                      {r.debug && <><dt>Printed</dt><dd><pre className="console-pre">{r.debug}</pre></dd></>}
                    </dl>
                  </section>
                ))}
              </div>
              {outcome.stderr && <pre className="console-pre is-err">{outcome.stderr}</pre>}
              <p className="console-foot">Checked against the visible examples only. Some answers can be right in another order; submit on the source for the full judge.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
