// Auto-mode adjustments use the valve's native timer. With `override_minutes`
// the timer lasts at most that long; a schedule change still ends it earlier.

const minutesUntil = (next, clock) =>
  next.offset * 1440 + next.minute - clock.minute - (clock.second || 0) / 60;

// Whole minutes for the valve's timer duration, or null without a limit and
// without a schedule change in the next 24 hours.
export function timerMinutes(limit, plan, clock) {
  const untilNext = plan?.next
    ? Math.ceil(minutesUntil(plan.next, clock))
    : Infinity;
  return Math.min(limit ?? Infinity, untilNext);
}

// When the current adjustment ends, measured from the given clock, and the
// temperature the schedule continues with. Null while its start is unknown.
export function overrideEnd({ elapsed, limit, plan, clock }) {
  if (!Number.isFinite(elapsed) || !plan) return null;
  const remaining = Math.max(0, limit - elapsed);
  const untilNext = plan.next ? minutesUntil(plan.next, clock) : Infinity;
  return remaining < untilNext
    ? { inMinutes: remaining, temperature: plan.active }
    : { inMinutes: untilNext, temperature: plan.next.temp };
}

// The clock `minutes` after `clock`, for showing when an adjustment ends.
export function clockAfter(clock, minutes) {
  const total =
    clock.day * 1440 + clock.minute + (clock.second || 0) / 60 + minutes;
  return {
    day: Math.floor(total / 1440) % 7,
    minute: Math.floor(total % 1440),
    offset: Math.floor(total / 1440) - clock.day,
  };
}

// Every adjustment restarts the timer and changes the target temperature, so
// the adjustment began when the climate history last reached `target`.
// `states` is Home Assistant's compressed history (s, a, lc, lu in seconds).
// Returns epoch milliseconds, or null when the history does not show it.
export function overrideStart(states, target) {
  let start = null;
  let previous;
  for (const entry of states || []) {
    const value = entry?.a?.temperature;
    if (value === undefined) continue;
    if (previous !== undefined && Math.abs(value - previous) > 0.01)
      start = Math.abs(value - target) < 0.01 ? (entry.lu ?? entry.lc) : null;
    previous = value;
  }
  return Number.isFinite(start) && Math.abs(previous - target) < 0.01
    ? start * 1000
    : null;
}
