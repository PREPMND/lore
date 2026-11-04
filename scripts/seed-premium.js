import { db } from '../server/db.js';
import '../server/premium.js';

const J=JSON.stringify;
const PACK={
  'lru-cache': [
    [
      'Edge Cache for a Media CDN',
      'A video platform keeps a small cache of encoded segments on each edge server. Memory is tight, so when a new segment arrives and the cache is full, the segment that has gone longest without being requested is evicted. Monitoring also records request latency and region codes, which are not part of this task.',
      'Implement the class `SegmentCache(capacity)` with two operations, each running in O(1) average time:\n\n• `fetch(segmentId)`: return the stored size in bytes of the segment, or -1 if it is not cached. A successful fetch counts as a use.\n• `store(segmentId, bytes)`: insert or update the segment. Storing counts as a use. If inserting a new segment would exceed `capacity` entries, first evict the least recently used one.\n\nCapacity counts segments, not bytes.',
      'Class: `SegmentCache(int capacity)`; methods `int fetch(int segmentId)`, `void store(int segmentId, int bytes)`\nInput format: first line `capacity q`; next `q` lines are `F id` or `S id bytes`. Print the result of every `F` on its own line.',
      [
        {
          input: 'capacity=2: S 7 900, S 3 400, F 7, S 9 100, F 3, F 7',
          output: '900, -1, 900',
          explain: 'F 7 makes segment 7 recent, so storing 9 evicts 3.',
        },
        {
          input: 'capacity=1: S 1 10, S 1 20, F 1',
          output: '20',
          explain: 'Updating an existing segment does not evict anything.',
        },
      ],
      '1 ≤ capacity ≤ 3·10⁴\n1 ≤ q ≤ 2·10⁵ operations; each must be O(1) average\n0 ≤ segmentId, bytes ≤ 10⁹',
      [
        'A hash map finds a segment fast, but what remembers the order of use?',
        'Moving an entry to the "most recent" end must not require a scan.',
      ],
    ],
    [
      'Recently Opened Files Panel',
      'An IDE shows a "recent files" panel that holds at most k files. Opening a file moves it to the top; when a new file is opened and the panel is full, the bottom (least recently opened) file drops off. The IDE also tracks which project each file belongs to; ignore that.',
      'Design `RecentFiles(k)` supporting `open(path, cursorLine)` (record the file and its last cursor line, marking it most recent) and `cursor(path)` (return the remembered cursor line and mark the file most recent, or -1 if the file is not in the panel). Both must run in O(1) average time; a linear scan of the panel per operation will time out.',
      'Class: `RecentFiles(int k)`; methods `void open(String path, int cursorLine)`, `int cursor(String path)`',
      [
        {
          input: 'k=2: open(a,5), open(b,1), cursor(a), open(c,9), cursor(b)',
          output: '5, -1',
          explain: 'Reading a keeps it, so opening c evicts b.',
        },
      ],
      '1 ≤ k ≤ 10⁴; up to 2·10⁵ calls; paths ≤ 100 characters',
      ['Pair a hash map with a structure where you can unlink a node in O(1).'],
    ],
  ],
  'merge-intervals': [
    [
      'Consolidating Maintenance Windows',
      'Several teams file maintenance windows for a shared database cluster. Each window has a start and end minute (inclusive) within a planning horizon, plus the team name and a ticket number, which you can ignore. Operations wants the actual blocked periods: overlapping or touching windows should be reported as one.',
      'Implement `blockedPeriods(windows)` that returns the minimal list of non-overlapping periods covering exactly the minutes covered by at least one window, sorted by start. Two windows that touch (one ends at minute 40, the next starts at 40) merge; windows separated by a gap (ends at 40, next starts at 41) do not.',
      'Function: `int[][] blockedPeriods(int[][] windows)`, where `windows[i] = [start, end]`\nInput format: first line `n`, then `n` lines `start end`. Output the periods one per line.',
      [
        {
          input: '[[30,40],[5,10],[40,55],[8,12]]',
          output: '[[5,12],[30,55]]',
          explain: '[5,10] and [8,12] overlap; [30,40] touches [40,55].',
        },
        {
          input: '[[1,2],[3,4]]',
          output: '[[1,2],[3,4]]',
          explain: 'A gap of one minute keeps them apart.',
        },
      ],
      '1 ≤ n ≤ 2·10⁵\n0 ≤ start ≤ end ≤ 10⁹\nWindows are not sorted. An O(n²) pairwise merge is too slow.',
      ['What becomes easy if windows are processed in order of start time?'],
    ],
    [
      'Highlighted Ranges in a Code Review',
      "A code-review tool lets several reviewers highlight character ranges in the same file. To render the file once, the tool needs the union of all highlighted ranges. Each highlight is a half-open range [from, to) of character offsets; reviewer ids and comment text are attached but don't affect rendering.",
      'Implement `mergeHighlights(ranges)` returning the union as sorted, disjoint half-open ranges. Because ranges are half-open, [0,5) and [5,9) are adjacent and should merge into [0,9). Empty ranges (from == to) cover nothing and must not appear in the output.',
      'Function: `int[][] mergeHighlights(int[][] ranges)`',
      [
        {
          input: '[[10,20],[0,5],[5,9],[15,30],[40,40]]',
          output: '[[0,9],[10,30]]',
          explain: '[40,40) is empty and is dropped.',
        },
      ],
      '0 ≤ ranges.length ≤ 10⁵; 0 ≤ from ≤ to ≤ 10⁹',
      [
        'Sort first. Then decide, for each range, whether it extends the last merged one.',
        'Watch the empty-range and half-open edge cases.',
      ],
    ],
  ],
  'top-k-frequent-elements': [
    [
      'Trending Search Terms',
      'A search service logs every query term typed in the last hour. The product team wants the k terms searched most often to show as "trending". Terms have already been normalised to integer ids; timestamps and user ids in the log are irrelevant here.',
      'Implement `trending(termIds, k)` returning the k most frequent term ids in any order. It is guaranteed that the answer is unique (no tie at the k-th place). Aim for better than O(n log n): logs can be very long.',
      'Function: `int[] trending(int[] termIds, int k)`\nInput format: `n k` on the first line, then `n` term ids.',
      [
        {
          input: 'termIds=[4,4,7,1,7,4,9,7,4], k=2',
          output: '[4,7]',
          explain: '4 appears 4 times, 7 three times.',
        },
        { input: 'termIds=[5], k=1', output: '[5]' },
      ],
      '1 ≤ n ≤ 10⁶\n1 ≤ k ≤ number of distinct ids\n−10⁹ ≤ termIds[i] ≤ 10⁹',
      [
        'First count. Then, do you really need to fully sort the counts?',
        'Frequencies are bounded by n, so they can index buckets.',
      ],
    ],
    [
      'Most Common Error Codes',
      'After an incident, an on-call engineer exports the error codes raised by a fleet of services. The postmortem template asks for the k error codes that occurred most often, to decide what to fix first.',
      'Given the list of error codes and k, return the k most frequent codes ordered from most to least frequent; break ties by the smaller code first. Unlike a simple top-k, the order of the output matters here.',
      'Function: `int[] topErrors(int[] codes, int k)`',
      [
        { input: 'codes=[500,404,500,503,404,500,429], k=2', output: '[500,404]' },
        {
          input: 'codes=[2,1,2,1,3], k=2',
          output: '[1,2]',
          explain: 'Both appear twice; the smaller code comes first.',
        },
      ],
      '1 ≤ codes.length ≤ 2·10⁵; 1 ≤ k ≤ distinct codes',
      [
        'A heap of size k keeps the best k seen so far. What should its ordering be with the tie-break?',
      ],
    ],
  ],
  'course-schedule': [
    [
      'Build Order for a Monorepo',
      'A monorepo contains numbered packages, and some packages must be built before others because they import them. The CI system receives the dependency list from a manifest that also contains version strings and owners, which do not matter here. If the dependencies form a cycle, no build order exists and CI must fail fast.',
      'Given `n` packages labelled 0..n−1 and pairs `[a, b]` meaning package a depends on package b (so b must build first), return `true` if every package can be built, or `false` if there is a dependency cycle.',
      'Function: `boolean canBuildAll(int n, int[][] deps)`\nInput format: `n m` on the first line, then `m` lines `a b`.',
      [
        { input: 'n=3, deps=[[1,0],[2,1]]', output: 'true', explain: 'Build 0, then 1, then 2.' },
        {
          input: 'n=3, deps=[[0,1],[1,2],[2,0]]',
          output: 'false',
          explain: '0 → 1 → 2 → 0 is a cycle.',
        },
      ],
      '1 ≤ n ≤ 10⁵\n0 ≤ m ≤ 2·10⁵\nA package can appear in many pairs; there are no self-dependencies.',
      [
        'Which packages can be built right away?',
        'Count how many packages you manage to build. What does it mean if that count is less than n?',
      ],
    ],
    [
      'Unlocking Levels in a Learning Path',
      'An online course has n modules. Some modules list prerequisites that must be completed first. Course designers sometimes make mistakes and create circular prerequisites that make modules impossible to unlock. Module titles and durations are in the data feed but are irrelevant.',
      'Given the prerequisite pairs `[module, required]`, return the number of modules a learner can eventually unlock, starting with nothing completed. A module unlocks when all its prerequisites are complete. Modules caught in or behind a cycle never unlock.',
      'Function: `int unlockable(int n, int[][] prereqs)`',
      [
        {
          input: 'n=4, prereqs=[[1,0],[2,1],[3,2],[2,3]]',
          output: '2',
          explain: 'Modules 0 and 1 unlock; 2 and 3 wait on each other forever.',
        },
      ],
      '1 ≤ n ≤ 10⁵; 0 ≤ prereqs.length ≤ 2·10⁵',
      ['This is the same process as checking for a cycle, but you report how far it got.'],
    ],
  ],
};

const markPremium=db.prepare('UPDATE questions SET premium=1 WHERE id=?');
const has=db.prepare('SELECT 1 FROM variants WHERE question_id=? AND title=?');
const add=db.prepare(
  `INSERT INTO variants (question_id, title, scenario, statement, io_desc, examples, constraints, hints, status) VALUES (?,?,?,?,?,?,?,?,'published')`,
);
let added=0,
  marked=0;
for (const [slug, scenarios] of Object.entries(PACK)) {
  const q=db
    .prepare("SELECT id FROM questions WHERE source='leetcode' AND source_id=?")
    .get(slug);
  if (!q) {
    console.log(`skip ${slug}: not in the bank (run npm run import:leetcode first)`);
    continue;
  }
  markPremium.run(q.id);
  marked++;
  for (const [title, scenario, statement, io, examples, constraints, hints] of scenarios) {
    if (has.get(q.id, title)) continue;
    add.run(q.id, title, scenario, statement, io, J(examples), constraints, J(hints));
    added++;
  }
}
console.log(`Exclusive OA pack: ${marked} questions marked Premium, ${added} scenarios added.`);
