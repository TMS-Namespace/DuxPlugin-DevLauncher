// VSCodeLaunchDates.js - Estimate VS Code launch dates, which VS Code does not store, from the order of its recent entries.
// Rules: Pure estimate: no I/O, QML types, or logging; the caller supplies the order index and gets a deduction in milliseconds.
.pragma library

// VS Code keeps no launch dates. Each entry is dated the previous entry's date less (LAUNCH_DECAY_BASE ^ order_index) hours, starting from the most recent entry (order_index 0).
// One hour in milliseconds.

var HOUR_MILLISECONDS = 3600000;
var LAUNCH_DECAY_BASE = 1.13;
// Each step's deduction never exceeds ten days (240 hours), so one step moves an entry back by at most that much.
var LAUNCH_MAX_DEDUCTION_HOURS = 240;
// The deduction of one step: (LAUNCH_DECAY_BASE ^ order_index) hours, capped at ten days, in milliseconds.
// Each entry's estimated date is the previous entry's date less its own step's deduction, starting from the history file's time.
function stepDeduction(orderIndex) {
    return Math.min(Math.pow(LAUNCH_DECAY_BASE, orderIndex), LAUNCH_MAX_DEDUCTION_HOURS) * HOUR_MILLISECONDS;
}
