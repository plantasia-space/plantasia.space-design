// ─────────────────────────────────────────────────────────────────────────────
// arrow family — frozen public contract
//
// The `arrow` controls are the brand instrument controls (the WAC look: canvas
// compass-rose knob / triangle slider / shape switch). They are PURE, CONTROLLED,
// PRESENTATION-ONLY React components: they render the look, handle the gesture /
// keyboard / wheel interaction, and emit a value. They know nothing about
// ParameterManager, MIDI, dimensions, or audio — that wiring lives app-side
// (the orbiters `useParameter` + `Parameterized*` seam).
//
// This file is the long-lived contract the orbiters seam wraps. FREEZE IT before
// migrating consumers — churn here churns every consumer. Add props, don't rename.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Interaction gating shared by every arrow control. All three states make the
 * control non-interactive (they block pointer / wheel / keyboard input for real,
 * not just `aria-disabled`); they differ only in affordance and intent. This is
 * presentation only — the *decision* to lock/disable lives app-side (the orbiters
 * seam maps a per-dimension lock → `locked`).
 */
export interface ArrowGateProps {
  /** Monitor / read-only: render the value, accept no input. (WAC monitor mode.) */
  readOnly?: boolean
  /** Inert + dimmed — the control is unavailable in this context. */
  disabled?: boolean
  /** Inert + dimmed + padlock — a per-dimension lock. Decision stays app-side. */
  locked?: boolean
}

/**
 * Live-vs-commit value callbacks shared by the continuous controls
 * (Knob / Slider / Param). `onValueChange` fires on every step during an
 * interaction (live); `onValueCommit` fires once when the interaction ends
 * (pointer release / key / wheel settle / text entry).
 */
export interface ArrowValueCallbacks {
  /** Live: fired on every value step during interaction. */
  onValueChange?: (value: number) => void
  /** Commit: fired once when an interaction ends (release / key / wheel / entry). */
  onValueCommit?: (value: number) => void
  /**
   * Emit `onValueCommit` even when the stepped value did not change since the
   * last commit. Mirrors WAC's `commitCurrentValue({ notifyIfUnchanged: true })`
   * so the orbiters seam keeps release-commit parity. Default `false` (the EW
   * timeline-seek behavior — no redundant commit).
   */
  commitIfUnchanged?: boolean
}

/** True when the control should respond to input — i.e. none of the gates are set. */
export function isInteractive(gate: ArrowGateProps): boolean {
  return !gate.readOnly && !gate.disabled && !gate.locked
}
