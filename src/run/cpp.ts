/**
 * Builds a runnable C++ program around a LeetCode-style `class Solution` method:
 * each test case becomes typed C++ values, the method is called, and the result is printed
 * in one canonical form so it can be compared with the expected output.
 */
import type { Example } from '../types';

export type Param = { type: string; name: string };
export type Method = { ret: string; name: string; params: Param[] };
export type Case = { label: string; input: string; expected?: string };
export type Built = { ok: true; source: string; cases: Case[] } | { ok: false; reason: string };

const SCALARS = new Set(['int', 'long', 'long long', 'double', 'float', 'bool', 'string', 'char', 'unsigned', 'unsigned int', 'size_t', 'int64_t']);
export const PRELUDE_LINES = 2;
const PRELUDE = '#include <bits/stdc++.h>\nusing namespace std;\n';

/** clean a declared parameter type down to the value type we can construct */
const bare = (t: string) => t.replace(/\bconst\b/g, '').replace(/[&*]/g, '').replace(/\s+/g, ' ').replace(/\s*([<>,])\s*/g, '$1').trim();

export function supported(t: string): boolean {
  const b = bare(t);
  if (SCALARS.has(b)) return true;
  const m = /^vector<(.+)>$/.exec(b);
  return !!m && supported(m[1]);
}

/** the first public method of `class Solution` (constructors skipped) */
export function parseMethod(code: string): Method | null {
  const at = code.search(/class\s+Solution\b/);
  if (at < 0) return null;
  const body = code.slice(at);
  const re = /(?:^|[;{}:\n])\s*((?:const\s+)?[A-Za-z_][\w:]*(?:\s*<[^(){};]*>)?(?:\s*[&*])?)\s+([A-Za-z_]\w*)\s*\(([^()]*)\)\s*(?:const\s*)?\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const [, ret, name, args] = m;
    if (name === 'Solution' || /^(if|for|while|switch|return)$/.test(name)) continue;
    const params: Param[] = splitTop(args, ',').map((p) => p.trim()).filter(Boolean).map((p) => {
      const pm = /^(.*?)([A-Za-z_]\w*)\s*$/.exec(p.replace(/=.*$/, '').trim());
      return pm ? { type: pm[1].trim(), name: pm[2] } : { type: p, name: 'x' };
    });
    return { ret: ret.trim(), name, params };
  }
  return null;
}

/** split on a separator that is not inside brackets or quotes */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = []; let depth = 0; let q = ''; let cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') { cur += s[++i] ?? ''; continue; } if (c === q) q = ''; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if ('[({'.includes(c)) depth++;
    if ('])}'.includes(c)) depth--;
    if (c === sep && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

const LENGTHY = /^(n|m|len|length|size|count|numsSize)$/i;

/** "a = [1,2], k = 3" or "[1,2], 3" or one value per line → one value string per parameter */
export function caseValues(input: string, count: number): string[] | null {
  const text = input.replace(/\u2212/g, '-').trim();
  const parts = splitTop(text.replace(/\n+/g, ','), ',').map((x) => x.trim()).filter(Boolean);
  const named = parts.map((p) => /^([A-Za-z_]\w*)\s*=\s*([\s\S]*)$/.exec(p));
  let vals: { name: string; v: string }[];
  if (named.every(Boolean)) vals = named.map((m) => ({ name: m![1], v: m![2].trim() }));
  else vals = parts.map((v) => ({ name: '', v }));
  while (vals.length > count) {
    const i = vals.findIndex((x) => LENGTHY.test(x.name));
    if (i < 0) break;
    vals.splice(i, 1);
  }
  return vals.length === count ? vals.map((x) => x.v) : null;
}

/** a JSON-ish value written as a C++ initialiser of the given type */
export function literal(raw: string, type: string): string {
  const t = bare(type);
  let v: unknown;
  const src = raw.trim().replace(/'([^'\\]*)'/g, (_, s) => JSON.stringify(s));
  try { v = JSON.parse(src); } catch { if (t === 'string') v = raw.trim(); else throw new Error(`Couldn't read ${raw}`); }
  return emit(v, t);
}

function emit(v: unknown, t: string): string {
  const vec = /^vector<(.+)>$/.exec(t);
  if (vec) {
    if (!Array.isArray(v)) throw new Error('Expected a list');
    return `${t}{${v.map((x) => emit(x, vec[1])).join(',')}}`;
  }
  if (t === 'string') return `string(${JSON.stringify(String(v))})`;
  if (t === 'char') { const s = String(v); return `'${s === "'" ? "\\'" : s === '\\' ? '\\\\' : s[0] ?? ' '}'`; }
  if (t === 'bool') return v === true || v === 'true' || v === 1 ? 'true' : 'false';
  if (typeof v !== 'number') throw new Error('Expected a number');
  if (t === 'long long' || t === 'long' || t === 'int64_t') return `${v}LL`;
  return String(v);
}

const PRINTERS = `
namespace dsaio {
inline void pr(const string& s){cout<<'"'<<s<<'"';}
inline void pr(const char* s){pr(string(s));}
inline void pr(char c){cout<<'"'<<c<<'"';}
inline void pr(bool b){cout<<(b?"true":"false");}
inline void pr(double d){ostringstream o;o<<setprecision(10)<<d;cout<<o.str();}
inline void pr(float d){pr((double)d);}
template<class T> typename enable_if<is_integral<T>::value>::type pr(T x){cout<<(long long)x;}
template<class T> void pr(const vector<T>& v){cout<<'[';for(size_t i=0;i<v.size();i++){if(i)cout<<',';pr(v[i]);}cout<<']';}
inline void pr(const vector<bool>& v){cout<<'[';for(size_t i=0;i<v.size();i++){if(i)cout<<',';pr((bool)v[i]);}cout<<']';}
}
`;

export const MARK = '@@dsa-case';

/** the full program, or why this method can't be driven automatically */
export function build(code: string, cases: Case[]): Built {
  if (/\bint\s+main\s*\(/.test(code)) return { ok: false, reason: 'main' };
  const m = parseMethod(code);
  if (!m) return { ok: false, reason: 'Check needs a `class Solution` with one public method.' };
  const bad = [m.ret, ...m.params.map((p) => p.type)].find((t) => bare(t) !== 'void' && !supported(t));
  if (bad) return { ok: false, reason: `Check supports numbers, strings, bools, chars and vectors of them. \`${bare(bad)}\` (trees, lists, designs) isn't supported yet, so press Submit on the source to judge it.` };
  const blocks: string[] = []; const used: Case[] = [];
  for (const c of cases) {
    const vals = caseValues(c.input, m.params.length);
    if (!vals) continue;
    try {
      const decl = m.params.map((p, i) => `${bare(p.type)} a${i} = ${literal(vals[i], p.type)};`).join(' ');
      const call = `s.${m.name}(${m.params.map((_, i) => `a${i}`).join(',')})`;
      const show = bare(m.ret) === 'void' ? `${call}; dsaio::pr(a0);` : `auto r = ${call}; dsaio::pr(r);`;
      blocks.push(`cout<<"${MARK} ${used.length}"<<endl; { Solution s; ${decl} ${show} } cout<<endl;`);
      used.push(c);
    } catch { /* skip a case we can't type */ }
  }
  if (!used.length) return { ok: false, reason: `Couldn't turn the input into ${m.params.length} value${m.params.length === 1 ? '' : 's'} for ${m.name}(${m.params.map((p) => p.name).join(', ')}). Write one case per line, for example: ${m.params.map((p) => `${p.name} = …`).join(', ')}` };
  const source = `${PRELUDE}${code}\n${PRINTERS}\nint main(){ios::sync_with_stdio(false);\n${blocks.join('\n')}\nreturn 0;}\n`;
  return { ok: true, source, cases: used };
}

export const examplesToCases = (ex: Example[] | undefined): Case[] =>
  (ex || []).filter((e) => e?.input?.trim()).map((e, i) => ({ label: `Example ${i + 1}`, input: e.input, expected: e.output }));

export const inputToCases = (text: string): Case[] =>
  text.split(/\n\s*\n|\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('//') && !s.startsWith('→') && !s.startsWith('#')).map((s, i) => ({ label: `Case ${i + 1}`, input: s }));

/** split program output into what each case printed: debug lines, then the result line */
export function splitOutput(out: string, n: number): { debug: string; result: string }[] {
  const parts = out.split(new RegExp(`^${MARK} (\\d+)$`, 'm'));
  const res = Array.from({ length: n }, () => ({ debug: '', result: '' }));
  for (let i = 1; i < parts.length; i += 2) {
    const k = +parts[i]; const body = (parts[i + 1] || '').replace(/^\n/, '').replace(/\n$/, '');
    const lines = body.split('\n');
    const last = lines.pop() ?? '';
    if (res[k]) res[k] = { debug: lines.join('\n'), result: last };
  }
  return res;
}

const tokens = (s: string) => (s.replace(/\u2212/g, '-').match(/"(?:[^"\\]|\\.)*"|'[^']*'|-?\d+(?:\.\d+)?(?:e-?\d+)?|true|false|null|[A-Za-z_]\w*/gi) || [])
  .map((t) => t.replace(/^'(.*)'$/, '"$1"').toLowerCase());

/** loose comparison: same values in the same order, brackets, commas and spaces ignored */
export function same(got: string, want: string): boolean {
  const a = tokens(got); const b = tokens(want);
  if (a.length !== b.length || !a.length) return false;
  return a.every((x, i) => {
    const y = b[i];
    if (x === y) return true;
    const p = Number(x); const q = Number(y);
    if (!Number.isNaN(p) && !Number.isNaN(q)) return Math.abs(p - q) <= 1e-5 * Math.max(1, Math.abs(q));
    return x.replace(/"/g, '') === y.replace(/"/g, '');
  });
}

/** compiler messages point at the user's own line numbers */
export const fixLines = (s: string) => s.replace(/<source>:(\d+)/g, (_, n) => `line ${Math.max(1, +n - PRELUDE_LINES)}`).replace(/prog\.cc:(\d+)/g, (_, n) => `line ${Math.max(1, +n - PRELUDE_LINES)}`);

/** strip terminal colour codes and the compiler's file prefixes */
export const cleanErr = (s: string) => fixLines(s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '')).replace(/<source>:\s?/g, '').replace(/prog\.cc:\s?/g, '');
