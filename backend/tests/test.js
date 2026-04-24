/**
 * test.js
 * Manual test runner for the BFHL API core logic.
 * Run with: node tests/test.js
 */

const { processGraph } = require("../utils/graphUtils");

// ─── Test Helper ──────────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function test(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } else {
    console.log(`  ❌ FAIL: ${name}`);
    console.log(`     Expected: ${e}`);
    console.log(`     Actual:   ${a}`);
    failed++;
  }
}

// ─── Test Cases ───────────────────────────────────────────────────────────────

console.log("\n=== BFHL Graph Logic Tests ===\n");

// ── Test 1: Official Example from Problem Statement ──
console.log("Test 1: Official Example");
{
  const data = [
    "A->B", "A->C", "B->D", "C->E", "E->F",
    "X->Y", "Y->Z", "Z->X",
    "P->Q", "Q->R",
    "G->H", "G->H", "G->I",
    "hello", "1->2", "A->"
  ];

  const result = processGraph(data);

  test("invalid_entries", result.invalid_entries, ["hello", "1->2", "A->"]);
  test("duplicate_edges", result.duplicate_edges, ["G->H"]);
  test("summary.total_trees", result.summary.total_trees, 3);
  test("summary.total_cycles", result.summary.total_cycles, 1);
  test("summary.largest_tree_root", result.summary.largest_tree_root, "A");

  // Check hierarchy roots exist
  const roots = result.hierarchies.map(h => h.root).sort();
  test("hierarchy roots", roots, ["A", "G", "P", "X"]);

  // Check cycle detection
  const cycleHier = result.hierarchies.find(h => h.root === "X");
  test("X has_cycle", cycleHier.has_cycle, true);
  test("X tree empty", JSON.stringify(cycleHier.tree), "{}");

  // Check depths
  const aHier = result.hierarchies.find(h => h.root === "A");
  test("A depth", aHier.depth, 4);

  const pHier = result.hierarchies.find(h => h.root === "P");
  test("P depth", pHier.depth, 3);

  const gHier = result.hierarchies.find(h => h.root === "G");
  test("G depth", gHier.depth, 2);
}

// ── Test 2: Self-loop rejection ──
console.log("\nTest 2: Self-loop");
{
  const result = processGraph(["A->A"]);
  test("self-loop invalid", result.invalid_entries, ["A->A"]);
  test("no hierarchies", result.hierarchies.length, 0);
}

// ── Test 3: Multi-parent (diamond) ──
console.log("\nTest 3: Multi-parent diamond");
{
  const result = processGraph(["A->D", "B->D"]);
  // B->D should be silently discarded (A->D wins as first occurrence)
  test("hierarchies count", result.hierarchies.length, 2);
  const aHier = result.hierarchies.find(h => h.root === "A");
  test("D is child of A", Object.keys(aHier.tree.A || {}), ["D"]);
}

// ── Test 4: Pure cycle (no root) ──
console.log("\nTest 4: Pure cycle - no external root");
{
  const result = processGraph(["A->B", "B->C", "C->A"]);
  test("has_cycle true", result.hierarchies[0].has_cycle, true);
  // Lexicographically smallest = A
  test("root is A", result.hierarchies[0].root, "A");
}

// ── Test 5: Duplicate edges reported once ──
console.log("\nTest 5: Triple duplicate");
{
  const result = processGraph(["A->B", "A->B", "A->B"]);
  test("duplicate once only", result.duplicate_edges, ["A->B"]);
  test("valid edge used", result.hierarchies.length, 1);
}

// ── Test 6: Invalid formats ──
console.log("\nTest 6: Invalid formats");
{
  const invalids = ["hello", "1->2", "AB->C", "A-B", "A->", "", "  ", "a->b"];
  const result = processGraph(invalids);
  test("all invalid", result.invalid_entries.length, invalids.length);
  test("no hierarchies", result.hierarchies.length, 0);
}

// ── Test 7: Whitespace trimming ──
console.log("\nTest 7: Whitespace trimming");
{
  const result = processGraph(["  A->B  "]);
  test("valid after trim", result.hierarchies.length, 1);
  test("no invalids", result.invalid_entries.length, 0);
}

// ── Test 8: Depth single node chain ──
console.log("\nTest 8: Linear chain depth");
{
  const result = processGraph(["A->B", "B->C", "C->D", "D->E"]);
  test("depth 5", result.hierarchies[0].depth, 5);
  test("root A", result.hierarchies[0].root, "A");
}

// ── Test 9: Empty data ──
console.log("\nTest 9: Empty data");
{
  const result = processGraph([]);
  test("no hierarchies", result.hierarchies.length, 0);
  test("total_trees 0", result.summary.total_trees, 0);
}

// ── Test 10: Tie-break on largest_tree_root ──
console.log("\nTest 10: Largest tree tie-break");
{
  // Two trees of depth 2
  const result = processGraph(["A->B", "C->D"]);
  test("largest_tree_root A (lex smaller)", result.summary.largest_tree_root, "A");
}

// ─── Summary ──────────────────────────────────────────────────────────────────
console.log(`\n${"─".repeat(40)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log(`${"─".repeat(40)}\n`);

if (failed > 0) process.exit(1);
