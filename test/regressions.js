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
        window.open = () => ({ document: { write: content => { html = content; }, close() {} } });
        for (const format of ['print', 'pdf']) {
            table.exportData(format, { filename: 'Current & archived' });
            equal(html.includes('<h1>Current &amp; archived</h1>'), true);
            equal(html.includes('<th>Active &amp; approved</th>'), true);
            equal(html.includes('<td>0</td>'), true);
        }
    } finally {
        window.open = open;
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
