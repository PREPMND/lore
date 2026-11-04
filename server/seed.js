export function seedQuestions(db, topicId) {
  const J=JSON.stringify;
  const q=
    db.prepare(`INSERT INTO questions (title,source,source_id,source_url,difficulty,topic_id,tags,statement,examples,constraints,io_desc,hints,approach,time_c,space_c,status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'published')`);
  const v=db.prepare(
    `INSERT INTO variants (question_id,title,scenario,statement,io_desc,examples,constraints,hints,status) VALUES (?,?,?,?,?,?,?,?,'published')`,
  );
  const add=(qq, ...vs) => {
    const r=q.run(...qq);
    for (const x of vs) v.run(r.lastInsertRowid, ...x);
  };

  add(
    [
      'Two Sum',
      'leetcode',
      'two-sum',
      'https://leetcode.com/problems/two-sum/',
      'Easy',
      topicId('arrays-hashing'),
      J(['hash map']),
      'Given a list of integers and a target value, return the positions of two distinct entries whose values add up to the target. Exactly one valid pair exists.',
      J([{ input: 'values = [4, 9, 1, 6], target = 10', output: '[0, 3]', explain: '4 + 6 = 10' }]),
      '2 ≤ n ≤ 10⁴; exactly one answer exists.',
      'Input: integer array and target. Output: two indices in any order.',
      J([
        'For each value, what partner would complete the target?',
        'Remember what you have already seen.',
      ]),
      'Scan once, storing value → index in a hash map. For each element, check whether target − value is already stored.',
      'O(n)',
      'O(n)',
    ],
    [
      'Reconciling Settlement Batches',
      'A payments team receives a nightly feed of ledger adjustments. Each adjustment has an ID, a merchant code, a timestamp, and a signed amount in cents. Finance has flagged one discrepancy that is exactly balanced by two adjustments in the same feed, and wants them found before the morning close. Merchant codes and timestamps are kept for audit but have no bearing on the match.',
      'Implement `findOffsettingPair(amounts, discrepancy)`. `amounts[i]` is the signed amount of the i-th adjustment in feed order. Return the 0-based indices `[i, j]` with `i < j` such that `amounts[i] + amounts[j] == discrepancy`. Exactly one such pair exists. An adjustment cannot be paired with itself.\n\nThe feed is not sorted, and its order must be preserved because indices are used to look up audit records.',
      'Function: `int[] findOffsettingPair(int[] amounts, long discrepancy)`\n\nInput format: first line `n`; next `n` lines one integer `amounts[i]`; last line `discrepancy`.\nOutput: two space-separated indices `i j` with `i < j`.',
      J([
        {
          input: 'n = 5, amounts = [-250, 1200, 75, -900, 300], discrepancy = 300',
          output: '1 3',
          explain:
            '1200 + (−900) = 300. Index 4 alone equals 300, but a single adjustment is not a pair.',
        },
        { input: 'n = 2, amounts = [0, 0], discrepancy = 0', output: '0 1' },
      ]),
      '2 ≤ n ≤ 2·10⁵\n−10⁹ ≤ amounts[i] ≤ 10⁹\nA quadratic scan exceeds the 1 s time limit at the upper bound.',
      J([
        'Sorting would lose the original indices unless you carry them along.',
        'Can a single pass decide each element using only what came before it?',
      ]),
    ],
    [
      'Calibrating Paired Sensors',
      'A greenhouse controller logs temperature offsets from a row of probes. Two probes were installed as a calibration pair whose offsets sum to a known reference value, but the installation sheet was lost.',
      'Write `calibrationPair(offsets, reference)` that returns the 1-based probe numbers of the calibration pair, smaller number first. It is guaranteed that exactly one pair of distinct probes has offsets summing to `reference`.',
      'Function: `int[] calibrationPair(int[] offsets, int reference)`\nOutput: two 1-based positions, ascending.',
      J([
        { input: 'offsets = [3, -1, 8, 4], reference = 7', output: '[1, 4]', explain: '3 + 4 = 7' },
      ]),
      '2 ≤ offsets.length ≤ 10⁵; |offsets[i]| ≤ 10⁶',
      J(['Note the output is 1-based.']),
    ],
  );

  add(
    [
      'Valid Parentheses',
      'leetcode',
      'valid-parentheses',
      'https://leetcode.com/problems/valid-parentheses/',
      'Easy',
      topicId('stacks-queues'),
      J(['stack', 'string']),
      'A string contains only the bracket characters ()[]{}. Decide whether every opening bracket is closed by the same type in the correct order.',
      J([
        { input: '"([]{})"', output: 'true' },
        { input: '"(]"', output: 'false' },
      ]),
      '1 ≤ length ≤ 10⁴',
      'Input: bracket string. Output: boolean.',
      J(['Which opening bracket must be closed next?']),
      'Push openers on a stack; on a closer, the top must be its matching opener.',
      'O(n)',
      'O(n)',
    ],
    [
      'Auditing a Deployment Log',
      'An orchestration service writes a compact log while it rolls out a release. It opens and closes three kinds of scopes: a cluster scope, a service scope, and a transaction scope. Scopes can nest to any depth and in any combination. Operators also add timestamps and comments, which a preprocessing step has already stripped.',
      'Given the stripped log as a string of scope markers, implement `isWellFormed(log)`. Return `true` only if every opened scope is closed by a marker of the same kind, no scope is closed before every scope opened inside it has closed, and no scope is left open at the end.',
      'Function: `boolean isWellFormed(String log)`\nMarkers: `{` `}` cluster, `[` `]` service, `(` `)` transaction.',
      J([
        { input: 'log = "{[()()]}[]"', output: 'true' },
        {
          input: 'log = "{[(])}"',
          output: 'false',
          explain: 'The service scope closes while a transaction scope inside it is still open.',
        },
        {
          input: 'log = "(("',
          output: 'false',
          explain: 'Scopes left open at the end of the log.',
        },
      ]),
      '1 ≤ log.length ≤ 10⁶\nThe log contains only the six marker characters.',
      J(['At any moment, exactly one scope is allowed to close next. Which one?']),
    ],
  );

  add(
    [
      'Binary Search',
      'leetcode',
      'binary-search',
      'https://leetcode.com/problems/binary-search/',
      'Easy',
      topicId('binary-search'),
      J(['array']),
      'Given a sorted list of distinct integers and a target, return the index of the target or -1 if it is absent, in logarithmic time.',
      J([{ input: 'nums = [-3, 0, 4, 8, 15], target = 8', output: '3' }]),
      '1 ≤ n ≤ 10⁴; values distinct and sorted ascending.',
      'Input: sorted array and target. Output: index or -1.',
      J(['Comparing with the middle element discards half of the candidates.']),
      'Keep [lo, hi]; compare with mid and shrink the half that cannot contain the target.',
      'O(log n)',
      'O(1)',
    ],
    [
      'Locating a Firmware Build',
      'A device fleet reports the firmware build number it runs. The release service keeps every published build number in an append-only list. Builds only ever increase and are never reused. Support engineers often need to find where a reported build sits in that list, and the list now holds millions of entries.',
      'Implement `buildPosition(builds, reported)`. Return the index of `reported` in `builds`, or `-1` if it was never published (for example, a locally compiled test build). Your solution will be called up to 10⁵ times against the same list, so each lookup must be much faster than a scan.',
      'Function: `int buildPosition(long[] builds, long reported)`',
      J([
        { input: 'builds = [1001, 1004, 1010, 1042, 1100], reported = 1042', output: '3' },
        { input: 'builds = [1001, 1004], reported = 1003', output: '-1' },
      ]),
      '1 ≤ builds.length ≤ 5·10⁶; strictly increasing\nUp to 10⁵ queries',
      J(['What does comparing against the middle build tell you?']),
    ],
  );

  add(
    [
      'Maximum Depth of Binary Tree',
      'leetcode',
      'maximum-depth-of-binary-tree',
      'https://leetcode.com/problems/maximum-depth-of-binary-tree/',
      'Easy',
      topicId('trees'),
      J(['dfs', 'recursion']),
      'Return the number of nodes on the longest path from the root of a binary tree down to any leaf.',
      J([{ input: 'root = [3, 9, 20, null, null, 15, 7]', output: '3' }]),
      '0 ≤ nodes ≤ 10⁴',
      'Input: binary tree (level-order). Output: integer depth.',
      J(['How does the depth of a node relate to the depths of its children?']),
      'depth(node) = 1 + max(depth(left), depth(right)); empty tree has depth 0.',
      'O(n)',
      'O(h)',
    ],
    [
      'Escalation Chain Length',
      'In a support organisation, every agent has at most two direct escalation contacts: a primary and a secondary. Tickets that cannot be resolved move from an agent to one of their contacts, and continue down until they reach someone with no further contacts. Leadership wants to know the worst case: how many people a ticket can pass through, starting from the head of support.',
      'The structure is given as a binary tree serialized in level order, where `null` marks a missing contact. Implement `maxEscalation(root)`, returning the number of people on the longest possible escalation path from the root down to an agent with no contacts. An empty organisation returns 0.',
      'Function: `int maxEscalation(TreeNode root)`\nInput format: level-order list with `null` for absent children.',
      J([
        { input: '[1, 2, 3, null, 4, null, null, 5]', output: '4', explain: '1 → 2 → 4 → 5' },
        { input: '[]', output: '0' },
      ]),
      '0 ≤ agents ≤ 10⁵\nThe tree may be heavily skewed. Consider recursion depth limits in your language.',
      J(['What does each agent need from its two contacts to answer for itself?']),
    ],
  );

  add(
    [
      'Number of Islands',
      'leetcode',
      'number-of-islands',
      'https://leetcode.com/problems/number-of-islands/',
      'Medium',
      topicId('graphs'),
      J(['bfs', 'dfs', 'grid']),
      'In a grid of land (1) and water (0) cells, count the groups of land cells connected horizontally or vertically.',
      J([{ input: '[[1,1,0],[0,1,0],[0,0,1]]', output: '2' }]),
      '1 ≤ rows, cols ≤ 300',
      'Input: 2-D grid. Output: number of connected land groups.',
      J(['When you find unvisited land, how much of it belongs to the same group?']),
      'Scan cells; on unvisited land, increment and flood-fill (DFS/BFS) to mark the whole component.',
      'O(rows·cols)',
      'O(rows·cols)',
    ],
    [
      'Dispatching Containment Crews',
      'A satellite pass over a forest produces a thermal grid. Each cell is either burning or clear. Fire crews are dispatched one per contiguous fire zone. Fire spreads only between cells that share an edge, because diagonal gaps are firebreaks. The grid also records wind speed per cell, which the dispatcher already used to pre-filter the data and which you can ignore.',
      'Implement `crewsNeeded(grid)`, returning the number of contiguous burning zones. The grid may be modified in place.',
      'Function: `int crewsNeeded(char[][] grid)`\nCells: `#` burning, `.` clear.',
      J([
        {
          input: '["##.", ".#.", "..#"]',
          output: '2',
          explain:
            'The bottom-right cell touches the zone above only diagonally, so it is separate.',
        },
        { input: '["#.#", ".#.", "#.#"]', output: '5' },
      ]),
      '1 ≤ rows, cols ≤ 1000\nA recursive flood fill may overflow the stack on a 10⁶-cell zone.',
      J(['After you find one burning cell, how much of the grid does that crew cover?']),
    ],
  );

  add(
    [
      'Climbing Stairs',
      'leetcode',
      'climbing-stairs',
      'https://leetcode.com/problems/climbing-stairs/',
      'Easy',
      topicId('dynamic-programming'),
      J(['dp', 'recurrence']),
      'You climb a staircase of n steps taking either 1 or 2 steps at a time. Count the distinct sequences of moves that reach the top.',
      J([{ input: 'n = 4', output: '5' }]),
      '1 ≤ n ≤ 45',
      'Input: n. Output: number of distinct ways.',
      J(['How can you arrive at step n?']),
      'ways(n) = ways(n−1) + ways(n−2), iterate keeping two values.',
      'O(n)',
      'O(1)',
    ],
    [
      'Packet Framing Schemes',
      'A serial protocol sends a payload of `n` time slots. The encoder fills slots with either a short frame (one slot) or a long frame (two slots), and every slot must be covered. The hardware team wants to know how many distinct framing sequences are possible for capacity planning. The result can be large.',
      'Implement `framings(n)`, returning the number of distinct sequences of short and long frames that exactly fill `n` slots, modulo 1 000 000 007.',
      'Function: `int framings(int n)`',
      J([
        { input: 'n = 3', output: '3', explain: 'S S S, S L, L S' },
        { input: 'n = 1', output: '1' },
      ]),
      '1 ≤ n ≤ 10⁶\nRecursion without memoisation will time out.',
      J(['Look at the last frame in the sequence.']),
    ],
  );
}
