import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, placeholder as cmPlaceholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting, HighlightStyle, foldGutter, codeFolding, foldService, foldEffect } from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { tags } from '@lezer/highlight';
import type { Lang } from '../stubs';

// Colours come from CSS variables (--cm-*), so every theme tints the code.
const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword, tags.modifier], color: 'var(--cm-kw)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--cm-str)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--cm-num)' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--cm-com)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.definition(tags.function(tags.variableName))], color: 'var(--cm-fn)' },
  { tag: [tags.typeName, tags.className, tags.standard(tags.typeName)], color: 'var(--cm-type)' },
]);
const editorTheme = EditorView.theme({
  '&': { height: '100%', background: 'var(--cm-bg)', color: 'var(--cm-text)', fontSize: 'var(--ed-font, 14px)' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", ui-monospace, monospace', lineHeight: '1.55' },
  '.cm-content': { caretColor: 'var(--accent)', padding: '12px 0' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '.cm-gutters': { background: 'var(--cm-bg)', color: 'var(--cm-gutter)', border: 'none', paddingLeft: '6px' },
  '.cm-activeLine': { background: 'var(--cm-line)' },
  '.cm-activeLineGutter': { background: 'var(--cm-line)', color: 'var(--cm-text)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': { background: 'var(--cm-sel) !important' },
  '.cm-matchingBracket': { background: 'var(--cm-sel)', outline: '1px solid var(--cm-gutter)' },
  '.cm-placeholder': { color: 'var(--cm-com)', fontStyle: 'italic' },
  '.cm-foldPlaceholder': { background: 'var(--cm-line)', border: '1px solid var(--cm-gutter)', color: 'var(--cm-com)', borderRadius: '4px', padding: '0 6px', margin: '0 4px', fontStyle: 'italic' },
  '.cm-foldGutter span': { color: 'var(--cm-gutter)', cursor: 'pointer', padding: '0 2px' },
  '&.cm-focused': { outline: 'none' },
});
export const LANG_EXT: Record<Lang, any> = { Python: python(), Java: java(), 'C++': cpp(), JavaScript: javascript(), TypeScript: javascript({ typescript: true }), Go: [], 'C#': java() };

export interface CodeEditorHandle { load: (text: string) => void }

/**
 * The comment block at the top of a template (LeetCode's TreeNode/ListNode definitions) is folded
 * to a single line so the function is what you see first. Returns the foldable range, if any.
 */
const LINE_COMMENT = /^(\/\/|#(?!include))/;
function headerComment(state: EditorState): { from: number; to: number } | null {
  const doc = state.doc;
  let n = 1;
  while (n <= doc.lines && !doc.line(n).text.trim()) n++;
  if (n > doc.lines) return null;
  const first = doc.line(n), t = first.text.trim();
  let last = n;
  if (t.startsWith('/*')) { while (last <= doc.lines && !doc.line(last).text.includes('*/')) last++; if (last > doc.lines) return null; }
  else if (LINE_COMMENT.test(t)) { while (last + 1 <= doc.lines && LINE_COMMENT.test(doc.line(last + 1).text.trim())) last++; }
  else return null;
  return last > n ? { from: first.to, to: doc.line(last).to } : null;
}
const foldHeader = (v: EditorView) => { const r = headerComment(v.state); if (r) v.dispatch({ effects: foldEffect.of(r) }); };
const BLANK_LINE = /\n([ \t]*)\n/; // first empty line, e.g. the body of a template's function

/**
 * CodeMirror with real indentation, bracket pairing and syntax colour, and deliberately no autocomplete.
 * `value` seeds the editor once; use the handle's load() to replace the text afterwards.
 */
export const CodeEditor = forwardRef<CodeEditorHandle, { value: string; lang: Lang; onChange: (v: string) => void; placeholder?: string; className?: string; label?: string; fontSize?: number; wrap?: boolean; extensions?: any[] }>(
  function CodeEditor({ value, lang, onChange, placeholder, className = '', label = 'Code editor', fontSize = 14, wrap = false, extensions = [] }, ref) {
    const host = useRef<HTMLDivElement>(null), view = useRef<EditorView | null>(null), cb = useRef(onChange);
    cb.current = onChange;
    const langComp = useMemo(() => new Compartment(), []), wrapComp = useMemo(() => new Compartment(), []);
    useImperativeHandle(ref, () => ({
      // '¦' in the text marks where the cursor should land; otherwise it goes to the first blank line
      load(text: string) {
        const v = view.current; if (!v) return;
        let at = text.indexOf('¦');
        const clean = text.replace('¦', '');
        if (at < 0) { const m = /\n([ \t]*)\n/.exec(clean); at = m ? m.index + 1 + m[1].length : clean.length; }
        v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: clean }, selection: { anchor: Math.min(at, clean.length) } });
        foldHeader(v);
        v.focus();
      },
    }));
    useEffect(() => {
      const v = new EditorView({
        parent: host.current!,
        state: EditorState.create({
          doc: value.replace('¦', ''),
          extensions: [
            lineNumbers(), codeFolding({ placeholderText: '… definitions' }), foldGutter({ openText: '▾', closedText: '▸' }),
            foldService.of((st, from) => { const r = headerComment(st); return r && st.doc.lineAt(from).to === r.from ? r : null; }),
            highlightActiveLineGutter(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(),
            indentUnit.of('    '), EditorState.tabSize.of(4), syntaxHighlighting(highlight), editorTheme, langComp.of(LANG_EXT[lang]), wrapComp.of(wrap ? EditorView.lineWrapping : []),
            ...(placeholder ? [cmPlaceholder(placeholder)] : []), ...extensions,
            keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
            EditorView.contentAttributes.of({ spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off', 'aria-label': label }),
            EditorView.updateListener.of((u) => { if (u.docChanged) cb.current(u.state.doc.toString()); }),
          ],
        }),
      });
      view.current = v;
      // cursor: the '¦' marker if present, else the first blank line (the empty function body in a template)
      const clean = value.replace('¦', ''); let at = value.indexOf('¦');
      if (at < 0) { const m = BLANK_LINE.exec(clean); at = m ? m.index + 1 + m[1].length : -1; }
      if (at >= 0) v.dispatch({ selection: { anchor: Math.min(at, clean.length) } });
      foldHeader(v);
      return () => v.destroy();
    }, []);
    useEffect(() => { view.current?.dispatch({ effects: langComp.reconfigure(LANG_EXT[lang]) }); }, [lang]);
    useEffect(() => { view.current?.dispatch({ effects: wrapComp.reconfigure(wrap ? EditorView.lineWrapping : []) }); }, [wrap]);
    useEffect(() => { view.current?.requestMeasure(); }, [fontSize]);
    return <div ref={host} className={`cm-host ${className}`} style={{ ['--ed-font' as string]: `${fontSize}px` }} />;
  },
);
