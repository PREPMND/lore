import { Router } from 'express';
import { requireUser } from './auth.js';

const router=Router();
const MAX_CODE=64*1024;
const MAX_STDIN=16*1024;
const MAX_OUT=16*1024;
const DAILY=+(process.env.RUN_DAILY_PER_USER||300);
const GODBOLT=process.env.RUN_GODBOLT_COMPILER||'g132';
const WANDBOX=process.env.RUN_WANDBOX_COMPILER||'gcc-13.2.0';
const FLAGS='-O2 -std=c++17 -fdiagnostics-color=never';
const UA='dsa-expedition-runner';
const used=new Map();

const today=() => new Date().toISOString().slice(0, 10);

const spend=(id) => {
  const d=today();
  const u=used.get(id);
  if (!u||u.d!==d) {
    used.set(id, {
      d,
      n: 1,
    });
    return true;
  }
  if (u.n>=DAILY) return false;
  u.n++;
  return true;
};

const cut=(s) => {
  const t=String(s||'').replace(
    new RegExp(String.fromCharCode(27)+'\\[[0-9;]*[A-Za-z]', 'g'),
    '',
  );
  return t.length>MAX_OUT ? t.slice(0, MAX_OUT)+'\n… output cut at 16 KB' : t;
};

const timed=async (url, body, ms) => {
  const ac=new AbortController();
  const t=setTimeout(() => ac.abort(), ms);
  try {
    const r=await fetch(url, {
      method: 'POST',
      signal: ac.signal,
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'user-agent': UA,
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error('runner '+r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
};

const godbolt=async (code, stdin) => {
  const j=await timed(
    'https://godbolt.org/api/compiler/'+GODBOLT+'/compile',
    {
      source: code,
      options: {
        userArguments: FLAGS,
        executeParameters: {
          stdin,
          args: [],
        },
        compilerOptions: {
          executorRequest: true,
        },
        filters: {
          execute: true,
        },
      },
    },
    25000,
  );
  const lines=(a) => (a||[]).map((x) => x.text).join('\n');
  const b=j.buildResult||{};
  if (b.code&&b.code!==0) {
    return {
      ok: false,
      phase: 'compile',
      out: '',
      err: cut(lines(b.stderr)||lines(b.stdout)),
      ms: 0,
    };
  }
  return {
    ok: j.code===0&&!j.timedOut,
    phase: j.timedOut ? 'timeout' : j.code===0 ? 'done' : 'runtime',
    out: cut(lines(j.stdout)),
    err: cut(lines(j.stderr)),
    ms: j.execTime||0,
  };
};

const wandbox=async (code, stdin) => {
  const j=await timed(
    'https://wandbox.org/api/compile.json',
    {
      compiler: WANDBOX,
      code,
      stdin,
      'compiler-option-raw': FLAGS.split(' ').join('\n'),
    },
    60000,
  );
  if (j.compiler_error&&j.status!=='0'&&!j.program_output) {
    return {
      ok: false,
      phase: 'compile',
      out: '',
      err: cut(j.compiler_error),
      ms: 0,
    };
  }
  return {
    ok: j.status==='0',
    phase: j.status==='0' ? 'done' : j.signal ? 'runtime' : 'runtime',
    out: cut(j.program_output),
    err: cut(j.program_error||j.signal),
    ms: 0,
  };
};

router.post('/', requireUser, async (req, res) => {
  const code=String(req.body?.code||'');
  const stdin=String(req.body?.stdin||'');
  if (!code.trim()) return res.status(400).json({ error: 'Write some code first.' });
  if (code.length>MAX_CODE) return res.status(413).json({ error: 'Code is over 64 KB.' });
  if (stdin.length>MAX_STDIN) return res.status(413).json({ error: 'Input is over 16 KB.' });
  if (!spend(req.user.id))
    return res
      .status(429)
      .json({ error: "You reached today's run limit. It resets at midnight UTC." });
  try {
    return res.json(await godbolt(code, stdin));
  } catch {
    try {
      return res.json(await wandbox(code, stdin));
    } catch {
      return res
        .status(503)
        .json({ error: 'The compiler is busy right now. Try again in a minute.' });
    }
  }
});

export default router;
