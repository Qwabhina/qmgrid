const cases = [];
const test = (name, run) => cases.push({ name, run });
const columns = [{ key: 'name', title: 'Name' }];

function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
}

function grid(options = {}) {
    const container = document.body.appendChild(document.createElement('div'));
    return new QMGrid(container, { columns, ...options });
}

function exported(grid, options) {
    let data;
    const listener = event => { data = event.data; };
    grid.on('export', listener);
    grid.downloadFile = () => {};
    grid.exportData('csv', options);
    grid.off('export', listener);
    return data;
}

function nextPage(grid, action) {
    return new Promise(resolve => {
        const listener = event => {
            grid.off('serverDataLoaded', listener);
            resolve(event);
        };
        grid.on('serverDataLoaded', listener);
        if (action) action();
    });
}

const reply = data => ({ ok: true, json: async () => data });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

test('Values, renderer strings, and localized labels preserve text and zero', () => {
    const table = grid({
        data: [{ name: 'A & B < C', count: 0 }],
        columns: [...columns, { key: 'count', title: 'Count' }, {
            key: 'name',
            title: 'Custom',
            render: value => value + ' > D'
        }],
        language: { search: 'Find "A & B"' }
    });
    try {
        equal(Array.from(table.container.querySelectorAll('td'), cell => cell.textContent),
            ['A & B < C', '0', 'A & B < C > D']);
        equal(table.container.querySelector('.qmgrid-search label').textContent.trim(), 'Find "A & B"');
        equal(table.container.querySelector('.next-page').title, 'Next');
    } finally {
        table.destroy();
    }
});

test('Custom renderers support DOM nodes and explicitly trusted HTML', () => {
    const table = grid({
        data: [{ name: 'Ada' }],
        columns: [{
            key: 'name',
            title: 'Node',
            render: value => {
                const element = document.createElement('strong');
                element.textContent = value;
                return element;
            }
        }, {
            key: 'name',
            title: 'HTML',
            renderHtml: true,
            render: () => '<em>Example</em>'
        }, {
            key: 'name',
            title: 'Text',
            render: value => value.toUpperCase()
        }]
    });
    try {
        equal(table.container.querySelector('td strong').textContent, 'Ada');
        equal(table.container.querySelector('td em').textContent, 'Example');
        equal(table.container.querySelector('td:last-child').textContent, 'ADA');
    } finally {
        table.destroy();
    }
});

test('Client selection survives sort, filter, update, and deletion of another row', () => {
    const table = grid({
        selectable: true,
        multiSelect: true,
        pageSize: 1,
        data: [{ name: 'Zara' }, { name: 'Ada' }, { name: 'Bea' }]
    });
    try {
        table.container.querySelector('.row-select-checkbox').click();
        table.sort('name', 'asc').goToPage(3);
        equal(table.container.querySelector('.row-select-checkbox').checked, true);
        table.search('ada');
        equal(table.getSelectedRows(), [{ name: 'Zara' }]);
        equal(table.container.querySelector('.row-select-checkbox').checked, false);
        table.updateRow(0, { name: 'Zara Jones' }).removeRow(1).search('');
        equal(exported(table, { selectedOnly: true }), [{ name: 'Zara Jones' }]);
        table.clearSelection();
        equal(exported(table, { selectedOnly: true }), []);
    } finally {
        table.destroy();
    }
});

test('Repeated references can be selected independently and unpaginated exports include every visible row', () => {
    const repeated = { name: 'Same' };
    const table = grid({ pagination: false, pageSize: 1, data: [repeated, repeated], multiSelect: true });
    try {
        table.selectRow(1, true).removeRow(0);
        equal(table.getSelectedRows(), [repeated]);
        equal(table.selectedRows.has(0), true);
        table.addRow({ name: 'Other' });
        equal(exported(table, { visibleOnly: true }), [repeated, { name: 'Other' }]);
    } finally {
        table.destroy();
    }
});

test('CSV preserves headers and falsy values, and print output encodes ordinary text', () => {
    const table = grid({
        data: [{ count: 0, active: false }],
        columns: [{ key: 'count', title: 'Count, total' }, { key: 'active', title: 'Active & approved' }]
    });
    const open = window.open;
    try {
        let csv;
        table.downloadFile = content => { csv = content; };
        table.exportData('csv');
        equal(csv, '"Count, total",Active & approved\n0,false');
        let html;
        let printCount = 0;
        window.open = () => {
            let onLoad;
            return {
                addEventListener: (event, handler) => { if (event === 'load') onLoad = handler; },
                print: () => { printCount++; },
                document: { open() {}, write: content => { html = content; }, close() { onLoad(); } }
            };
        };
        for (const format of ['print', 'pdf']) {
            table.exportData(format, { filename: 'Current & archived', pdfPageSize: 'A3', pdfOrientation: 'landscape' });
            equal(html.includes('<h1>Current &amp; archived</h1>'), true);
            equal(html.includes('<th scope="col">Active &amp; approved</th>'), true);
            equal(html.includes('<td>0</td>'), true);
            equal(html.includes('@page { size: A3 landscape'), format === 'pdf');
            equal(html.includes('<script>'), false);
        }
        equal(printCount, 2);
    } finally {
        window.open = open;
        table.destroy();
    }
});

test('Sortable headers provide native buttons, announce sort state, and retain focus', () => {
    const table = grid({
        data: [{ name: 'Zara', age: 10 }, { name: 'Ada', age: 20 }],
        columns: [...columns, { key: 'age', title: 'Age' }, { key: 'name', title: 'Fixed', sortable: false }]
    });
    try {
        const button = () => table.container.querySelector('.qmgrid-sort-button');
        equal([button().tagName, button().type, button().tabIndex], ['BUTTON', 'button', 0]);
        equal(table.container.querySelectorAll('.qmgrid-sort-button').length, 2);
        equal(table.container.querySelector('th[aria-sort]'), null);
        button().focus();
        button().click();
        equal(table.filteredData.map(row => row.name), ['Ada', 'Zara']);
        equal(document.activeElement === button(), true);
        equal(button().parentElement.getAttribute('aria-sort'), 'ascending');
        button().click();
        equal(button().parentElement.getAttribute('aria-sort'), 'descending');
        table.container.querySelectorAll('.qmgrid-sort-button')[1].click();
        equal(button().parentElement.hasAttribute('aria-sort'), false);
        equal(table.container.querySelectorAll('th[aria-sort]').length, 1);
    } finally {
        table.destroy();
    }
});

test('Pagination restores focus and keeps custom page sizes synchronized', () => {
    const table = grid({ pageSize: 2, data: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] });
    try {
        const size = table.container.querySelector('.page-size-select');
        const next = table.container.querySelector('.next-page');
        equal(size.value, '2');
        next.focus();
        next.click();
        const current = table.container.querySelector('.page-number[aria-current="page"]');
        equal([current.textContent, current === document.activeElement], ['2', true]);
        table.removeRow(2);
        equal(table.container.querySelector('.page-number[aria-current="page"]').textContent, '1');
        table.setPageSize(7).setPageSize(NaN);
        equal([size.value, table.config.pageSize], ['7', 7]);
        size.value = '2';
        size.dispatchEvent(new Event('change'));
        equal(table.config.pageSize, 2);
    } finally {
        table.destroy();
    }
});

test('Selection controls retain focus and radio groups are isolated per grid', () => {
    const first = grid({ selectable: true, data: [{ name: 'A' }] });
    const second = grid({ selectable: true, data: [{ name: 'B' }] });
    try {
        const radio = table => table.container.querySelector('input[type="radio"]');
        radio(first).focus();
        radio(first).click();
        equal(document.activeElement === radio(first), true);
        radio(second).click();
        equal([radio(first).checked, radio(second).checked], [true, true]);
    } finally {
        first.destroy();
        second.destroy();
    }
});

test('Export disclosure supports nested icon clicks, Escape, focus departure, and activation', () => {
    const table = grid();
    try {
        const trigger = table.container.querySelector('.export-btn');
        const menu = table.container.querySelector('.export-menu');
        const first = menu.querySelector('.export-option');
        equal([trigger.type, trigger.getAttribute('aria-controls'), menu.hidden], ['button', menu.id, true]);
        trigger.querySelector('path').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        equal([trigger.getAttribute('aria-expanded'), menu.hidden], ['true', false]);
        first.focus();
        equal(document.activeElement === first, true);
        first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        equal([trigger.getAttribute('aria-expanded'), menu.hidden, document.activeElement === trigger], ['false', true, true]);
        trigger.click();
        first.focus();
        table.container.querySelector('.search-input').focus();
        equal(menu.hidden, true);
        trigger.click();
        let format;
        table.on('export', event => { format = event.format; });
        table.downloadFile = () => {};
        first.click();
        equal([format, menu.hidden, document.activeElement === trigger], ['csv', true, true]);
    } finally {
        table.destroy();
    }
});

test('Blocked print windows announce failure and do not emit export success', () => {
    const table = grid();
    const open = window.open;
    try {
        window.open = () => null;
        const events = [];
        table.on('exportError', ({ format, error }) => events.push([format, error instanceof Error]));
        table.on('export', ({ format }) => events.push(format));
        const trigger = table.container.querySelector('.export-btn');
        trigger.click();
        table.container.querySelector('[data-format="pdf"]').click();
        const alert = table.container.querySelector('[role="alert"]');
        equal(alert.textContent.includes('Allow popups'), true);
        equal(document.activeElement === trigger, true);
        table.exportData('print');
        equal(events, [['pdf', true], ['print', true]]);
        table.downloadFile = () => {};
        table.exportData('csv');
        equal(alert.textContent, '');
        equal(events.at(-1), 'csv');
    } finally {
        window.open = open;
        table.destroy();
    }
});

test('CSV spreadsheet mode protects text while raw mode preserves exact fields', () => {
    const table = grid({
        data: [{ name: '+ notes', amount: -5 }, { name: 'two; "lines"\rnext', amount: 0 }],
        columns: [{ key: 'name', title: '- label' }, { key: 'amount', title: 'Amount' }]
    });
    try {
        let content;
        table.downloadFile = value => { content = value; };
        table.exportData('csv', { csvSeparator: ';' });
        equal(content, `'- label;Amount\n'+ notes;-5\n"two; ""lines""\rnext";0`);
        table.exportData('csv', { csvSeparator: ';', csvMode: 'raw' });
        equal(content, `- label;Amount\n+ notes;-5\n"two; ""lines""\rnext";0`);
    } finally {
        table.destroy();
    }
});

test('Excel exports valid XML with typed cells, a matching extension, and normalized sheet names', () => {
    const table = grid({
        data: [{ name: '+ Notes & labels', amount: 0, active: false, date: '2026-01-05' }],
        columns: [...columns, { key: 'amount', title: 'Amount' }, { key: 'active', title: 'Active' },
            { key: 'date', title: 'Date', type: 'date' }]
    });
    try {
        let download;
        table.downloadFile = (...args) => { download = args; };
        table.exportData('excel', { filename: 'records', excelSheetName: 'Sales / Europe', dateFormat: 'DD/MM/YYYY' });
        equal(download.slice(1), ['records.xml', 'application/xml;charset=utf-8']);
        const xml = new DOMParser().parseFromString(download[0], 'application/xml');
        equal(xml.querySelector('parsererror'), null);
        const ns = 'urn:schemas-microsoft-com:office:spreadsheet';
        equal(xml.getElementsByTagNameNS(ns, 'Worksheet')[0].getAttributeNS(ns, 'Name'), 'Sales _ Europe');
        equal(Array.from(xml.getElementsByTagNameNS(ns, 'Data')).slice(4).map(cell =>
            [cell.getAttributeNS(ns, 'Type'), cell.textContent]),
        [['String', '+ Notes & labels'], ['Number', '0'], ['Boolean', '0'], ['String', '05/01/2026']]);
    } finally {
        table.destroy();
    }
});

test('A later server search replaces an active request and ignores its late response', async () => {
    const requests = [];
    window.fetch = (url, options) => new Promise(resolve => {
        requests.push({ url: new URL(url), options, resolve });
    });
    const table = grid({ serverSide: true, ajax: { url: 'data?tenant=sample#path' } });
    try {
        const loaded = nextPage(table, () => table.search('Ada'));
        equal(requests.length, 2);
        equal(requests[0].options.signal.aborted, true);
        equal(requests[1].options.method, 'GET');
        equal(requests[1].url.searchParams.get('tenant'), 'sample');
        equal(requests[1].url.searchParams.get('search'), 'ada');
        equal(requests[1].url.searchParams.get('page'), '1');
        requests[1].resolve(reply({ data: [{ name: 'Ada' }], total: 1, draw: '2' }));
        await loaded;
        requests[0].resolve(reply({ data: [{ name: 'Old' }], total: 1 }));
        await wait(0);
        equal(table.filteredData, [{ name: 'Ada' }]);
        equal(table.isLoading, false);
    } finally {
        table.destroy();
    }
});

test('Server selections and visible exports use the loaded second page', async () => {
    window.fetch = async url => {
        const page = new URL(url).searchParams.get('page');
        const name = page === '2' ? 'Second' : 'First';
        return reply({ items: { results: [{ name }], count: 2 } });
    };
    const table = grid({
        serverSide: true,
        ajax: { url: 'data' },
        serverResponse: { data: 'items.results', totalRecords: 'items.count' },
        selectable: true,
        multiSelect: true,
        pageSize: 1
    });
    try {
        await nextPage(table);
        await nextPage(table, () => table.goToPage(2));
        table.container.querySelector('.row-select-checkbox').click();
        equal(table.selectedRows.has(1), true);
        equal(table.getSelectedRows(), [{ name: 'Second' }]);
        equal(exported(table, { selectedOnly: true }), [{ name: 'Second' }]);
        equal(exported(table, { visibleOnly: true }), [{ name: 'Second' }]);
        table.clearSelection().selectAll(true);
        equal(table.getSelectedRows(), [{ name: 'Second' }]);
        await nextPage(table, () => table.goToPage(1));
        equal(table.getSelectedRows(), []);
    } finally {
        table.destroy();
    }
});

test('Refresh waits for retries and a timeout reports an error', async () => {
    let attempts = 0;
    let message;
    window.fetch = (url, { signal }) => {
        attempts++;
        if (attempts === 1) return Promise.resolve(reply({ data: [], total: 0 }));
        return new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
        });
    };
    const table = grid({
        serverSide: true,
        ajax: { url: 'data', timeout: 20, retryAttempts: 1, retryDelay: 5, error: error => { message = error.message; } }
    });
    try {
        await nextPage(table);
        await table.refresh();
        equal(attempts, 3);
        equal(message, 'Server request timed out');
        equal(table.isLoading, false);
    } finally {
        table.destroy();
    }
});

test('Destroy settles an in-flight refresh and cancels scheduled retries', async () => {
    let attempts = 0;
    let shouldFail = false;
    let lastSignal;
    window.fetch = (url, { signal }) => {
        lastSignal = signal;
        attempts++;
        if (attempts === 1) return Promise.resolve(reply({ data: [], total: 0 }));
        if (shouldFail) return Promise.reject(new Error('Network unavailable'));
        return new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
        });
    };
    const options = { serverSide: true, ajax: { url: 'data', retryAttempts: 1, retryDelay: 30 } };
    const table = grid(options);
    await nextPage(table);
    const pending = table.refresh();
    table.destroy();
    await pending;
    equal(lastSignal.aborted, true);

    shouldFail = true;
    const retrying = grid(options);
    await wait(5);
    retrying.destroy();
    await wait(50);
    equal(attempts, 3);
});

(async () => {
    const originalFetch = window.fetch;
    const results = [];
    for (const { name, run } of cases) {
        try {
            await run();
            results.push({ name });
        } catch (error) {
            results.push({ name, error: error.stack });
        } finally {
            window.fetch = originalFetch;
        }
    }
    document.querySelector('#results').textContent = encodeURIComponent(JSON.stringify(results));
})();
