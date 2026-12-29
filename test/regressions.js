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

test('Export dialog applies the column, current-page and filename choices', () => {
    const table = grid({ data: [{ name: 'Ada', age: 20 }, { name: 'Bea', age: 22 }],
        columns: [...columns, { key: 'age', title: 'Age' }], pageSize: 1 });
    try {
        table.goToPage(2);
        const trigger = table.container.querySelector('.export-btn');
        trigger.querySelector('path').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const modal = table.container.querySelector('dialog.qmgrid-export-dialog');
        equal([modal.open, trigger.getAttribute('aria-haspopup'), document.activeElement.dataset.format], [true, 'dialog', 'csv']);
        modal.querySelector('.qmgrid-export-toggle-columns').click();
        equal(modal.querySelector('.qmgrid-dialog-primary').disabled, true);
        modal.querySelector('[data-column][value="1"]').click();
        modal.querySelector('[data-scope="page"]').click();
        equal(modal.querySelector('.qmgrid-export-summary').textContent, '1 row × 1 column');
        table.config.columns.reverse();
        table.render();
        equal(modal.querySelector('[data-column]:checked').value, '0');
        modal.querySelector('.qmgrid-export-filename').value = 'ages.csv';
        let exportFile;
        table.downloadFile = (...args) => { exportFile = args; };
        modal.querySelector('.qmgrid-dialog-primary').click();
        equal(exportFile.slice(0, 2), ['Age\n22', 'ages.csv']);
        equal([modal.open, document.activeElement === trigger], [false, true]);
    } finally {
        table.destroy();
    }
});

test('Export settings respect selected-row defaults and report Excel’s actual extension', () => {
    const table = grid({ selectable: true, data: [{ name: 'Ada' }, { name: 'Bea' }],
        exportOptions: { selectedOnly: true, filename: 'People' } });
    try {
        table.openExportDialog();
        const modal = table.container.querySelector('.qmgrid-export-dialog');
        equal(modal.querySelector('[data-scope="selected"]').checked, true);
        equal(modal.querySelector('.qmgrid-dialog-primary').disabled, true);
        table.selectRow(1, true);
        equal(modal.querySelector('.qmgrid-export-summary').textContent, '1 row × 1 column');
        modal.querySelector('[data-format="excel"]').click();
        equal(modal.querySelector('.qmgrid-export-extension').textContent, '.xml');
        modal.querySelector('.qmgrid-dialog-secondary').click();
        equal(modal.open, false);
    } finally {
        table.destroy();
    }
});

test('A blocked print window opens an error dialog and does not emit export success', () => {
    const table = grid({ data: [{ name: 'Ada' }] });
    const open = window.open;
    try {
        window.open = () => null;
        const events = [];
        table.on('exportError', ({ format, error }) => events.push([format, error instanceof Error]));
        table.on('export', ({ format }) => events.push(format));
        const trigger = table.container.querySelector('.export-btn');
        trigger.click();
        const settings = table.container.querySelector('.qmgrid-export-dialog');
        settings.querySelector('[data-format="pdf"]').click();
        settings.querySelector('.qmgrid-dialog-primary').click();
        const alert = table.container.querySelector('dialog[role="alertdialog"]');
        equal([settings.open, alert.open, alert.textContent.includes('Allow popups')], [false, true, true]);
        alert.querySelector('.qmgrid-dialog-primary').click();
        equal([alert.open, document.activeElement === trigger], [false, true]);
        equal(events, [['pdf', true]]);
    } finally {
        window.open = open;
        table.destroy();
    }
});

test('Notices use text content, can be reused, and are removed on destroy', () => {
    const table = grid({ errorDialogs: false });
    try {
        table.exportData('unsupported');
        equal(table.container.querySelector('.qmgrid-message-dialog'), null);
        table.showMessage('A < B', { title: 'Notice', type: 'success', buttonLabel: 'Done' });
        const dialog = table.container.querySelector('.qmgrid-message-dialog');
        equal([dialog.open, dialog.dataset.type, dialog.querySelector('.qmgrid-dialog-body').textContent], [true, 'success', 'A < B']);
        equal(dialog.querySelector('.qmgrid-dialog-body').childElementCount, 0);
        equal(document.activeElement.textContent, 'Done');
        table.showMessage('Another message');
        equal(table.container.querySelectorAll('.qmgrid-message-dialog').length, 1);
        table.destroy();
        equal([dialog.open, dialog.isConnected], [false, false]);
    } finally {
        if (table.container) table.destroy();
    }
});

test('Dark-theme controls share the same accent, and selection overrides striping', () => {
    const table = grid({
        theme: 'dark', selectable: true, multiSelect: true, striped: true,
        data: [{ name: 'Ada' }, { name: 'Bea' }]
    });
    try {
        table.selectRow(1, true).openExportDialog();
        const selected = table.container.querySelector('.qmgrid-row.selected');
        const ordinary = table.container.querySelector('.qmgrid-row:not(.selected)');
        const trigger = table.container.querySelector('.export-btn');
        const primary = table.container.querySelector('.qmgrid-export-dialog .qmgrid-dialog-primary');
        equal(getComputedStyle(primary).backgroundColor, getComputedStyle(trigger).backgroundColor);
        equal(getComputedStyle(selected).backgroundColor !== getComputedStyle(ordinary).backgroundColor, true);
        equal(getComputedStyle(selected.firstElementChild).boxShadow !== 'none', true);
    } finally {
        table.destroy();
    }
});

test('Empty and loading cues follow grid state', () => {
    const table = grid();
    try {
        const empty = table.container.querySelector('.qmgrid-empty');
        const loading = table.container.querySelector('.qmgrid-loading');
        equal([empty.hidden, loading.hidden], [false, true]);
        table.showLoading();
        equal([loading.hidden, table.container.querySelector('table').getAttribute('aria-busy')], [false, 'true']);
        table.hideLoading().setData([{ name: 'Ada' }]);
        equal([empty.hidden, loading.hidden], [true, true]);
    } finally {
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
        table.openExportDialog();
        const dialog = table.container.querySelector('.qmgrid-export-dialog');
        equal(dialog.querySelector('[data-scope="all"]').parentElement.querySelector('strong').textContent, 'Loaded rows');
        equal(dialog.querySelector('[data-scope="page"]').parentElement.hidden, true);
        dialog.close();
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
        equal(table.container.querySelector('.qmgrid-message-dialog[open] h2').textContent, 'Could not load table data');
    } finally {
        table.destroy();
    }
});

test('Refresh recovers to the last server page when results shrink', async () => {
    const first = [{ name: 'One' }, { name: 'Two' }];
    const originalLast = [{ name: 'Seven' }, { name: 'Eight' }];
    const recovered = [{ name: 'Three' }];
    const requests = [];
    let shrinking = false;
    let finishCorrection;
    window.fetch = (url, options) => {
        const params = JSON.parse(options.body);
        requests.push(params);
        if (!shrinking) {
            const data = params.page === 4 ? originalLast : first;
            return Promise.resolve(reply({ data, total: 8, draw: params.draw }));
        }
        if (params.page === 4) return Promise.resolve(reply({ data: [], total: 3, draw: params.draw }));
        return new Promise(resolve => {
            finishCorrection = () => resolve(reply({ data: recovered, total: 3, draw: params.draw }));
        });
    };
    const table = grid({
        serverSide: true, pageSize: 2, selectable: true,
        ajax: { url: 'data', method: 'POST', data: params => ({ ...params, filter: 'sample' }) }
    });
    try {
        await nextPage(table);
        await nextPage(table, () => table.goToPage(4));
        shrinking = true;
        const events = [];
        table.on('serverRequestStart', payload => events.push(['start', payload]));
        table.on('serverDataLoaded', ({ page }) => events.push(['loaded', page]));
        table.on('serverRequestEnd', ({ page }) => events.push(['end', page]));
        table.on('pageChange', ({ page }) => events.push(['page', page]));
        let settled = false;
        const refresh = table.refresh().then(() => { settled = true; });
        await wait(0);
        equal(requests.map(({ page, filter }) => [page, filter]), [[1, 'sample'], [4, 'sample'], [4, 'sample'], [2, 'sample']]);
        equal(requests[2].draw !== requests[3].draw, true);
        equal([settled, table.isLoading, table.currentPage, table.filteredData], [false, true, 4, originalLast]);
        finishCorrection();
        await refresh;
        equal([table.currentPage, table.totalRecords, table.filteredData], [2, 3, recovered]);
        equal(events.map(([event, payload]) => [event, typeof payload === 'number' ? payload : payload.page]),
            [['start', 4], ['loaded', 2], ['page', 2], ['end', 2]]);
        equal(table.container.querySelector('[aria-current="page"]').dataset.page, '2');
        equal(table.container.querySelector('.qmgrid-info').textContent, 'Showing 3 to 3 of 3 entries');
        table.container.querySelector('.row-select-checkbox').click();
        equal(table.getSelectedRows(), recovered);
    } finally {
        table.destroy();
    }
});

test('An empty server result returns to page one without repeating the request', async () => {
    const requests = [];
    let emptied = false;
    window.fetch = async url => {
        const page = Number(new URL(url).searchParams.get('page'));
        requests.push(page);
        return reply(emptied ? { data: [], total: 0 } : { data: [{ name: 'Row ' + page }], total: 3 });
    };
    const table = grid({ serverSide: true, pageSize: 1, ajax: { url: 'data' } });
    try {
        await nextPage(table);
        await nextPage(table, () => table.goToPage(3));
        emptied = true;
        await table.refresh();
        equal(requests, [1, 3, 3]);
        equal([table.currentPage, table.totalRecords, table.filteredData], [1, 0, []]);
        equal(table.container.querySelector('.qmgrid-empty').hidden, false);
        equal(Array.from(table.container.querySelectorAll('.page-btn')).every(button => button.disabled), true);
    } finally {
        table.destroy();
    }
});

test('A response with an omitted total does not move the loaded page', async () => {
    const requests = [];
    window.fetch = async url => {
        const page = Number(new URL(url).searchParams.get('page'));
        requests.push(page);
        return reply(page === 1 ? { data: [{ name: 'First' }], total: 2 } : { data: [{ name: 'Second' }] });
    };
    const table = grid({ serverSide: true, pageSize: 1, ajax: { url: 'data' } });
    try {
        await nextPage(table);
        await nextPage(table, () => table.goToPage(2));
        equal(requests, [1, 2]);
        equal([table.currentPage, table.totalRecords, table.filteredData], [2, 2, [{ name: 'Second' }]]);
    } finally {
        table.destroy();
    }
});

test('A superseded corrective request cannot replace a newer search result', async () => {
    let shrinking = false;
    let correction;
    window.fetch = async (url, options) => {
        const query = new URL(url).searchParams;
        const page = Number(query.get('page'));
        if (query.get('search')) return reply({ data: [{ name: 'Match' }], total: 1 });
        if (!shrinking) return reply({ data: [{ name: 'Loaded' }], total: 3 });
        if (page === 3) return reply({ data: [], total: 2 });
        return new Promise(resolve => { correction = { resolve, signal: options.signal }; });
    };
    const table = grid({ serverSide: true, pageSize: 1, ajax: { url: 'data' } });
    try {
        await nextPage(table);
        await nextPage(table, () => table.goToPage(3));
        shrinking = true;
        const refresh = table.refresh();
        await wait(0);
        equal(Boolean(correction), true);
        await nextPage(table, () => table.search('Match'));
        equal(correction.signal.aborted, true);
        correction.resolve(reply({ data: [{ name: 'Stale result' }], total: 2 }));
        await refresh;
        equal([table.currentPage, table.totalRecords, table.filteredData], [1, 1, [{ name: 'Match' }]]);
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
