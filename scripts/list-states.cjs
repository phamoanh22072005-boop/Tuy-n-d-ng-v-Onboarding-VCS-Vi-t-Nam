const fs = require('fs');
const glob = ['candidates.ts', 'jobs.ts', 'interviews.ts', 'evaluations.ts', 'offers.ts', 'tests.ts', 'jobDescriptions.ts', 'plans.ts', 'proposals.ts', 'positions.ts', 'documents.ts', 'employeeFiles.ts', 'onboarding.ts', 'users.ts'];
const states = new Set();
for (const f of glob) {
  try {
    const text = fs.readFileSync('frontend/src/shared/modules/' + f, 'utf8');
    const m = text.match(/states:\s*\[([^\]]+)\]/);
    if (m) {
      m[1].split(',').forEach(s => {
        const clean = s.trim().replace(/^['"]|['"]$/g, '');
        if (clean) states.add(clean);
      });
    }
  } catch(e) {}
}
const constText = fs.readFileSync('frontend/src/shared/constants/index.ts', 'utf8');
const appMatch = constText.match(/approvalStates\s*=\s*\[([^\]]+)\]/);
if (appMatch) {
  appMatch[1].split(',').forEach(s => {
    const clean = s.trim().replace(/^['"]|['"]$/g, '');
    if (clean) states.add(clean);
  });
}
console.log(JSON.stringify(Array.from(states).sort(), null, 2));
