const fail=(status, message) => Object.assign(new Error(message), { status });

export const LC_TOPIC_TAGS={
  'arrays-hashing': ['array', 'hash-table', 'prefix-sum', 'counting'],
  'two-pointers': ['two-pointers'],
  'sliding-window': ['sliding-window'],
  'stacks-queues': ['stack', 'queue', 'monotonic-stack'],
  'binary-search': ['binary-search'],
  'linked-lists': ['linked-list'],
  trees: ['tree', 'binary-tree'],
  tries: ['trie'],
  bst: ['binary-search-tree'],
  heaps: ['heap-priority-queue'],
  backtracking: ['backtracking'],
  intervals: ['line-sweep'],
  greedy: ['greedy'],
  graphs: ['graph', 'breadth-first-search', 'union-find', 'topological-sort'],
  'dynamic-programming': ['dynamic-programming', 'memoization'],
  'bit-manipulation': ['bit-manipulation'],
};

export async function lcGraphql(query, variables) {
  let r;
  try {
    r=await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      headers: {
        'content-type': 'application/json',
        referer: 'https://leetcode.com/',
        'user-agent': 'Mozilla/5.0 DSA-Expedition',
      },
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    throw fail(502, 'Could not reach LeetCode.');
  }
  if (r.status===429) throw fail(429, 'LeetCode is rate-limiting requests. Try again shortly.');
  const j=await r.json().catch(() => null);
  if (!j||j.errors) throw fail(502, j?.errors?.[0]?.message||`LeetCode returned ${r.status}.`);
  return j.data;
}

export async function leetcodeProfile(username) {
  if (!/^[A-Za-z0-9_.-]{1,40}$/.test(username||''))
    throw fail(400, 'Enter a valid LeetCode username.');
  const d=await lcGraphql(
    `query($u: String!) {
    matchedUser(username: $u) { username
      submitStatsGlobal { acSubmissionNum { difficulty count } }
      tagProblemCounts { advanced { tagSlug problemsSolved } intermediate { tagSlug problemsSolved } fundamental { tagSlug problemsSolved } } }
    recentAcSubmissionList(username: $u, limit: 50) { titleSlug title timestamp }
    userContestRanking(username: $u) { rating globalRanking attendedContestsCount topPercentage } }`,
    { u: username },
  );
  if (!d.matchedUser) throw fail(404, `No LeetCode user named “${username}”.`);
  const solved=Object.fromEntries(
    d.matchedUser.submitStatsGlobal.acSubmissionNum.map((x) => [
      x.difficulty.toLowerCase(),
      x.count,
    ]),
  );
  const tags={};
  for (const g of Object.values(d.matchedUser.tagProblemCounts||{}))
    for (const t of g||[]) tags[t.tagSlug]=t.problemsSolved;
  const recent=new Map();
  for (const s of d.recentAcSubmissionList||[])
    if (!recent.has(s.titleSlug))
      recent.set(s.titleSlug, { slug: s.titleSlug, title: s.title, at:+s.timestamp });
  const c=d.userContestRanking;
  const contest=c
    ? {
        rating: Math.round(c.rating),
        rank: c.globalRanking,
        contests: c.attendedContestsCount,
        top: c.topPercentage,
      }
    : null;
  return { username: d.matchedUser.username, solved, tags, recent: [...recent.values()], contest };
}

export async function codeforcesProfile(handle) {
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(handle||''))
    throw fail(400, 'Enter a valid Codeforces handle.');
  const call=async (path) => {
    let r;
    try {
      r=await fetch(`https://codeforces.com/api/${path}`, { signal: AbortSignal.timeout(15000) });
    } catch {
      throw fail(502, 'Could not reach Codeforces.');
    }
    if (r.status===429||r.status===503)
      throw fail(429, 'Codeforces is rate-limiting requests. Try again shortly.');
    const b=await r.json().catch(() => null);
    if (!b||b.status!=='OK') throw fail(400, b?.comment||'Codeforces returned an error.');
    return b.result;
  };
  const [info]=await call(`user.info?handles=${encodeURIComponent(handle)}`);
  const subs=await call(`user.status?handle=${encodeURIComponent(handle)}&from=1&count=10000`);
  const acc=new Map();
  for (const s of subs)
    if (s.verdict==='OK'&&s.problem?.contestId) {
      const id=`${s.problem.contestId}${s.problem.index}`;
      const prev=acc.get(id);
      if (!prev||s.creationTimeSeconds<prev.at)
        acc.set(id, { slug: id, title: s.problem.name, at: s.creationTimeSeconds });
    }
  const accepted=[...acc.values()];
  return { handle: info.handle, rating: info.rating??null, rank: info.rank??null, accepted };
}

const LC_LANG={
  python3: 'Python',
  java: 'Java',
  cpp: 'C++',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  golang: 'Go',
  csharp: 'C#',
};
export async function leetcodeSnippets(slug) {
  const d=await lcGraphql(
    'query($s:String!){ question(titleSlug:$s){ codeSnippets { langSlug code } } }',
    { s: slug },
  );
  const out={};
  for (const s of d.question?.codeSnippets||[])
    if (LC_LANG[s.langSlug]) out[LC_LANG[s.langSlug]]=s.code;
  return out;
}
