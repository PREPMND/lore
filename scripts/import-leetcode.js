import { db } from '../server/db.js';
import { lcGraphql } from '../server/providers.js';

const LIST={
  'arrays-hashing': [
    'contains-duplicate',
    'valid-anagram',
    'group-anagrams',
    'top-k-frequent-elements',
    'product-of-array-except-self',
    'valid-sudoku',
    'longest-consecutive-sequence',
    'majority-element',
    'subarray-sum-equals-k',
  ],
  'two-pointers': [
    'valid-palindrome',
    'two-sum-ii-input-array-is-sorted',
    '3sum',
    'container-with-most-water',
    'trapping-rain-water',
    'move-zeroes',
  ],
  'sliding-window': [
    'best-time-to-buy-and-sell-stock',
    'longest-substring-without-repeating-characters',
    'longest-repeating-character-replacement',
    'permutation-in-string',
    'minimum-window-substring',
    'sliding-window-maximum',
  ],
  'stacks-queues': [
    'min-stack',
    'evaluate-reverse-polish-notation',
    'daily-temperatures',
    'car-fleet',
    'largest-rectangle-in-histogram',
    'implement-queue-using-stacks',
  ],
  'binary-search': [
    'search-a-2d-matrix',
    'koko-eating-bananas',
    'find-minimum-in-rotated-sorted-array',
    'search-in-rotated-sorted-array',
    'time-based-key-value-store',
    'median-of-two-sorted-arrays',
  ],
  'linked-lists': [
    'reverse-linked-list',
    'merge-two-sorted-lists',
    'linked-list-cycle',
    'reorder-list',
    'remove-nth-node-from-end-of-list',
    'copy-list-with-random-pointer',
    'add-two-numbers',
    'lru-cache',
    'merge-k-sorted-lists',
    'find-the-duplicate-number',
  ],
  trees: [
    'invert-binary-tree',
    'diameter-of-binary-tree',
    'balanced-binary-tree',
    'same-tree',
    'subtree-of-another-tree',
    'binary-tree-level-order-traversal',
    'binary-tree-right-side-view',
    'count-good-nodes-in-binary-tree',
    'construct-binary-tree-from-preorder-and-inorder-traversal',
    'binary-tree-maximum-path-sum',
    'serialize-and-deserialize-binary-tree',
  ],
  bst: [
    'lowest-common-ancestor-of-a-binary-search-tree',
    'validate-binary-search-tree',
    'kth-smallest-element-in-a-bst',
  ],
  tries: [
    'implement-trie-prefix-tree',
    'design-add-and-search-words-data-structure',
    'word-search-ii',
  ],
  heaps: [
    'kth-largest-element-in-a-stream',
    'last-stone-weight',
    'k-closest-points-to-origin',
    'kth-largest-element-in-an-array',
    'task-scheduler',
    'find-median-from-data-stream',
  ],
  backtracking: [
    'subsets',
    'combination-sum',
    'permutations',
    'subsets-ii',
    'word-search',
    'palindrome-partitioning',
    'letter-combinations-of-a-phone-number',
    'n-queens',
    'generate-parentheses',
  ],
  graphs: [
    'max-area-of-island',
    'clone-graph',
    'rotting-oranges',
    'pacific-atlantic-water-flow',
    'surrounded-regions',
    'course-schedule',
    'course-schedule-ii',
    'redundant-connection',
    'word-ladder',
    'network-delay-time',
    'cheapest-flights-within-k-stops',
  ],
  'dynamic-programming': [
    'min-cost-climbing-stairs',
    'house-robber',
    'house-robber-ii',
    'longest-palindromic-substring',
    'decode-ways',
    'coin-change',
    'maximum-product-subarray',
    'word-break',
    'longest-increasing-subsequence',
    'unique-paths',
    'longest-common-subsequence',
    'edit-distance',
  ],
  greedy: ['maximum-subarray', 'jump-game', 'jump-game-ii', 'gas-station', 'hand-of-straights'],
  intervals: [
    'insert-interval',
    'merge-intervals',
    'non-overlapping-intervals',
    'minimum-interval-to-include-each-query',
  ],
  'bit-manipulation': [
    'single-number',
    'number-of-1-bits',
    'counting-bits',
    'reverse-bits',
    'missing-number',
    'sum-of-two-integers',
  ],
};

const ENT={
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
  '&le;': '≤',
  '&ge;': '≥',
  '&times;': '×',
  '&minus;': '−',
};

function toText(html='') {
  return html
    .replace(/<sup>(.*?)<\/sup>/g, '^$1')
    .replace(/<code>(.*?)<\/code>/gs, '`$1`')
    .replace(/<pre>([\s\S]*?)<\/pre>/g, (_, s) => '\n'+s.replace(/<[^>]+>/g, '').trim()+'\n')
    .replace(/<li>/g, '• ')
    .replace(/<\/(p|li|div|ul|ol)>|<br\s*\/?>/g, '\n')
    .replace(/<img[^>]*>/g, '[figure on LeetCode]')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/g, (e) => ENT[e]??e)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const status=process.argv.includes('--draft') ? 'draft' : 'published';
const topicId=(slug) => db.prepare('SELECT id FROM topics WHERE slug=?').get(slug)?.id??null;
const exists=db.prepare("SELECT 1 FROM questions WHERE source='leetcode' AND source_id=?");
const ins=
  db.prepare(`INSERT INTO questions (title,source,source_id,source_url,difficulty,topic_id,tags,statement,constraints,hints,status,templates,origin)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'imported')`);
const LC_LANG={
  python3: 'Python',
  java: 'Java',
  cpp: 'C++',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  golang: 'Go',
  csharp: 'C#',
};
const sleep=(ms) => new Promise((r) => setTimeout(r, ms));

let added=0,
  skipped=0,
  failed=[];
for (const [topic, slugs] of Object.entries(LIST)) {
  for (const slug of slugs) {
    if (exists.get(slug)) {
      skipped++;
      continue;
    }
    try {
      const { question: q }=await lcGraphql(
        'query($s:String!){ question(titleSlug:$s){ title titleSlug difficulty isPaidOnly content hints topicTags{ slug } codeSnippets{ langSlug code } } }',
        { s: slug },
      );
      if (!q||q.isPaidOnly||!q.content) {
        failed.push(`${slug} (premium or missing)`);
        continue;
      }
      const text=toText(q.content);
      const [statement, constraints='']=text.split(/\n\s*Constraints:\s*\n/);
      ins.run(
        q.title,
        'leetcode',
        q.titleSlug,
        `https://leetcode.com/problems/${q.titleSlug}/`,
        q.difficulty,
        topicId(topic),
        JSON.stringify(q.topicTags.map((t) => t.slug.replace(/-/g, ' '))),
        statement.trim(),
        constraints.trim(),
        JSON.stringify((q.hints||[]).map(toText)),
        status,
        JSON.stringify(
          Object.fromEntries(
            (q.codeSnippets||[])
              .filter((s) => LC_LANG[s.langSlug])
              .map((s) => [LC_LANG[s.langSlug], s.code]),
          ),
        ),
      );
      added++;
      process.stdout.write(`\r${added} added · ${slug.padEnd(60)}`);
      await sleep(350);
    } catch (e) {
      failed.push(`${slug}: ${e.message}`);
      await sleep(1500);
    }
  }
}
console.log(`\nDone. ${added} added, ${skipped} already present, ${failed.length} failed.`);
if (failed.length) console.log(failed.map((f) => '  - '+f).join('\n'));
