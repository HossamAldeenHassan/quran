import assert from 'node:assert';
import { createRequire } from 'node:module';
const { nextTarget, createSession } = createRequire(import.meta.url)('../js/playback-machine.js');

// Deterministic Fatiha sequence 1..7 then stop
let s = { surah: 1, ayah: 1, ayahCount: 7 };
const seq = [1];
for (let i = 0; i < 10; i++) {
  const n = nextTarget(s);
  if (n.action === 'stop') break;
  assert.equal(n.action, 'play');
  s = { ...s, ayah: n.ayah };
  seq.push(n.ayah);
}
assert.deepEqual(seq, [1, 2, 3, 4, 5, 6, 7]);

// Session: ended accepted once, only while playing, only current gen
const ses = createSession();
let g = ses.begin();
assert.equal(ses.acceptEnded(g), false, 'ended during loading ignored');
assert.equal(ses.toggleAction(true, false), 'ignore', 'toggle during loading ignored');
assert.equal(ses.markPaused(g), false, 'src-swap pause during loading ignored');
ses.markPlaying(g);
assert.equal(ses.acceptEnded(g), true);
assert.equal(ses.acceptEnded(g), false, 'duplicate ended ignored');
assert.equal(ses.toggleAction(true, false), 'ignore', 'toggle while advancing ignored');
const g2 = ses.begin();
assert.equal(ses.acceptEnded(g), false, 'stale gen ended ignored');
ses.markPlaying(g2);
assert.equal(ses.markPaused(g2), true);
assert.equal(ses.acceptEnded(g2), false, 'ended while paused ignored');
assert.equal(ses.toggleAction(true, false), 'resume');
assert.equal(ses.toggleAction(false, false), 'pause');

// Repeat / range / queue determinism
assert.deepEqual(nextTarget({ surah: 1, ayah: 3, ayahCount: 7, repeat: true }), { action: 'repeat' });
assert.deepEqual(nextTarget({ surah: 1, ayah: 3, ayahCount: 7, repeatLeft: 2 }),
  { action: 'repeat-count', left: 1 });
assert.equal(nextTarget({ surah: 2, ayah: 5, ayahCount: 286, rangeActive: true, rangeStart: 3, rangeEnd: 5 }).ayah, 3);
assert.equal(nextTarget({ surah: 2, ayah: 4, ayahCount: 286, rangeActive: true, rangeStart: 3, rangeEnd: 5 }).ayah, 5);
assert.deepEqual(nextTarget({ surah: 1, ayah: 7, ayahCount: 7, queue: { items: [1, 112], idx: 0 } }),
  { action: 'queue', idx: 1, surah: 112, ayah: 1 });

console.log('playback tests passed');
