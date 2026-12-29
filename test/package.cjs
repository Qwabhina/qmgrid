const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const manifest = require('../package.json');
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run this check with npm run test:package.');

const temp = fs.realpathSync(os.tmpdir());
const consumer = fs.mkdtempSync(path.join(temp, 'qmgrid-package-'));
try {
    const [archive] = JSON.parse(execFileSync(process.execPath,
        [npm, 'pack', '--json', '--ignore-scripts', '--pack-destination', consumer],
        { cwd: root, encoding: 'utf8' }));
    assert.equal(archive.version, manifest.version);
    fs.writeFileSync(path.join(consumer, 'package.json'),
        JSON.stringify({ name: 'qmgrid-package-check', version: '1.0.0', private: true }));
    execFileSync(process.execPath, [npm, 'install', '--offline', '--ignore-scripts', '--no-audit',
        '--no-fund', '--no-package-lock', path.join(consumer, archive.filename)],
        { cwd: consumer, stdio: 'inherit' });

    const installed = path.join(consumer, 'node_modules', 'qmgrid');
    const license = fs.readFileSync(path.join(installed, 'LICENSE'), 'utf8');
    assert.match(license, /^MIT License/m);
    assert.match(license, /Qwabhina McFynn/);
    assert.deepEqual(Object.keys(require(path.join(installed, 'package.json')).dependencies || {}), []);

    for (const demo of ['index.html', 'export-demo.html', 'server-side-demo.html', 'theme-demo.html']) {
        const html = fs.readFileSync(path.join(installed, demo), 'utf8');
        for (const match of html.matchAll(/(?:href|src)="([^"]+\.(?:css|js|html))"/g)) {
            assert.ok(fs.existsSync(path.join(installed, match[1])), `${demo} references missing ${match[1]}`);
        }
    }

    execFileSync(process.execPath, ['--input-type=module', '--eval', `
        import assert from 'node:assert/strict';
        import { createRequire } from 'node:module';
        import QMGrid, { QMGrid as NamedGrid } from 'qmgrid';
        const require = createRequire(import.meta.url);
        assert.equal(typeof QMGrid, 'function');
        assert.equal(QMGrid, NamedGrid);
        assert.equal(QMGrid, require('qmgrid'));
        assert.equal(require('qmgrid/package.json').version, ${JSON.stringify(manifest.version)});
    `], { cwd: consumer, stdio: 'inherit' });

    fs.copyFileSync(path.join(__dirname, 'package-consumer.mts'), path.join(consumer, 'consumer.mts'));
    execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--strict', '--noEmit',
        '--module', 'nodenext', 'consumer.mts'], { cwd: consumer, stdio: 'inherit' });
    console.log(`${archive.filename} installed offline and passed runtime, asset, license, and TypeScript checks.`);
} finally {
    const resolved = fs.realpathSync(consumer);
    if (path.dirname(resolved) === temp && path.basename(resolved).startsWith('qmgrid-package-')) {
        fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
}
