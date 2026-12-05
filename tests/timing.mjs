// Timing bounds and how the runner judges a test that misses one.
//
// A test tagged { timing: true } holds a bound on wall time or frame cost, which a loaded machine can miss. Only a bound
// written with timingBound() is that kind of miss: it throws a TimingMiss. Anything else in the same test (a functional
// assertion, a page error, an exception, a wait that timed out) is a real failure, tagged or not.

export class TimingMiss extends Error {
  constructor(message) { super(message); this.name = 'TimingMiss'; }
}

// assert a time or frame bound: timingBound(ms < 1500, 'the next tray was playable after ' + ms + ' ms')
export const timingBound = (ok, message) => { if (!ok) throw new TimingMiss(message); };

// page errors a test does not count (the web font is blocked in the test server)
export const realErrors = errors => errors.filter(e => !/net::ERR_FAILED/.test(e));

// What one run of a test came to:
//   'ok'    it passed
//   'retry' a tagged test missed only its time or frame bound: run it once more on a fresh page
//   'miss'  the same, on its last run on CI: listed and counted, but the run does not fail
//   'fail'  anything else
export const verdict = (err, { timing = false, ci = false, last = false, errors = [] } = {}) => {
  if (!err) return 'ok';
  if (!timing || !(err instanceof TimingMiss) || realErrors(errors).length) return 'fail';
  if (!last) return 'retry';
  return ci ? 'miss' : 'fail';
};
