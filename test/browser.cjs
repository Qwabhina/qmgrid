const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const QMGrid = require('..');
assert.strictEqual(typeof QMGrid, 'function');
assert.strictEqual(QMGrid.QMGrid, QMGrid);
assert.strictEqual(QMGrid.default, QMGrid);

const windowsBrowsers = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .filter(Boolean)
    .flatMap(root => [
        path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe')
    ]);
const candidates = process.env.QMGRID_BROWSER ? [process.env.QMGRID_BROWSER] : [
    ...windowsBrowsers.filter(file => fs.existsSync(file)),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    'chromium', 'chromium-browser', 'google-chrome', 'microsoft-edge'
];
const temporaryDirectory = fs.realpathSync(os.tmpdir());
const profile = fs.mkdtempSync(path.join(temporaryDirectory, 'qmgrid-test-'));
const page = pathToFileURL(path.join(__dirname, 'regressions.html')).href;

try {
    let browser;
    for (const executable of candidates) {
        const result = spawnSync(executable, [
            '--headless', '--disable-gpu', '--disable-extensions', '--disable-background-networking',
            '--no-first-run', `--user-data-dir=${profile}`, '--virtual-time-budget=10000', '--dump-dom', page
        ], { encoding: 'utf8', timeout: 30000, windowsHide: true });
        if (result.error && result.error.code === 'ENOENT') continue;
        browser = result;
        break;
    }
    if (!browser) throw new Error('Install Edge or Chrome, or set QMGRID_BROWSER to a Chromium executable.');
    if (browser.error) throw browser.error;
    const match = /<pre id="results">([^<]+)<\/pre>/.exec(browser.stdout);
    if (browser.status !== 0 || !match || match[1] === 'pending') {
        throw new Error(`Browser regression tests did not finish.\n${browser.stderr}`);
    }
    const results = JSON.parse(decodeURIComponent(match[1]));
    for (const { name, error } of results) {
        console.log(error ? `FAIL ${name}\n${error}` : `PASS ${name}`);
    }
    const passed = results.filter(result => !result.error).length;
    console.log(`${passed}/${results.length} browser regression tests passed`);
    process.exitCode = passed && passed === results.length ? 0 : 1;
} finally {
    const resolvedProfile = fs.realpathSync(profile);
    if (path.dirname(resolvedProfile) === temporaryDirectory && path.basename(resolvedProfile).startsWith('qmgrid-test-')) {
        fs.rmSync(resolvedProfile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    }
}
