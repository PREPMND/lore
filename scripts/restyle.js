import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const root=process.cwd()+'/';
const req=createRequire(root+'package.json');
const acorn=req('acorn');
const prettier=req('prettier');

const OPS=new Set([
  '=',
  '_=',
  '+/-',
  '%',
  '*',
  '/',
  '**',
  '==/!=/===/!==',
  '</>/<=/>=',
  '<</>>/>>>',
  '||',
  '&&',
  '|',
  '^',
  '&',
  '??',
]);

const KEEP=new Set([
  'return',
  'case',
  'throw',
  'in',
  'of',
  'instanceof',
  'else',
  'export',
  'default',
  'extends',
]);
const parse=(src, extra={}) =>
  acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, ...extra });

function stripComments(src) {
  const cs=[];
  parse(src, { onComment: (block, text, start, end) => cs.push([start, end, block]) });
  let out='',
    at=0;
  for (const [s, e, block] of cs) {
    out+=src.slice(at, s);

    if (
      block&&
      !/\n/.test(src.slice(s, e))&&
      /\S/.test(src[s-1]||'')&&
      /\S/.test(src[e]||'')
    )
      out+=' ';
    at=e;
  }
  return out+src.slice(at);
}

function tightenOperators(src) {
  const toks=[];
  parse(src, { onToken: (t) => toks.push(t) });
  let out=src.slice(0, toks[0]?.start??0);
  for (let i=0; i<toks.length; i++) {
    const a=toks[i],
      b=toks[i+1];
    out+=src.slice(a.start, a.end);
    if (!b) {
      out+=src.slice(a.end);
      break;
    }
    let gap=src.slice(a.end, b.start);
    const aOp=OPS.has(a.type.label),
      bOp=OPS.has(b.type.label);
    const word=(t) => t.type.keyword&&KEEP.has(t.type.keyword);
    if ((aOp||bOp)&&/^[ \t]+$/.test(gap)&&!word(a)&&!word(b)) {
      const l=src.slice(a.start, a.end),
        r=src.slice(b.start, b.end);
      const merge=
        (l.at(-1)==='+'&&r[0]==='+')||
        (l.at(-1)==='-'&&r[0]==='-')||
        (l.at(-1)==='/'&&(r[0]==='/'||r[0]==='*'))||
        (l.at(-1)==='<'&&r[0]==='!');
      if (!merge) gap='';
    }
    out+=gap;
  }
  return out;
}

const files=[
  ...readdirSync(root+'server').map((f) => 'server/'+f),
  ...readdirSync(root+'scripts').map((f) => 'scripts/'+f),
].filter((f) => f.endsWith('.js'));
for (const f of files) {
  const src=readFileSync(root+f, 'utf8');
  const noComments=stripComments(src);
  const wrapped=await prettier.format(noComments, {
    parser: 'babel',
    printWidth: 100,
    singleQuote: true,
    trailingComma: 'all',
    arrowParens: 'always',
    semi: true,
  });
  const tight=tightenOperators(wrapped);
  parse(tight);
  writeFileSync(root+f, tight);
  console.log(f.padEnd(32), src.split('\n').length, '→', tight.split('\n').length, 'lines');
}
