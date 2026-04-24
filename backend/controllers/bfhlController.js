/**
 * bfhlController.js
 * Controller for POST /bfhl endpoint.
 * Handles request validation, calls graph processing, and returns response.
 */

const { processGraph } = require("../utils/graphUtils");

// ─── Identity Fields ──────────────────────────────────────────────────────────
// Replace these with your actual credentials before submission
const USER_ID = "Rithishkannaa_17062005";         // fullname_ddmmyyyy
const EMAIL_ID = "re8111@srmist.edu.in";   // your college email
const COLLEGE_ROLL_NUMBER = "RA2311004020178"; // your roll number

/**
 * POST /bfhl
 * Accepts { data: string[] } and returns structured graph analysis.
 */
async function handleBFHL(req, res) {
  try {
    const { data } = req.body;

    // ── Request validation ──
    if (!data) {
      return res.status(400).json({
        error: 'Request body must contain a "data" field.',
      });
    }

    if (!Array.isArray(data)) {
      return res.status(400).json({
        error: '"data" must be an array of strings.',
      });
    }

    // ── Core processing ──
    const { hierarchies, invalid_entries, duplicate_edges, summary } =
      processGraph(data);

    // ── Build response ──
    return res.status(200).json({
      user_id: USER_ID,
      email_id: EMAIL_ID,
      college_roll_number: COLLEGE_ROLL_NUMBER,
      hierarchies,
      invalid_entries,
      duplicate_edges,
      summary,
    });
  } catch (err) {
    console.error("[BFHL] Unexpected error:", err);
    return res.status(500).json({
      error: "Internal server error. Please try again.",
    });
  }
}

module.exports = { handleBFHL };
