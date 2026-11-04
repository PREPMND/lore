// Unit tests for starter-code generation (run directly by Node's TypeScript type stripping).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSignature, stub, renameFunction, LANGS } from '../src/stubs.ts';

test('parses a signature from the question text', () => {
  const s = parseSignature('Function: `int[] pairUp(int[] weights, long target)`');
  assert.deepEqual(s, { ret: 'int[]', name: 'pairUp', params: [{ type: 'int[]', name: 'weights' }, { type: 'long', name: 'target' }] });
  assert.equal(parseSignature('no signature here'), null);
  assert.equal(parseSignature(null), null);
});

test('generates a stub in every language, with the cursor marker inside the function', () => {
  const s = parseSignature('`int[] pairUp(int[] weights, long target)`')!;
  for (const lang of LANGS) {
    const code = stub(lang, s);
    assert.match(code, /pairUp|PairUp/, lang);
    assert.equal(code.split('¦').length, 2, `${lang} has exactly one cursor marker`);
  }
  assert.match(stub('C++', s), /vector<int> pairUp\(vector<int>& weights, long long target\)/);
  assert.match(stub('TypeScript', s), /pairUp\(weights: number\[\], target: number\): number\[\]/);
});

test('renames the solution method, not constructors in LeetCode comment blocks', () => {
  const java = `/**\n * public class TreeNode {\n *     TreeNode(int val) { this.val = val; }\n * }\n */\nclass Solution {\n    public int maxDepth(TreeNode root) {\n        \n    }\n}`;
  const out = renameFunction(java, 'deepestTrail');
  assert.match(out, /public int deepestTrail\(TreeNode root\)/);
  assert.match(out, /TreeNode\(int val\)/, 'constructor untouched');
});

test('renames Python, Go and C# methods with the right casing', () => {
  assert.match(renameFunction('class Solution:\n    def twoSum(self, nums, target):\n        ', 'pairUp'), /def pairUp\(self/);
  assert.match(renameFunction('func twoSum(nums []int, target int) []int {\n}', 'pairUp'), /func pairUp\(/);
  assert.match(renameFunction('public class Solution {\n    public int[] TwoSum(int[] nums, int target) {\n    }\n}', 'pairUp'), /PairUp\(/);
});
