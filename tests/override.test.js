import test from "node:test";
import assert from "node:assert/strict";
import {
  clockAfter,
  overrideEnd,
  overrideStart,
  timerMinutes,
} from "../src/override.js";

const clock = { day: 0, minute: 12 * 60, second: 30 };
const plan = {
  active: 16,
  next: { day: 0, offset: 0, minute: 17 * 60, temp: 19 },
};
const soon = {
  active: 16,
  next: { day: 0, offset: 0, minute: 12 * 60 + 20, temp: 19 },
};

test("the timer lasts until the next change unless a limit ends it sooner", () => {
  assert.equal(timerMinutes(undefined, plan, clock), 300);
  assert.equal(timerMinutes(60, plan, clock), 60);
  assert.equal(timerMinutes(60, soon, clock), 20);
  assert.equal(timerMinutes(60, { active: 16, next: null }, clock), 60);
  assert.equal(
    timerMinutes(undefined, { active: 16, next: null }, clock),
    Infinity,
  );
});

test("an adjustment ends at its limit or at the next change, whichever is first", () => {
  assert.deepEqual(overrideEnd({ elapsed: 15, limit: 60, plan, clock }), {
    inMinutes: 45,
    temperature: 16,
  });
  assert.deepEqual(overrideEnd({ elapsed: 0, limit: 60, plan: soon, clock }), {
    inMinutes: 19.5,
    temperature: 19,
  });
  assert.deepEqual(overrideEnd({ elapsed: 90, limit: 60, plan, clock }), {
    inMinutes: 0,
    temperature: 16,
  });
  assert.equal(overrideEnd({ elapsed: NaN, limit: 60, plan, clock }), null);
});

test("the end time wraps into the next day", () => {
  assert.deepEqual(clockAfter(clock, 60), {
    day: 0,
    minute: 13 * 60,
    offset: 0,
  });
  assert.deepEqual(
    clockAfter({ day: 6, minute: 23 * 60 + 30, second: 0 }, 45),
    {
      day: 0,
      minute: 15,
      offset: 1,
    },
  );
});

test("the start is when the history last reached the current target", () => {
  const history = [
    { s: "auto", a: { temperature: 16 }, lu: 1000 },
    { s: "auto", a: { temperature: 16, current_temperature: 20 }, lu: 1100 },
    { s: "auto", a: { temperature: 16.5 }, lu: 1200 },
    { s: "auto", a: { temperature: 17 }, lc: 1300 },
    { s: "auto", a: { temperature: 17, current_temperature: 21 }, lu: 1400 },
  ];
  assert.equal(overrideStart(history, 17), 1300000);
  assert.equal(overrideStart(history.slice(0, 3), 16.5), 1200000);
  // Already at the target when the window opened, or no longer at it.
  assert.equal(overrideStart(history.slice(0, 2), 16), null);
  assert.equal(overrideStart(history, 16.5), null);
  assert.equal(overrideStart([], 17), null);
  assert.equal(overrideStart(undefined, 17), null);
});
