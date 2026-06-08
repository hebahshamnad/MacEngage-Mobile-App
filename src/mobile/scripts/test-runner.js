#!/usr/bin/env node
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Get the directory where this script is located
const scriptDir = path.dirname(fs.realpathSync(__filename));
const mobileDir = path.dirname(scriptDir);

// Run jest with json reporter
try {
  execSync('pnpm exec jest --config ./jest.config.js --runInBand --json --outputFile=.jest-results.json', { 
    stdio: 'inherit',
    cwd: mobileDir
  });
} catch (error) {
  // Tests failed, but we still want to show the summary
}

// Read and parse results
try {
  const resultsPath = path.join(mobileDir, '.jest-results.json');
  const results = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
  
  // Use top-level aggregate statistics
  const totalTests = results.numTotalTests || 0;
  const passedTests = results.numPassedTests || 0;
  const failedTests = results.numFailedTests || 0;
  const skippedTests = results.numTodoTests || 0;
  
  // Extract test file info for breakdown
  const testResults = results.testResults || [];
  const fileStats = [];
  
  testResults.forEach(file => {
    const fullName = file.name;
    const shortPath = fullName.split(/[\\\/]/).slice(-4).join('/');
    
    const passed = file.numPassingTests || 0;
    const failed = file.numFailingTests || 0;
    const skipped = file.numPendingTests || 0;
    const total = passed + failed + skipped;

    fileStats.push({ path: shortPath, total, passed, failed, skipped });
  });

  const passPercentage = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;
  const failPercentage = totalTests > 0 ? Math.round((failedTests / totalTests) * 100) : 0;
  const skipPercentage = totalTests > 0 ? Math.round((skippedTests / totalTests) * 100) : 0;
  const passedFiles = fileStats.filter(f => f.failed === 0).length;
  const failedFiles = fileStats.filter(f => f.failed > 0).length;
  
  // Calculate total duration from test results timestamps
  const allTimes = testResults.map(r => ({ start: r.startTime, end: r.endTime })).filter(t => t.start && t.end);
  const totalDuration = allTimes.length > 0 
    ? ((Math.max(...allTimes.map(t => t.end)) - Math.min(...allTimes.map(t => t.start))) / 1000).toFixed(2)
    : '0.00';

  // Print pretty summary
  console.log('\n');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                     TEST SUMMARY REPORT                      ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log('║                                                              ║');
  console.log('║  📊 OVERALL RESULTS                                          ║');
  console.log('║  ─────────────────────────────────────────────────────────  ║');
  console.log(`║  Total Tests:      ${String(totalTests).padEnd(44)}║`);
  console.log(`║  ✅ Passed:        ${String(passedTests).padEnd(7)} (${String(passPercentage + '%').padEnd(35)})║`);
  console.log(`║  ❌ Failed:        ${String(failedTests).padEnd(7)} (${String(failPercentage + '%').padEnd(35)})║`);
  console.log(`║  ⏭️  Skipped:      ${String(skippedTests).padEnd(7)} (${String(skipPercentage + '%').padEnd(35)})║`);
  console.log('║                                                              ║');
  console.log('║  📁 TEST FILES                                               ║');
  console.log('║  ─────────────────────────────────────────────────────────  ║');
  console.log(`║  Total Files:      ${String(fileStats.length).padEnd(44)}║`);
  console.log(`║  ✅ Passed:        ${String(passedFiles).padEnd(7)} (${String((passedFiles === fileStats.length ? '100' : Math.round((passedFiles / fileStats.length) * 100)) + '%').padEnd(35)})║`);
  console.log(`║  ❌ Failed:        ${String(failedFiles).padEnd(7)} (${String((failedFiles === 0 ? '0' : Math.round((failedFiles / fileStats.length) * 100)) + '%').padEnd(35)})║`);
  console.log('║                                                              ║');
  console.log('║  ⏱️  PERFORMANCE                                              ║');
  console.log('║  ─────────────────────────────────────────────────────────  ║');
  console.log(`║  Total Duration:   ${String(totalDuration + 's').padEnd(44)}║`);
  console.log('║                                                              ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log('📋 TEST BREAKDOWN BY FILE:');

  fileStats.forEach(stat => {
    const icon = stat.failed === 0 ? '✅' : '❌';
    const details = stat.total > 0 
      ? (stat.skipped > 0 
        ? `${stat.total} tests, ${stat.skipped} skipped`
        : `${stat.total} tests`)
      : '0 tests';
    console.log(`  ${icon} ${stat.path.padEnd(44)} (${details})`);
  });

  if (failedTests === 0) {
    console.log('\n✨ SUCCESS - All tests passing!\n');
    process.exit(0);
  } else {
    console.log(`\n⚠️  ${failedTests} test(s) failed\n`);
    process.exit(1);
  }
} catch (e) {
  console.error('Error parsing test results:', e.message);
  process.exit(1);
}
