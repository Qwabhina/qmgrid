const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, firefox, webkit } = require('playwright');

const browsers = { chromium, firefox, webkit };
const root = path.join(__dirname, '..');

async function run(browserType) {
    const browser = await browserType.launch();
    const name = browserType.name();
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(10000);
        await page.setContent('<!doctype html><base href="https://qmgrid.invalid/"><pre id="results">pending</pre>');
        await page.addStyleTag({ path: path.join(root, 'qmgrid.css') });
        await page.addScriptTag({ path: path.join(root, 'qmgrid.js') });
        await page.addScriptTag({ path: path.join(__dirname, 'regressions.js') });
        await page.waitForFunction(() => document.querySelector('#results').textContent !== 'pending');
        const results = JSON.parse(decodeURIComponent(await page.locator('#results').textContent()));
        const failures = results.filter(result => result.error);
        assert.ok(results.length > 0, `${name} did not run any regressions`);
        assert.equal(failures.length, 0, failures.map(result => `${result.name}\n${result.error}`).join('\n\n'));
        console.log(`${name}: ${results.length}/${results.length} browser regressions passed`);

        await page.evaluate(() => {
            const container = document.body.appendChild(document.createElement('div'));
            container.id = 'keyboard-grid';
            window.keyboardGrid = new QMGrid(container, {
                columns: [{ key: 'name', title: 'Name' }],
                data: [{ name: 'Zara' }, { name: 'Ada' }]
            });
        });
        const grid = page.locator('#keyboard-grid');
        await grid.locator('.qmgrid-sort-button').press('Enter');
        assert.equal(await grid.locator('[aria-sort]').getAttribute('aria-sort'), 'ascending');
        assert.equal(await grid.locator('.qmgrid-sort-button').evaluate(button => button === document.activeElement), true);

        const trigger = grid.locator('.export-btn');
        await trigger.press('Enter');
        const settings = grid.locator('.qmgrid-export-dialog');
        assert.equal(await settings.evaluate(dialog => dialog.open), true);
        await page.keyboard.press('ArrowRight');
        assert.equal(await settings.locator('[data-format]:checked').getAttribute('data-format'), 'excel');
        await page.keyboard.press('Escape');
        await settings.waitFor({ state: 'hidden' });
        assert.equal(await trigger.evaluate(button => button === document.activeElement), true);

        await page.evaluate(() => {
            const open = window.open;
            const printFrame = document.body.appendChild(document.createElement('iframe'));
            window.open = () => printFrame.contentWindow;
            printFrame.contentWindow.print = () => {
                document.body.dataset.printedTitle = printFrame.contentDocument.title;
            };
            try {
                window.keyboardGrid.exportData('pdf', { filename: 'QMGrid smoke test' });
            } finally {
                window.open = open;
            }
        });
        await page.waitForFunction(() => document.body.dataset.printedTitle === 'QMGrid smoke test');
        console.log(`${name}: native keyboard, focus restoration, and print lifecycle passed`);
    } finally {
        await browser.close();
    }
}

(async () => {
    const requested = process.argv.slice(2);
    for (const name of requested.length ? requested : Object.keys(browsers)) {
        assert.ok(Object.prototype.hasOwnProperty.call(browsers, name), `Unknown browser: ${name}`);
        await run(browsers[name]);
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
