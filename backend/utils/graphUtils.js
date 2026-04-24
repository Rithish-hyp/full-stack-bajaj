/**
 * graphUtils.js
 * Core graph/tree logic: validation, deduplication, cycle detection,
 * tree building, and depth calculation.
 */

// ─── 1. VALIDATION ───────────────────────────────────────────────────────────

/**
 * Validate a single edge string.
 * Valid format: single uppercase letter -> single uppercase letter (not same node).
 * Trims whitespace before checking.
 * @param {string} entry
 * @returns {{ valid: boolean, edge?: [string, string] }}
 */
function validateEntry(entry) {
  if (typeof entry !== "string") return { valid: false };

  const trimmed = entry.trim();

  // Must match exactly "X->Y" where X, Y are single A-Z letters
  const EDGE_REGEX = /^([A-Z])->([A-Z])$/;
  const match = trimmed.match(EDGE_REGEX);

  if (!match) return { valid: false };

  const [, parent, child] = match;

  // Self-loops are invalid
  if (parent === child) return { valid: false };

  return { valid: true, edge: [parent, child] };
}

// ─── 2. PARSE INPUT ──────────────────────────────────────────────────────────

/**
 * Parse raw data array into valid edges, invalid entries, and duplicate edges.
 * @param {string[]} data
 * @returns {{ validEdges: [string, string][], invalidEntries: string[], duplicateEdges: string[] }}
 */
function parseInput(data) {
  const validEdges = [];
  const invalidEntries = [];
  const duplicateEdges = [];

  // Track seen edges as "X->Y" strings
  const seenEdges = new Set();
  // Track which duplicates have already been reported (to avoid reporting >once)
  const reportedDuplicates = new Set();

  for (const entry of data) {
    const { valid, edge } = validateEntry(entry);

    if (!valid) {
      invalidEntries.push(typeof entry === "string" ? entry : String(entry));
      continue;
    }

    const key = `${edge[0]}->${edge[1]}`;

    if (seenEdges.has(key)) {
      // Only add to duplicate_edges once per unique duplicate pair
      if (!reportedDuplicates.has(key)) {
        duplicateEdges.push(key);
        reportedDuplicates.add(key);
      }
    } else {
      seenEdges.add(key);
      validEdges.push(edge);
    }
  }

  return { validEdges, invalidEntries, duplicateEdges };
}

// ─── 3. GRAPH BUILDING ───────────────────────────────────────────────────────

/**
 * Build a directed graph from valid edges.
 * Multi-parent rule: first parent wins; subsequent parent edges for the same
 * child are silently discarded.
 *
 * @param {[string, string][]} validEdges
 * @returns {{
 *   adjacency: Map<string, string[]>,
 *   parentOf: Map<string, string>,
 *   allNodes: Set<string>
 * }}
 */
function buildGraph(validEdges) {
  // adjacency[node] = list of children
  const adjacency = new Map();
  // parentOf[child] = its single accepted parent
  const parentOf = new Map();
  const allNodes = new Set();

  for (const [parent, child] of validEdges) {
    // Register nodes
    allNodes.add(parent);
    allNodes.add(child);

    if (!adjacency.has(parent)) adjacency.set(parent, []);

    // Multi-parent: if child already has a parent, discard this edge silently
    if (parentOf.has(child)) continue;

    parentOf.set(child, parent);
    adjacency.get(parent).push(child);
  }

  // Ensure every node has an adjacency entry (even if no children)
  for (const node of allNodes) {
    if (!adjacency.has(node)) adjacency.set(node, []);
  }

  return { adjacency, parentOf, allNodes };
}

// ─── 4. CONNECTED COMPONENT DETECTION ────────────────────────────────────────

/**
 * Find weakly-connected components in a directed graph using undirected BFS.
 * @param {Set<string>} allNodes
 * @param {Map<string, string[]>} adjacency
 * @param {Map<string, string>} parentOf
 * @returns {Set<string>[]}
 */
function findComponents(allNodes, adjacency, parentOf) {
  const visited = new Set();
  const components = [];

  for (const startNode of allNodes) {
    if (visited.has(startNode)) continue;

    const component = new Set();
    const queue = [startNode];

    while (queue.length > 0) {
      const node = queue.shift();
      if (visited.has(node)) continue;
      visited.add(node);
      component.add(node);

      // Traverse children
      for (const child of (adjacency.get(node) || [])) {
        if (!visited.has(child)) queue.push(child);
      }

      // Traverse parent (undirected traversal for component grouping)
      if (parentOf.has(node)) {
        const parent = parentOf.get(node);
        if (!visited.has(parent)) queue.push(parent);
      }
    }

    components.push(component);
  }

  return components;
}

// ─── 5. CYCLE DETECTION (DFS with recursion stack) ───────────────────────────

/**
 * Detect if a cycle exists in the subgraph formed by the given component nodes.
 * Uses iterative DFS with an explicit recursion stack simulation.
 *
 * @param {Set<string>} componentNodes
 * @param {Map<string, string[]>} adjacency
 * @returns {boolean}
 */
function hasCycle(componentNodes, adjacency) {
  const WHITE = 0; // unvisited
  const GRAY = 1;  // in current DFS path (recursion stack)
  const BLACK = 2; // fully processed

  const color = new Map();
  for (const node of componentNodes) color.set(node, WHITE);

  function dfs(start) {
    // Iterative DFS using explicit stack of [node, childIndex]
    const stack = [[start, 0]];
    color.set(start, GRAY);

    while (stack.length > 0) {
      const [node, idx] = stack[stack.length - 1];
      const children = adjacency.get(node) || [];

      if (idx < children.length) {
        stack[stack.length - 1][1]++; // advance child index
        const child = children[idx];

        if (color.get(child) === GRAY) return true; // back edge → cycle
        if (color.get(child) === WHITE) {
          color.set(child, GRAY);
          stack.push([child, 0]);
        }
      } else {
        // All children processed
        color.set(node, BLACK);
        stack.pop();
      }
    }
    return false;
  }

  for (const node of componentNodes) {
    if (color.get(node) === WHITE) {
      if (dfs(node)) return true;
    }
  }

  return false;
}

// ─── 6. ROOT IDENTIFICATION ───────────────────────────────────────────────────

/**
 * Find the root of a component.
 * Root = node not appearing as a child in any valid edge within the component.
 * If all nodes appear as children (pure cycle), use lexicographically smallest node.
 *
 * @param {Set<string>} componentNodes
 * @param {Map<string, string>} parentOf
 * @returns {string}
 */
function findRoot(componentNodes, parentOf) {
  const candidates = [];

  for (const node of componentNodes) {
    if (!parentOf.has(node)) {
      candidates.push(node);
    }
  }

  if (candidates.length > 0) {
    // Sort lexicographically and return first (in case of multiple roots)
    return candidates.sort()[0];
  }

  // Pure cycle: return lexicographically smallest node
  return [...componentNodes].sort()[0];
}

// ─── 7. TREE BUILDING ────────────────────────────────────────────────────────

/**
 * Recursively build a nested tree object from the adjacency list.
 * @param {string} node
 * @param {Map<string, string[]>} adjacency
 * @param {Set<string>} visited - prevents infinite loops on unexpected cycles
 * @returns {Object}
 */
function buildTree(node, adjacency, visited = new Set()) {
  if (visited.has(node)) return {};
  visited.add(node);

  const children = adjacency.get(node) || [];
  const subtree = {};

  for (const child of children) {
    subtree[child] = buildTree(child, adjacency, new Set(visited));
  }

  return { [node]: subtree };
}

// ─── 8. DEPTH CALCULATION ────────────────────────────────────────────────────

/**
 * Calculate the depth of the tree rooted at `node`.
 * Depth = number of nodes on the longest root-to-leaf path.
 *
 * @param {string} node
 * @param {Map<string, string[]>} adjacency
 * @param {Set<string>} visited
 * @returns {number}
 */
function calculateDepth(node, adjacency, visited = new Set()) {
  if (visited.has(node)) return 0;
  visited.add(node);

  const children = adjacency.get(node) || [];
  if (children.length === 0) return 1;

  let maxChildDepth = 0;
  for (const child of children) {
    const d = calculateDepth(child, adjacency, new Set(visited));
    if (d > maxChildDepth) maxChildDepth = d;
  }

  return 1 + maxChildDepth;
}

// ─── 9. MAIN PROCESSING FUNCTION ─────────────────────────────────────────────

/**
 * Process the input data array and return the full structured response.
 * @param {string[]} data
 * @returns {{
 *   hierarchies: Object[],
 *   invalid_entries: string[],
 *   duplicate_edges: string[],
 *   summary: { total_trees: number, total_cycles: number, largest_tree_root: string }
 * }}
 */
function processGraph(data) {
  // Step 1: Parse & validate
  const { validEdges, invalidEntries, duplicateEdges } = parseInput(data);

  // Step 2: Build directed graph (multi-parent rule applied here)
  const { adjacency, parentOf, allNodes } = buildGraph(validEdges);

  // Handle edge case: no valid edges at all
  if (allNodes.size === 0) {
    return {
      hierarchies: [],
      invalid_entries: invalidEntries,
      duplicate_edges: duplicateEdges,
      summary: {
        total_trees: 0,
        total_cycles: 0,
        largest_tree_root: "",
      },
    };
  }

  // Step 3: Find weakly-connected components
  const components = findComponents(allNodes, adjacency, parentOf);

  // Step 4: Process each component
  const hierarchies = [];
  let totalTrees = 0;
  let totalCycles = 0;

  // Track best tree for summary
  let largestDepth = -1;
  let largestTreeRoot = "";

  for (const component of components) {
    const root = findRoot(component, parentOf);
    const cycleDetected = hasCycle(component, adjacency);

    if (cycleDetected) {
      totalCycles++;
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true,
      });
    } else {
      const treeObj = buildTree(root, adjacency);
      const depth = calculateDepth(root, adjacency);

      totalTrees++;
      hierarchies.push({
        root,
        tree: treeObj,
        depth,
      });

      // Update largest tree (tie-break: lexicographically smaller root)
      if (
        depth > largestDepth ||
        (depth === largestDepth && root < largestTreeRoot)
      ) {
        largestDepth = depth;
        largestTreeRoot = root;
      }
    }
  }

  // Sort hierarchies: non-cyclic first (by root), cyclic after
  hierarchies.sort((a, b) => {
    if (a.has_cycle && !b.has_cycle) return 1;
    if (!a.has_cycle && b.has_cycle) return -1;
    return a.root.localeCompare(b.root);
  });

  return {
    hierarchies,
    invalid_entries: invalidEntries,
    duplicate_edges: duplicateEdges,
    summary: {
      total_trees: totalTrees,
      total_cycles: totalCycles,
      largest_tree_root: largestTreeRoot,
    },
  };
}

module.exports = {
  validateEntry,
  parseInput,
  buildGraph,
  findComponents,
  hasCycle,
  findRoot,
  buildTree,
  calculateDepth,
  processGraph,
};
