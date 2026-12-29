import QMGrid, { QMGrid as NamedGrid, type ExportOptions, type QMGridConfig } from 'qmgrid';

const config: QMGridConfig = {
    columns: [{ key: 'name', title: 'Name', render: () => document.createTextNode('Ada') }],
    searchable: true
};
const options: ExportOptions = { columnIndices: [0], csvMode: 'raw' };
const grid: NamedGrid = new QMGrid(document.body, config);
grid.showLoading().setData([{ name: 'Ada' }]).hideLoading();
grid.showMessage('Ready').exportData('csv', options);
new window.QMGrid(document.body, config);
