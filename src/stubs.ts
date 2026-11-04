// Starter code: turns a question's signature ("Function: `int[] f(int[] a, long b)`") into a stub in the
// chosen language, so the learner writes inside the function. '¦' marks where the cursor should land.

export const LANGS = ['Python', 'Java', 'C++', 'JavaScript', 'TypeScript', 'Go', 'C#'] as const;
export type Lang = (typeof LANGS)[number];

interface Sig { ret: string; name: string; params: { type: string; name: string }[] }

export function parseSignature(text?: string | null): Sig | null {
  const m = /`?([A-Za-z_][\w<>\[\], ]*?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)`?/.exec(text || '');
  if (!m || /^(Function|Input|Output)$/i.test(m[2])) return null;
  const params = m[3].split(',').map((p) => p.trim()).filter(Boolean).map((p) => {
    const parts = p.split(/\s+/);
    return { type: parts.slice(0, -1).join(' ') || 'int', name: parts[parts.length - 1] };
  });
  return { ret: m[1].replace(/^(public|static|\s)+/g, '').trim(), name: m[2], params };
}

const T: Record<string, Record<string, string>> = {
  cpp: { 'int[]': 'vector<int>', 'long[]': 'vector<long long>', 'char[][]': 'vector<vector<char>>', 'int[][]': 'vector<vector<int>>', 'String[]': 'vector<string>', String: 'string', boolean: 'bool', long: 'long long', TreeNode: 'TreeNode*', ListNode: 'ListNode*' },
  ts: { int: 'number', long: 'number', double: 'number', 'int[]': 'number[]', 'long[]': 'number[]', 'int[][]': 'number[][]', 'char[][]': 'string[][]', String: 'string', 'String[]': 'string[]', boolean: 'boolean', TreeNode: 'TreeNode | null', ListNode: 'ListNode | null', void: 'void' },
  go: { int: 'int', long: 'int64', 'int[]': '[]int', 'long[]': '[]int64', 'int[][]': '[][]int', 'char[][]': '[][]byte', String: 'string', 'String[]': '[]string', boolean: 'bool', TreeNode: '*TreeNode', ListNode: '*ListNode', void: '' },
  cs: { String: 'string', 'String[]': 'string[]', boolean: 'bool', 'char[][]': 'char[][]' },
};
const map = (k: string, t: string) => T[k][t] ?? t;

/** Only called with a real signature: without one the editor starts empty rather than with a fake stub. */
export function stub(lang: Lang, sig: Sig): string {
  const name = sig.name;
  const names = (sig?.params || []).map((p) => p.name).join(', ');
  const ret = sig?.ret || 'void';
  switch (lang) {
    case 'Python': return `def ${name}(${names}):\n    ¦\n`;
    case 'Java': return `class Solution {\n    public ${ret} ${name}(${(sig?.params || []).map((p) => `${p.type} ${p.name}`).join(', ')}) {\n        ¦\n    }\n}\n`;
    case 'C#': return `public class Solution {\n    public ${map('cs', ret)} ${name[0].toUpperCase() + name.slice(1)}(${(sig?.params || []).map((p) => `${map('cs', p.type)} ${p.name}`).join(', ')}) {\n        ¦\n    }\n}\n`;
    case 'C++': return `class Solution {\npublic:\n    ${map('cpp', ret)} ${name}(${(sig?.params || []).map((p) => `${map('cpp', p.type)}${/vector|string/.test(map('cpp', p.type)) ? '&' : ''} ${p.name}`).join(', ')}) {\n        ¦\n    }\n};\n`;
    case 'JavaScript': return `function ${name}(${names}) {\n    ¦\n}\n`;
    case 'TypeScript': return `function ${name}(${(sig?.params || []).map((p) => `${p.name}: ${map('ts', p.type)}`).join(', ')}): ${map('ts', ret)} {\n    ¦\n}\n`;
    case 'Go': { const r = map('go', ret); return `func ${name}(${(sig?.params || []).map((p) => `${p.name} ${map('go', p.type)}`).join(', ')})${r ? ' ' + r : ''} {\n    ¦\n}\n`; }
  }
}

/**
 * Renames the solution function in a starter template (e.g. LeetCode's `twoSum`) so a scenario's
 * template doesn't give away the canonical problem. Keeps C#-style capitalisation.
 */
export function renameFunction(code: string, to: string): string {
  // look only at real code inside the Solution class: LeetCode's comment blocks (TreeNode/ListNode
  // definitions) contain constructor calls that would otherwise look like the solution method
  const start = Math.max(0, code.search(/class\s+Solution|func\s|var\s+\w+\s*=\s*function|function\s+\w+/));
  const body = code.slice(start).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/^\s*#.*$/gm, '');
  const m = /def\s+(\w+)\s*\(\s*self/.exec(body) || /func\s+(\w+)\s*\(/.exec(body) || /var\s+(\w+)\s*=\s*function/.exec(body)
    || /function\s+(\w+)\s*\(/.exec(body) || /\b(\w+)\s*\([^()]*\)\s*(?:const\s*)?\{/.exec(body);
  const from = m?.[1];
  if (!from || ['if', 'for', 'while', 'switch', 'Solution'].includes(from)) return code;
  const target = /^[A-Z]/.test(from) ? to[0].toUpperCase() + to.slice(1) : to;
  return code.replace(new RegExp(`\\b${from}\\b`, 'g'), target);
}
