import { useState } from 'react';

/** Custom input and notes under the editor: plain text, kept on this device per question. Nothing here is run. */
export function ScratchNotes({ id }: { id: number }) {
  const key = `dsa-scratch-${id}`;
  const [text, setText] = useState(() => { try { return localStorage.getItem(key) || ''; } catch { return ''; } });
  const save = (v: string) => { setText(v); try { if (v) localStorage.setItem(key, v); else localStorage.removeItem(key); } catch { /* storage unavailable */ } };
  return (
    <div className="scratch-notes">
      <label htmlFor={key} className="scratch-notes-title">Custom input &amp; notes <span>kept on this device, never run</span></label>
      <textarea id={key} className="scratch-notes-box" spellCheck={false} placeholder={'Try your own input, trace a case by hand, or note the edge cases:\n\nnums = [2, 7, 11, 15], target = 9\n→ expect [0, 1]'} value={text} onChange={(e) => save(e.target.value)} />
    </div>
  );
}
