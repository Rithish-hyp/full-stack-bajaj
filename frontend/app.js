/**
 * app.js — Frontend logic for BFHL Graph Analyzer
 */

"use strict";

// ─── DOM References ───────────────────────────────────────────────────────────
const nodeInput     = document.getElementById("nodeInput");
const apiUrlInput   = document.getElementById("apiUrl");
const submitBtn     = document.getElementById("submitBtn");
const clearBtn      = document.getElementById("clearBtn");
const exampleBtn    = document.getElementById("exampleBtn");
const loader        = document.getElementById("loader");
const errorBanner   = document.getElementById("errorBanner");
const errorMsg      = document.getElementById("errorMsg");
const resultsEl     = document.getElementById("results");
const rawJsonEl     = document.getElementById("rawJson");
const copyBtn       = document.getElementById("copyBtn");

// Result sub-sections
const identityGrid  = document.getElementById("identityGrid");
const summaryGrid   = document.getElementById("summaryGrid");
const hierarchiesGrid = document.getElementById("hierarchiesGrid");
const hierarchyCount  = document.getElementById("hierarchyCount");
const invalidList   = document.getElementById("invalidList");
const invalidCount  = document.getElementById("invalidCount");
const duplicateList = document.getElementById("duplicateList");
const duplicateCount = document.getElementById("duplicateCount");

// ─── Example Data ─────────────────────────────────────────────────────────────
const EXAMPLE_INPUT = `A->B, A->C, B->D, C->E, E->F
X->Y, Y->Z, Z->X
P->Q, Q->R
G->H, G->H, G->I
hello, 1->2, A->`;

// ─── Parse raw textarea input into string array ───────────────────────────────
function parseRawInput(raw) {
  return raw
    .split(/[\n,]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

// ─── Show / hide helpers ──────────────────────────────────────────────────────
function showError(msg) {
  errorMsg.textContent = msg;
  errorBanner.style.display = "flex";
}
function hideError() {
  errorBanner.style.display = "none";
}
function showLoader() {
  loader.style.display = "flex";
  submitBtn.disabled = true;
}
function hideLoader() {
  loader.style.display = "none";
  submitBtn.disabled = false;
}

// ─── Render identity strip ────────────────────────────────────────────────────
function renderIdentity(data) {
  const fields = [
    { label: "User ID",        value: data.user_id },
    { label: "Email",          value: data.email_id },
    { label: "Roll Number",    value: data.college_roll_number },
  ];
  identityGrid.innerHTML = fields.map(f => `
    <div class="identity-item">
      <label>${f.label}</label>
      <span>${escHtml(f.value)}</span>
    </div>
  `).join("");
}

// ─── Render summary stat cards ────────────────────────────────────────────────
function renderSummary(summary) {
  summaryGrid.innerHTML = `
    <div class="summary-stat">
      <div class="stat-val">${summary.total_trees}</div>
      <div class="stat-label">Valid Trees</div>
    </div>
    <div class="summary-stat">
      <div class="stat-val">${summary.total_cycles}</div>
      <div class="stat-label">Cycles Detected</div>
    </div>
    <div class="summary-stat">
      <div class="stat-val">${escHtml(summary.largest_tree_root || "—")}</div>
      <div class="stat-label">Largest Tree Root</div>
    </div>
  `;
}

// ─── Build HTML tree view recursively ────────────────────────────────────────
function renderTreeNode(nodeKey, subtree, depth = 0) {
  const children = Object.keys(subtree);
  const isLeaf = children.length === 0;
  const childrenHtml = children
    .map(c => renderTreeNode(c, subtree[c], depth + 1))
    .join("");

  return `
    <div class="tree-node ${isLeaf ? "tree-leaf" : ""}">
      <div class="tree-node-label">
        <span>${escHtml(nodeKey)}</span>
      </div>
      ${children.length > 0
        ? `<div class="tree-children">${childrenHtml}</div>`
        : ""}
    </div>
  `;
}

function renderTree(treeObj) {
  if (!treeObj || Object.keys(treeObj).length === 0) {
    return `<span style="color:var(--text-dim);font-size:0.82rem;font-style:italic">Empty (cycle detected)</span>`;
  }
  const rootKey = Object.keys(treeObj)[0];
  return `<div class="tree-view">${renderTreeNode(rootKey, treeObj[rootKey])}</div>`;
}

// ─── Render hierarchies ───────────────────────────────────────────────────────
function renderHierarchies(hierarchies) {
  hierarchyCount.textContent = hierarchies.length;
  hierarchiesGrid.innerHTML = hierarchies.map((h, i) => {
    const isCycle = !!h.has_cycle;
    return `
      <div class="hierarchy-card ${isCycle ? "is-cycle" : "is-tree"}" style="animation-delay:${i * 60}ms">
        <div class="hierarchy-header">
          <span class="hierarchy-root">${escHtml(h.root)}</span>
          <span class="cycle-badge ${isCycle ? "red" : "green"}">
            ${isCycle ? "⚠ Cycle" : "✓ Tree"}
          </span>
          ${!isCycle ? `<span class="depth-badge">Depth: <strong>${h.depth}</strong></span>` : ""}
        </div>
        ${renderTree(h.tree)}
      </div>
    `;
  }).join("");
}

// ─── Render tag lists ─────────────────────────────────────────────────────────
function renderTagList(container, countEl, items, colorClass) {
  countEl.textContent = items.length;
  if (items.length === 0) {
    container.innerHTML = `<span class="tag-empty">None</span>`;
  } else {
    container.innerHTML = items
      .map(item => `<span class="tag ${colorClass}">${escHtml(item)}</span>`)
      .join("");
  }
}

// ─── Render full results ──────────────────────────────────────────────────────
function renderResults(data) {
  renderIdentity(data);
  renderSummary(data.summary);
  renderHierarchies(data.hierarchies);
  renderTagList(invalidList, invalidCount, data.invalid_entries, "tag-red");
  renderTagList(duplicateList, duplicateCount, data.duplicate_edges, "tag-amber");
  rawJsonEl.textContent = JSON.stringify(data, null, 2);
  resultsEl.style.display = "block";

  // Scroll into view smoothly
  setTimeout(() => resultsEl.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
}

// ─── XSS protection ──────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─── Main API call ────────────────────────────────────────────────────────────
async function analyzeGraph() {
  const raw = nodeInput.value.trim();
  if (!raw) {
    showError("Please enter at least one node relationship.");
    return;
  }

  hideError();
  resultsEl.style.display = "none";
  showLoader();

  const data = parseRawInput(raw);
  const baseUrl = apiUrlInput.value.trim().replace(/\/$/, "");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const resp = await fetch(`${baseUrl}/bfhl`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!resp.ok) {
      const errBody = await resp.json().catch(() => ({}));
      throw new Error(errBody.error || `Server returned ${resp.status}`);
    }

    const json = await resp.json();
    renderResults(json);
  } catch (err) {
    if (err.name === "AbortError") {
      showError("Request timed out (10 s). Check the API URL and try again.");
    } else {
      showError(`API Error: ${err.message}`);
    }
  } finally {
    hideLoader();
  }
}

// ─── Event Listeners ──────────────────────────────────────────────────────────
submitBtn.addEventListener("click", analyzeGraph);

nodeInput.addEventListener("keydown", e => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) analyzeGraph();
});

clearBtn.addEventListener("click", () => {
  nodeInput.value = "";
  resultsEl.style.display = "none";
  hideError();
  nodeInput.focus();
});

exampleBtn.addEventListener("click", () => {
  nodeInput.value = EXAMPLE_INPUT;
  hideError();
  nodeInput.focus();
});

copyBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(rawJsonEl.textContent).then(() => {
    copyBtn.textContent = "Copied!";
    setTimeout(() => { copyBtn.textContent = "Copy JSON"; }, 2000);
  });
});
