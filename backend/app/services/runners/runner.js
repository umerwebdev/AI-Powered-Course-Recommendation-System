// Runs inside the sandbox: calls the learner's function and prints what it returned.
// Expected answers are never sent here, so submitted code cannot read them.
const job = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const report = { results: [] };
const describe = err => String(err && err.name ? `${err.name}: ${err.message}` : err).slice(0, 1000);

let fn;
try {
  fn = new Function('require', `${job.code}\n;return typeof ${job.entry_point} === 'undefined' ? undefined : ${job.entry_point};`)(require);
  if (typeof fn !== 'function') throw new ReferenceError(`Function '${job.entry_point}' was not found`);
} catch (err) {
  report.load_error = describe(err);
}

if (!report.load_error) {
  for (const text of job.inputs) {
    try {
      const value = fn(...JSON.parse(text));
      report.results.push({ value: value === undefined ? null : value });
    } catch (err) {
      report.results.push({ error: describe(err) });
    }
  }
}

console.log('\n' + job.marker + JSON.stringify(report));
