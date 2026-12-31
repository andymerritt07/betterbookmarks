import test from 'node:test';
import assert from 'node:assert/strict';
import { Spring, project, rubber, nearest, tracker } from '../web/motion.js';
globalThis.requestAnimationFrame = () => {};
const run = (s, t, each = () => {}) => { for (let i = 0; i < t * 60; i++) { s.step(1 / 60); each(s.x); if (!s.moving) break; } };
test('a default spring arrives without overshoot, then rests', () => {
  const s = new Spring(() => {}); let max = 0, rested = 0; s.to(100, { rest: () => rested++ }); run(s, 2, x => max = Math.max(max, x));
  assert.equal(s.x, 100); assert.ok(max <= 100.01, String(max)); assert.equal(rested, 1);
});
test('a thrown spring overshoots a little', () => {
  const s = new Spring(() => {}); let max = 0; s.to(100, { damping: .8, velocity: 1500 }); run(s, 3, x => max = Math.max(max, x)); assert.ok(max > 101 && max < 170); assert.equal(s.x, 100);
});
test('reversing keeps position and velocity, with no jump', () => {
  const s = new Spring(() => {}); s.to(100); run(s, .1); const { x, v } = s; assert.ok(v > 0); s.to(0); assert.equal(s.x, x); assert.equal(s.v, v); s.step(1 / 240); assert.ok(Math.abs(s.x - x) < 5); run(s, 2); assert.equal(s.x, 0);
});
test('a long stall does not blow up', () => { const s = new Spring(() => {}); s.to(100); s.step(.2); assert.ok(s.x > 0 && s.x <= 100); });
test('flicks, edges and pauses', () => {
  assert.ok(Math.abs(project(1000) - 499) < 1); assert.ok(rubber(100, 300) < 55); assert.ok(rubber(200, 300) - rubber(100, 300) < rubber(100, 300)); assert.equal(nearest(-100, [0, -168, -400]), -168);
  const t = tracker(); t.add(0, 0, 0); t.add(50, 0, 50); assert.deepEqual(t.velocity(55), [1000, 0]); assert.deepEqual(t.velocity(300), [0, 0]);
});
test('a frame stamped earlier than the start cannot hang or move the spring', async () => {
  let cb; globalThis.requestAnimationFrame = f => { cb = f; };
  const fresh = await import(process.env.MOTION || '../web/motion.js?fresh'), s = new fresh.Spring(() => {}, 0); s.to(100);
  for (let i = 0; i < 3; i++) cb(performance.now() - 50); // a busy page: the frame began before the spring did
  assert.ok(s.x >= 0 && s.x < 100); s.set(0);
});
