/**
 * QMGrid - A lightweight, feature-rich data table library
 * 
 * @fileoverview QMGrid is a comprehensive data table solution built with vanilla JavaScript.
 * It provides advanced features including sorting, filtering, pagination, row selection,
 * comprehensive export functionality (CSV, Excel, PDF, Print), and native server-side processing
 * support with zero dependencies.
 * 
 * @version 0.2.0
 * @author Qwabhina McFynn
 * @license MIT
 * @since 1.0.0
 * 
 * @example
 * // Basic usage
 * const grid = new QMGrid('#my-table', {
 *     data: myData,
 *     columns: [
 *         { key: 'name', title: 'Name' },
 *         { key: 'email', title: 'Email' }
 *     ]
 * });
 * 
 * @example
 * // Server-side processing
 * const grid = new QMGrid('#server-table', {
 *     columns: myColumns,
 *     serverSide: true,
 *     ajax: {
 *         url: '/api/data',
 *         method: 'POST'
 *     }
 * });
 * 
 * @example
 * // Advanced usage with export
 * const grid = new QMGrid('#advanced-table', {
 *     data: myData,
 *     columns: myColumns,
 *     exportable: true,
 *     selectable: true,
 *     searchable: true
 * });
 */

/**
 * Default configuration constants for QMGrid
 * @namespace
 * @readonly
 */
const DEFAULTS = {
    /** @type {number} Default number of rows per page */
    PAGE_SIZE: 10,
    /** @type {number} Search debounce delay in milliseconds */
    SEARCH_DEBOUNCE_DELAY: 300,
    /** @type {number} Number of pages around current page in pagination */
    PAGINATION_DELTA: 2,
    /** @type {number} Maximum visible page numbers in pagination */
    MAX_VISIBLE_PAGES: 7,
    /** @type {number} Server request timeout in milliseconds */
    SERVER_TIMEOUT: 30000,
    /** @type {number} Maximum retry attempts for failed requests */
    MAX_RETRY_ATTEMPTS: 3,
    /** @type {number} Retry delay in milliseconds */
    RETRY_DELAY: 1000
};

/**
 * CSS class names used throughout QMGrid
 * @namespace
 * @readonly
 */
const CSS_CLASSES = {
    /** @type {string} Main container class */
    CONTAINER: 'qmgrid-container',
    /** @type {string} Table element class */
    TABLE: 'qmgrid-table',
    /** @type {string} Table header class */
    HEADER: 'qmgrid-head',
    /** @type {string} Table body class */
    BODY: 'qmgrid-body',
    /** @type {string} Table row class */
    ROW: 'qmgrid-row',
    /** @type {string} Table cell class */
    CELL: 'qmgrid-cell',
    /** @type {string} Sortable column class */
    SORTABLE: 'sortable',
    /** @type {string} Selected row class */
    SELECTED: 'selected',
    /** @type {string} Loading overlay class */
    LOADING: 'qmgrid-loading',
    /** @type {string} Empty state class */
    EMPTY: 'qmgrid-empty'
};

/**
 * Event names emitted by QMGrid
 * @namespace
 * @readonly
 */
const EVENTS = {
    /** @type {string} Fired when search is performed */
    SEARCH: 'search',
    /** @type {string} Fired when column is sorted */
    SORT: 'sort',
    /** @type {string} Fired when page is changed */
    PAGE_CHANGE: 'pageChange',
    /** @type {string} Fired when row is selected/deselected */
    ROW_SELECT: 'rowSelect',
    /** @type {string} Fired when data is changed */
    DATA_CHANGE: 'dataChange',
    /** @type {string} Fired when row is added */
    ROW_ADD: 'rowAdd',
    /** @type {string} Fired when row is removed */
    ROW_REMOVE: 'rowRemove',
    /** @type {string} Fired when row is updated */
    ROW_UPDATE: 'rowUpdate',
    /** @type {string} Fired when data is exported */
    EXPORT: 'export',
    /** @type {string} Fired when a file or print export cannot be started */
    EXPORT_ERROR: 'exportError',
    /** @type {string} Fired when server request starts */
    SERVER_REQUEST_START: 'serverRequestStart',
    /** @type {string} Fired when server request completes */
    SERVER_REQUEST_END: 'serverRequestEnd',
    /** @type {string} Fired when server request fails */
    SERVER_ERROR: 'serverError',
    /** @type {string} Fired when server data is loaded */
    SERVER_DATA_LOADED: 'serverDataLoaded'
};

/**
 * Supported export formats
 * @namespace
 * @readonly
 */
const EXPORT_FORMATS = {
    /** @type {string} Comma-separated values format */
    CSV: 'csv',
    /** @type {string} Microsoft Excel format */
    EXCEL: 'excel',
    /** @type {string} Portable Document Format */
    PDF: 'pdf',
    /** @type {string} Browser print format */
    PRINT: 'print'
};

const EXPORT_EXTENSIONS = { csv: '.csv', excel: '.xml', pdf: '.pdf', print: '' };

/**
 * QMGrid - Advanced Data Table Component
 * 
 * @class QMGrid
 * @classdesc A comprehensive data table solution with advanced features including
 * sorting, filtering, pagination, row selection, export functionality, and native
 * server-side processing support. Built with vanilla JavaScript and zero dependencies.
 * 
 * @author Qwabhina McFynn
 * @since 1.0.0
 */
let nextGridId = 0;

class QMGrid {
    /**
     * Create a new QMGrid instance
     * 
     * @constructor
     * @param {string|HTMLElement} selector - CSS selector string or DOM element to contain the grid
     * @param {QMGridConfig} [options={}] - Configuration options for the grid
     * 
     * @throws {Error} When selector is invalid or container element not found
     * @throws {Error} When options is not an object
     * @throws {Error} When columns is not an array
     * @throws {Error} When data is not an array
     * 
     * @example
     * // Basic initialization
     * const grid = new QMGrid('#my-grid', {
     *     data: [
     *         { id: 1, name: 'John', email: 'john@example.com' },
     *         { id: 2, name: 'Jane', email: 'jane@example.com' }
     *     ],
     *     columns: [
     *         { key: 'id', title: 'ID' },
     *         { key: 'name', title: 'Name' },
     *         { key: 'email', title: 'Email' }
     *     ]
     * });
     * 
     * @example
     * // Advanced initialization with all features
     * const grid = new QMGrid('#advanced-grid', {
     *     data: myData,
     *     columns: myColumns,
     *     pagination: true,
     *     pageSize: 25,
     *     sortable: true,
     *     searchable: true,
     *     selectable: true,
     *     multiSelect: true,
     *     exportable: true,
     *     exportOptions: {
     *         filename: 'my-export',
     *         dateFormat: 'MM/DD/YYYY'
     *     }
     * });
     * 
     * @example
     * // Advanced initialization with server-side processing
     * const grid = new QMGrid('#server-grid', {
     *     columns: myColumns,
     *     serverSide: true,
     *     ajax: {
     *         url: '/api/data',
     *         method: 'POST',
     *         headers: { 'Authorization': 'Bearer token' },
     *         data: function(params) {
     *             return {
     *                 page: params.page,
     *                 size: params.pageSize,
     *                 search: params.search,
     *                 sort: params.sortBy,
     *                 direction: params.sortDir
     *             };
     *         }
     *     },
     *     serverResponse: {
     *         data: 'items',
     *         totalRecords: 'totalCount',
     *         error: 'errorMessage'
     *     }
     * });
     * 
     * @since 1.0.0
     */
    constructor(selector, options = {}) {
        // Input validation
        if (!selector) {
            throw new Error('Selector is required');
        }
        
        this.container = typeof selector === 'string' ? document.querySelector(selector) : selector;
        if (!this.container) {
            throw new Error(`Container element not found: ${selector}`);
        }
        
        // Default configuration
        this.config = {
            data: [],
            columns: [],
            pagination: true,
            pageSize: DEFAULTS.PAGE_SIZE,
            sortable: true,
            searchable: true,
            selectable: false,
            multiSelect: false,
            responsive: true,
            striped: true,
            bordered: true,
            hover: true,
            emptyMessage: 'No data available',
            exportable: true,
            errorDialogs: true,
            theme: 'light', // 'light' or 'dark'
            // Server-side processing configuration
            serverSide: false,
            ajax: {
                url: null,
                method: 'GET',
                headers: {},
                timeout: DEFAULTS.SERVER_TIMEOUT,
                retryAttempts: DEFAULTS.MAX_RETRY_ATTEMPTS,
                retryDelay: DEFAULTS.RETRY_DELAY,
                data: null, // Function to transform request parameters
                beforeSend: null, // Function called before request
                complete: null, // Function called after request (success or error)
                error: null // Function called on request error
            },
            serverResponse: {
                data: 'data', // Path to data array in response
                totalRecords: 'total', // Path to total records count
                error: 'error', // Path to error message
                draw: 'draw' // Path to request identifier (optional)
            },
            exportOptions: {
                filename: 'qmgrid-export',
                includeHeaders: true,
                selectedOnly: false,
                visibleOnly: false,
                dateFormat: 'YYYY-MM-DD',
                csvSeparator: ',',
                csvMode: 'spreadsheet',
                pdfOrientation: 'portrait', // 'portrait' or 'landscape'
                pdfPageSize: 'A4', // 'A4', 'A3', 'letter', etc.
                excelSheetName: 'Data'
            },
            language: {
                search: 'Search:',
                lengthMenu: 'Show _MENU_ entries',
                info: 'Showing _START_ to _END_ of _TOTAL_ entries',
                infoEmpty: 'Showing 0 to 0 of 0 entries',
                infoFiltered: '(filtered from _MAX_ total entries)',
                paginate: {
                    first: 'First',
                    previous: 'Previous',
                    next: 'Next',
                    last: 'Last'
                },
                export: {
                    csv: 'CSV',
                    excel: 'Excel',
                    pdf: 'PDF',
                    print: 'Print',
                    error: 'Export failed'
                }
            }
        };
        const defaults = this.config;
        this.config = {
            ...defaults,
            ...options,
            ajax: { ...defaults.ajax, ...options.ajax },
            serverResponse: { ...defaults.serverResponse, ...options.serverResponse },
            exportOptions: { ...defaults.exportOptions, ...options.exportOptions },
            language: {
                ...defaults.language,
                ...options.language,
                paginate: { ...defaults.language.paginate, ...(options.language && options.language.paginate) },
                export: { ...defaults.language.export, ...(options.language && options.language.export) }
            }
        };
        if (!Number.isSafeInteger(this.config.pageSize) || this.config.pageSize < 1) {
            this.config.pageSize = DEFAULTS.PAGE_SIZE;
        }

        // Internal state
        this.instanceId = ++nextGridId;
        this.currentPage = 1;
        this.sortColumn = null;
        this.sortDirection = 'asc';
        this.searchTerm = '';
        this.selectedRows = new Set();
        this.selectedDataIndices = new Set();
        this.filteredDataIndices = [];
        this.filteredData = [];
        this.originalData = [];
        this.searchTimeout = null;
        this.eventListeners = new Map();
        this.events = {};
        
        // Server-side state
        this.totalRecords = 0;
        this.isLoading = false;
        this.currentRequest = null;
        this.requestId = 0;
        this.serverPageOffset = 0;

        this.init();
    }

    init() {
        // Validate server-side configuration
        if (this.config.serverSide) {
            if (!this.config.ajax.url) {
                throw new Error('Server-side processing enabled but no URL provided in ajax.url');
            }
            // For server-side, we don't initialize with data
            this.originalData = [];
            this.filteredData = [];
            this.totalRecords = 0;
        } else {
            // Client-side initialization
            this.originalData = [...this.config.data];
            this.applyFilters();
        }
        
        this.createStructure();
        
        if (this.config.serverSide) {
            // Load initial server data
            this.loadServerData();
        } else {
            this.render();
        }
        
        this.attachEvents();
    }

    createStructure() {
        this.resetDialogs();
        this.container.className = CSS_CLASSES.CONTAINER;
        
        // Initialize theme
        this.setTheme(this.config.theme);
        
        this.container.innerHTML = `
            <div class="qmgrid-header">
                <div class="qmgrid-controls">
                    <div class="qmgrid-length">
                        <label>
                            ${this.escapeHtml(this.config.language.lengthMenu).replace('_MENU_', () => `
                                <select class="page-size-select">
                                    <option value="5">5</option>
                                    <option value="10">10</option>
                                    <option value="25">25</option>
                                    <option value="50">50</option>
                                    <option value="100">100</option>
                                </select>
                            `)}
                        </label>
                    </div>
                    ${this.config.searchable ? `
                        <div class="qmgrid-search">
                            <label>
                                ${this.escapeHtml(this.config.language.search)}
                                <input type="search" class="search-input" placeholder="Search..." 
                                       aria-label="Search table data" autocomplete="off">
                            </label>
                        </div>
                    ` : ''}
                    ${this.config.exportable ? `
                        <div class="qmgrid-export">
                            <button type="button" class="export-btn" aria-haspopup="dialog">
                                <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/>
                                </svg>
                                Export
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>
            <div class="qmgrid-wrapper">
                <table class="qmgrid-table ${this.getTableClasses()}" aria-label="Data table">
                    <thead class="qmgrid-head" role="rowgroup"></thead>
                    <tbody class="qmgrid-body" role="rowgroup"></tbody>
                </table>
                <div class="qmgrid-loading" hidden role="status" aria-live="polite">
                    <div class="loading-spinner" aria-hidden="true"></div>
                    <span>Loading...</span>
                </div>
                <div class="qmgrid-empty" hidden role="status" aria-live="polite">
                    ${this.escapeHtml(this.config.emptyMessage)}
                </div>
            </div>
            ${this.config.pagination ? `
                <div class="qmgrid-footer">
                    <div class="qmgrid-info" role="status"></div>
                    <nav class="qmgrid-pagination" aria-label="Pagination">
                        <button type="button" class="page-btn first-page" data-grid-focus="page-first" aria-label="${this.escapeHtml(this.config.language.paginate.first)}" title="${this.escapeHtml(this.config.language.paginate.first)}">&laquo;</button>
                        <button type="button" class="page-btn prev-page" data-grid-focus="page-prev" aria-label="${this.escapeHtml(this.config.language.paginate.previous)}" title="${this.escapeHtml(this.config.language.paginate.previous)}">&lsaquo;</button>
                        <div class="page-numbers"></div>
                        <button type="button" class="page-btn next-page" data-grid-focus="page-next" aria-label="${this.escapeHtml(this.config.language.paginate.next)}" title="${this.escapeHtml(this.config.language.paginate.next)}">&rsaquo;</button>
                        <button type="button" class="page-btn last-page" data-grid-focus="page-last" aria-label="${this.escapeHtml(this.config.language.paginate.last)}" title="${this.escapeHtml(this.config.language.paginate.last)}">&raquo;</button>
                    </nav>
                </div>
            ` : ''}
        `;
        this.syncPageSizeControl();
    }

    getTableClasses() {
        const classes = [];
        if (this.config.striped) classes.push('table-striped');
        if (this.config.bordered) classes.push('table-bordered');
        if (this.config.hover) classes.push('table-hover');
        if (this.config.responsive) classes.push('table-responsive');
        return classes.join(' ');
    }

    /**
     * Set the theme for the grid
     * @param {string} theme - Theme name ('light' or 'dark')
     * @public
     */
    setTheme(theme) {
        if (theme !== 'light' && theme !== 'dark') {
            console.warn(`QMGrid: Invalid theme '${theme}'. Using 'light' theme.`);
            theme = 'light';
        }
        
        this.config.theme = theme;
        
        if (theme === 'dark') {
            this.container.classList.add('qmgrid-dark');
        } else {
            this.container.classList.remove('qmgrid-dark');
        }
    }

    /**
     * Get the current theme
     * @returns {string} Current theme ('light' or 'dark')
     * @public
     */
    getTheme() {
        return this.config.theme;
    }

    /**
     * Toggle between light and dark themes
     * @public
     */
    toggleTheme() {
        const newTheme = this.config.theme === 'light' ? 'dark' : 'light';
        this.setTheme(newTheme);
    }

    render() {
        const active = this.container.ownerDocument.activeElement;
        const focusKey = this.container.contains(active) && active.dataset.gridFocus;
        this.renderHeader();
        this.renderBody();
        if (this.config.pagination) {
            this.renderPagination();
            this.renderInfo();
        }
        if (focusKey && (!this.container.contains(active) || active.disabled)) {
            const replacement = Array.from(this.container.querySelectorAll('[data-grid-focus]'))
                .find(control => control.dataset.gridFocus === focusKey && !control.disabled);
            const fallback = focusKey.startsWith('page-')
                ? this.container.querySelector('[aria-current="page"]') || this.container.querySelector('.page-size-select')
                : null;
            if (replacement || fallback) (replacement || fallback).focus();
        }
        if (this.exportDialog && this.exportDialog.open) this.updateExportDialog();
    }

    renderHeader() {
        const thead = this.container.querySelector('.qmgrid-head');
        const headerRow = document.createElement('tr');

        if (this.config.selectable) {
            const selectAllCell = document.createElement('th');
            selectAllCell.className = 'select-column';
            if (this.config.multiSelect) {
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.className = 'select-all-checkbox';
                checkbox.dataset.gridFocus = 'select-all';
                checkbox.setAttribute('aria-label', 'Select all rows');
                checkbox.checked = this.selectedRows.size > 0 && this.selectedRows.size === this.filteredData.length;
                checkbox.indeterminate = this.selectedRows.size > 0 && !checkbox.checked;
                checkbox.disabled = this.filteredData.length === 0;
                selectAllCell.appendChild(checkbox);
            }
            headerRow.appendChild(selectAllCell);
        }

        const sortedColumn = this.config.columns.findIndex(column => column.key === this.sortColumn && column.sortable !== false);
        this.config.columns.forEach((column, index) => {
            const th = document.createElement('th');
            th.className = 'qmgrid-header-cell';
            th.scope = 'col';
            th.textContent = column.title;
            
            if (column.width) {
                th.style.width = column.width;
            }
            
            if (this.config.sortable && column.sortable !== false) {
                th.classList.add('sortable');
                th.dataset.column = column.key;
                const sorted = index === sortedColumn;
                if (sorted) {
                    th.setAttribute('aria-sort', this.sortDirection === 'asc' ? 'ascending' : 'descending');
                }
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'qmgrid-sort-button';
                button.dataset.gridFocus = `sort-${index}`;
                button.textContent = column.title;
                const indicator = document.createElement('span');
                indicator.className = 'sort-indicator';
                indicator.setAttribute('aria-hidden', 'true');
                indicator.textContent = '↕';
                if (sorted) indicator.textContent = this.sortDirection === 'asc' ? '▲' : '▼';
                button.appendChild(indicator);
                th.textContent = '';
                th.appendChild(button);
            }
            
            headerRow.appendChild(th);
        });

        thead.innerHTML = '';
        thead.appendChild(headerRow);
    }

    renderBody() {
        const tbody = this.container.querySelector('.qmgrid-body');
        const emptyDiv = this.container.querySelector('.qmgrid-empty');
        
        if (this.filteredData.length === 0) {
            tbody.innerHTML = '';
            emptyDiv.hidden = false;
            return;
        }

        emptyDiv.hidden = true;
        
        const pageData = this.getVisibleRows();
        const startIndex = this.config.serverSide ? this.serverPageOffset : this.getClientPageOffset();

        tbody.innerHTML = '';
        
        pageData.forEach((row, index) => {
            const tr = document.createElement('tr');
            tr.className = 'qmgrid-row';
            tr.dataset.index = startIndex + index;

            if (this.selectedRows.has(startIndex + index)) {
                tr.classList.add('selected');
            }

            if (this.config.selectable) {
                const selectCell = document.createElement('td');
                selectCell.className = 'select-column';
                const checkbox = document.createElement('input');
                checkbox.type = this.config.multiSelect ? 'checkbox' : 'radio';
                checkbox.name = this.config.multiSelect ? '' : `qmgrid-row-select-${this.instanceId}`;
                checkbox.className = 'row-select-checkbox';
                checkbox.dataset.gridFocus = `row-${startIndex + index}`;
                checkbox.setAttribute('aria-label', `Select row ${startIndex + index + 1}`);
                checkbox.checked = this.selectedRows.has(startIndex + index);
                selectCell.appendChild(checkbox);
                tr.appendChild(selectCell);
            }

            this.config.columns.forEach(column => {
                const td = document.createElement('td');
                td.className = 'qmgrid-cell';
                
                let cellValue = this.getCellValue(row, column.key);
                
                if (typeof column.render === 'function') {
                    this.renderCell(td, column, cellValue, row, startIndex + index);
                } else if (column.type === 'date' && cellValue) {
                    try {
                        cellValue = new Date(cellValue).toLocaleDateString();
                    } catch (error) {
                        console.warn('Invalid date value:', cellValue);
                        cellValue = String(cellValue);
                    }
                } else if (column.type === 'currency' && cellValue !== null && cellValue !== undefined) {
                    try {
                        const numValue = parseFloat(cellValue);
                        if (isNaN(numValue)) {
                            cellValue = String(cellValue);
                        } else {
                            cellValue = new Intl.NumberFormat('en-US', {
                                style: 'currency',
                                currency: 'GHS'
                            }).format(numValue);
                        }
                    } catch (error) {
                        console.warn('Invalid currency value:', cellValue);
                        cellValue = String(cellValue);
                    }
                }

                if (typeof column.render !== 'function') {
                    td.textContent = cellValue == null ? '' : cellValue;
                }
                
                if (column.className) {
                    td.className += ' ' + column.className;
                }

                tr.appendChild(td);
            });

            tbody.appendChild(tr);
        });
    }

    getClientPageOffset() {
        return this.config.pagination ? (this.currentPage - 1) * this.config.pageSize : 0;
    }

    getVisibleRows() {
        if (this.config.serverSide || !this.config.pagination) return this.filteredData;
        const start = this.getClientPageOffset();
        return this.filteredData.slice(start, start + this.config.pageSize);
    }

    getCellValue(row, key) {
        if (!row || typeof row !== 'object') {
            return '';
        }
        
        if (!key) {
            return '';
        }
        
        // Handle nested properties with dot notation (e.g., 'user.name')
        if (key.includes('.')) {
            return key.split('.').reduce((obj, prop) => {
                return obj && obj[prop] !== undefined ? obj[prop] : '';
            }, row);
        }
        
        return row[key] !== undefined && row[key] !== null ? row[key] : '';
    }

    renderCell(cell, column, value, row, index) {
        try {
            const render = column.render;
            const result = render(value, row, index);
            if (result instanceof Node) {
                cell.appendChild(result);
            } else if (column.renderHtml === true && typeof result === 'string') {
                cell.innerHTML = result;
            } else {
                cell.textContent = result == null ? '' : result;
            }
        } catch (error) {
            console.error('Error in custom render function:', error);
            cell.textContent = value == null ? '' : value;
        }
    }

    renderPagination() {
        const totalPages = this.config.serverSide 
            ? Math.ceil(this.totalRecords / this.config.pageSize)
            : Math.ceil(this.filteredData.length / this.config.pageSize);
            
        const paginationContainer = this.container.querySelector('.qmgrid-pagination');
        
        if (!paginationContainer) return;
        
        const pageNumbers = paginationContainer.querySelector('.page-numbers');
        const firstBtn = paginationContainer.querySelector('.first-page');
        const prevBtn = paginationContainer.querySelector('.prev-page');
        const nextBtn = paginationContainer.querySelector('.next-page');
        const lastBtn = paginationContainer.querySelector('.last-page');

        // Update button states
        if (firstBtn) firstBtn.disabled = this.currentPage <= 1 || totalPages === 0;
        if (prevBtn) prevBtn.disabled = this.currentPage <= 1 || totalPages === 0;
        if (nextBtn) nextBtn.disabled = this.currentPage >= totalPages;
        if (lastBtn) lastBtn.disabled = this.currentPage >= totalPages;

        // Render page numbers
        if (pageNumbers) {
            pageNumbers.innerHTML = '';
            
            if (totalPages <= DEFAULTS.MAX_VISIBLE_PAGES) {
                // Show all pages
                for (let i = 1; i <= totalPages; i++) {
                    pageNumbers.appendChild(this.createPageButton(i));
                }
            } else {
                // Show first page
                pageNumbers.appendChild(this.createPageButton(1));
                
                if (this.currentPage > 4) {
                    pageNumbers.appendChild(this.createEllipsis());
                }
                
                // Show pages around current page
                const start = Math.max(2, this.currentPage - DEFAULTS.PAGINATION_DELTA);
                const end = Math.min(totalPages - 1, this.currentPage + DEFAULTS.PAGINATION_DELTA);
                
                for (let i = start; i <= end; i++) {
                    pageNumbers.appendChild(this.createPageButton(i));
                }
                
                if (this.currentPage < totalPages - 3) {
                    pageNumbers.appendChild(this.createEllipsis());
                }
                
                // Show last page
                if (totalPages > 1) {
                    pageNumbers.appendChild(this.createPageButton(totalPages));
                }
            }
        }
    }

    createPageButton(pageNum) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'page-btn page-number';
        button.textContent = pageNum;
        button.dataset.page = pageNum;
        button.dataset.gridFocus = `page-${pageNum}`;
        button.setAttribute('aria-label', `Page ${pageNum}`);
        
        if (pageNum === this.currentPage) {
            button.classList.add('active');
            button.setAttribute('aria-current', 'page');
        }
        
        return button;
    }

    createEllipsis() {
        const span = document.createElement('span');
        span.className = 'page-ellipsis';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = '...';
        return span;
    }

    renderInfo() {
        const infoContainer = this.container.querySelector('.qmgrid-info');
        if (!infoContainer) return;
        
        if (this.config.serverSide) {
            infoContainer.textContent = this.filteredData.length === 0 ? this.config.language.infoEmpty :
                this.config.language.info
                    .replace('_START_', this.serverPageOffset + 1)
                    .replace('_END_', this.serverPageOffset + this.filteredData.length)
                    .replace('_TOTAL_', this.totalRecords);
        } else {
            // Client-side info rendering (existing logic)
            const start = this.filteredData.length === 0 ? 0 : (this.currentPage - 1) * this.config.pageSize + 1;
            const end = Math.min(this.currentPage * this.config.pageSize, this.filteredData.length);
            const total = this.filteredData.length;
            const max = this.originalData.length;

            let infoText;
            if (total === 0) {
                infoText = this.config.language.infoEmpty;
            } else {
                infoText = this.config.language.info
                    .replace('_START_', start)
                    .replace('_END_', end)
                    .replace('_TOTAL_', total);
                
                if (total !== max) {
                    infoText += ' ' + this.config.language.infoFiltered.replace('_MAX_', max);
                }
            }

            infoContainer.textContent = infoText;
        }
    }

    attachEvents() {
        // Search functionality with debouncing
        if (this.config.searchable) {
            const searchInput = this.container.querySelector('.search-input');
            if (searchInput) {
                const debouncedSearch = this.debounce((e) => {
                    this.search(e.target.value);
                }, DEFAULTS.SEARCH_DEBOUNCE_DELAY);
                
                searchInput.addEventListener('input', debouncedSearch);
                this.eventListeners.set('search-input', { element: searchInput, event: 'input', handler: debouncedSearch });
            }
        }

        // Page size change
        const pageSizeSelect = this.container.querySelector('.page-size-select');
        if (pageSizeSelect) {
            const pageSizeHandler = (e) => {
                this.setPageSize(parseInt(e.target.value));
            };
            pageSizeSelect.addEventListener('change', pageSizeHandler);
            this.eventListeners.set('page-size', { element: pageSizeSelect, event: 'change', handler: pageSizeHandler });
        }

        // Sorting
        if (this.config.sortable) {
            const sortHandler = (e) => {
                const headerCell = e.target.closest('th.sortable');
                if (headerCell) {
                    const column = headerCell.dataset.column;
                    this.sort(column);
                }
            };
            this.container.addEventListener('click', sortHandler);
            this.eventListeners.set('sort', { element: this.container, event: 'click', handler: sortHandler });
        }

        // Row selection
        if (this.config.selectable) {
            const selectionHandler = (e) => {
                if (e.target.classList.contains('select-all-checkbox')) {
                    this.selectAll(e.target.checked);
                } else if (e.target.classList.contains('row-select-checkbox')) {
                    const row = e.target.closest('tr');
                    if (row) {
                        const index = parseInt(row.dataset.index);
                        if (!isNaN(index)) {
                            this.selectRow(index, e.target.checked);
                        }
                    }
                }
            };
            this.container.addEventListener('change', selectionHandler);
            this.eventListeners.set('selection', { element: this.container, event: 'change', handler: selectionHandler });
        }

        // Pagination
        if (this.config.pagination) {
            const paginationHandler = (e) => {
                const totalPages = this.config.serverSide 
                    ? Math.ceil(this.totalRecords / this.config.pageSize)
                    : Math.ceil(this.filteredData.length / this.config.pageSize);
                
                if (e.target.classList.contains('first-page')) {
                    this.goToPage(1);
                } else if (e.target.classList.contains('prev-page')) {
                    this.goToPage(Math.max(1, this.currentPage - 1));
                } else if (e.target.classList.contains('next-page')) {
                    this.goToPage(Math.min(totalPages, this.currentPage + 1));
                } else if (e.target.classList.contains('last-page')) {
                    this.goToPage(totalPages);
                } else if (e.target.classList.contains('page-number')) {
                    const page = parseInt(e.target.dataset.page);
                    if (!isNaN(page) && page >= 1 && page <= totalPages) {
                        this.goToPage(page);
                    } else {
                        console.warn('Invalid page number:', page, 'Total pages:', totalPages);
                    }
                }
            };
            this.container.addEventListener('click', paginationHandler);
            this.eventListeners.set('pagination', { element: this.container, event: 'click', handler: paginationHandler });
        }

        if (this.config.exportable) {
            const button = this.container.querySelector('.export-btn');
            const handler = () => {
                button.focus();
                this.openExportDialog();
            };
            button.addEventListener('click', handler);
            this.eventListeners.set('export', { element: button, event: 'click', handler });
        }
    }

    createDialog(kind) {
        const dialog = this.container.ownerDocument.createElement('dialog');
        const id = `qmgrid-${kind}-${this.instanceId}`;
        dialog.id = id;
        dialog.className = `qmgrid-dialog qmgrid-${kind}-dialog`;
        dialog.setAttribute('aria-labelledby', `${id}-title`);
        dialog.innerHTML = `
            <header class="qmgrid-dialog-header">
                <h2 id="${id}-title"></h2>
                <button type="button" class="qmgrid-dialog-close" aria-label="Close">&#215;</button>
            </header>
            <div class="qmgrid-dialog-body"></div>
            <footer class="qmgrid-dialog-footer"></footer>
        `;
        dialog.querySelector('.qmgrid-dialog-close').addEventListener('click', () => dialog.close());
        this.container.appendChild(dialog);
        return dialog;
    }

    resetDialogs() {
        if (this.messageDialog && this.messageDialog.open) this.messageDialog.close();
        if (this.exportDialog && this.exportDialog.open) this.exportDialog.close();
        this.messageDialog = null;
        this.exportDialog = null;
        this.exportDialogColumns = null;
    }

    /** Open a modal notice. Messages and titles are displayed as text. */
    showMessage(message, { title, type = 'info', buttonLabel = 'OK' } = {}) {
        const titles = { info: 'Information', success: 'Success', warning: 'Warning', error: 'Error' };
        if (!Object.prototype.hasOwnProperty.call(titles, type)) type = 'info';
        if (!this.messageDialog) {
            const dialog = this.createDialog('message');
            const body = dialog.querySelector('.qmgrid-dialog-body');
            dialog.querySelector('h2').insertAdjacentHTML('beforebegin', '<span class="qmgrid-message-icon" aria-hidden="true"></span>');
            body.id = `${dialog.id}-body`;
            dialog.setAttribute('aria-describedby', body.id);
            dialog.querySelector('.qmgrid-dialog-footer').innerHTML =
                '<button type="button" class="qmgrid-dialog-primary" autofocus></button>';
            dialog.querySelector('.qmgrid-dialog-primary').addEventListener('click', () => dialog.close());
            this.messageDialog = dialog;
        }
        const dialog = this.messageDialog;
        const heading = title || titles[type];
        if (typeof dialog.showModal !== 'function') {
            this.container.ownerDocument.defaultView.alert(heading + '\n\n' + message);
            return this;
        }
        dialog.dataset.type = type;
        dialog.setAttribute('role', type === 'error' ? 'alertdialog' : 'dialog');
        dialog.querySelector('h2').textContent = heading;
        dialog.querySelector('.qmgrid-dialog-body').textContent = message;
        dialog.querySelector('.qmgrid-dialog-primary').textContent = buttonLabel;
        if (!dialog.open) dialog.showModal();
        return this;
    }

    /** Open the same export settings used by the built-in Export button. */
    openExportDialog() {
        if (!this.exportDialog) this.exportDialog = this.createExportDialog();
        const dialog = this.exportDialog;
        if (dialog.open) return this;
        if (typeof dialog.showModal !== 'function') {
            return this.showMessage('This browser does not support the export dialog.', { type: 'warning' });
        }
        const options = this.config.exportOptions;
        this.renderExportColumns((column, index) =>
            !Array.isArray(options.columnIndices) || options.columnIndices.includes(index));
        const scope = options.selectedOnly ? 'selected' : options.visibleOnly ? 'page' : 'all';
        dialog.querySelector(`[data-scope="${scope}"]`).checked = true;
        dialog.querySelector('[data-format="csv"]').checked = true;
        dialog.querySelector('.qmgrid-export-filename').value = options.filename || 'qmgrid-export';
        this.updateExportDialog();
        dialog.showModal();
        dialog.querySelector('[data-format]:checked').focus();
        return this;
    }

    renderExportColumns(isChecked) {
        const available = this.config.columns;
        this.exportDialogColumns = available.map(column => ({ column, key: column.key, title: column.title }));
        this.exportDialog.querySelector('.qmgrid-export-columns').innerHTML = available.map((column, index) => `
            <label class="qmgrid-dialog-option">
                <input type="checkbox" data-column value="${index}" ${isChecked(column, index) ? 'checked' : ''}>
                <span>${this.escapeHtml(column.title)}</span>
            </label>
        `).join('');
    }

    createExportDialog() {
        const dialog = this.createDialog('export');
        const id = dialog.id;
        const formatCards = Object.values(EXPORT_FORMATS).map(format => `
            <label class="qmgrid-dialog-option qmgrid-format-option">
                <input type="radio" name="${id}-format" data-format="${format}">
                <span class="qmgrid-format-icon qmgrid-format-icon-${format}" aria-hidden="true"></span>
                <strong>${this.escapeHtml(this.config.language.export[format])}</strong>
                ${EXPORT_EXTENSIONS[format] ? `<small>${EXPORT_EXTENSIONS[format]}</small>` : ''}
            </label>
        `).join('');
        const scopes = ['all', 'page', 'selected'].map(scope => `
            <label class="qmgrid-dialog-option qmgrid-scope-option">
                <input type="radio" name="${id}-scope" data-scope="${scope}">
                <span><strong></strong><small></small></span>
            </label>
        `).join('');
        dialog.querySelector('h2').textContent = 'Export / Print';
        dialog.querySelector('.qmgrid-dialog-header').insertAdjacentHTML('beforeend',
            `<p id="${id}-description">Choose what to include in your export.</p>`);
        dialog.setAttribute('aria-describedby', `${id}-description`);
        dialog.querySelector('.qmgrid-dialog-body').innerHTML = `
            <fieldset><legend>Format</legend><div class="qmgrid-export-formats">${formatCards}</div></fieldset>
            <fieldset class="qmgrid-export-column-section">
                <legend>Columns</legend>
                <button type="button" class="qmgrid-export-toggle-columns">Deselect all</button>
                <div class="qmgrid-export-columns"></div>
            </fieldset>
            <fieldset><legend>Data scope</legend><div class="qmgrid-export-scopes">${scopes}</div></fieldset>
            <div>
                <label class="qmgrid-export-filename-label" for="${id}-filename">Filename</label>
                <div class="qmgrid-export-filename-row">
                    <input id="${id}-filename" class="qmgrid-export-filename" type="text" autocomplete="off"
                        aria-describedby="${id}-extension">
                    <span id="${id}-extension" class="qmgrid-export-extension"></span>
                </div>
            </div>
        `;
        dialog.querySelector('.qmgrid-dialog-footer').innerHTML = `
            <span class="qmgrid-export-summary" aria-live="polite" aria-atomic="true"></span>
            <button type="button" class="qmgrid-dialog-secondary">Cancel</button>
            <button type="button" class="qmgrid-dialog-primary">Export</button>
        `;
        dialog.addEventListener('change', () => this.updateExportDialog());
        const filename = dialog.querySelector('.qmgrid-export-filename');
        const submit = dialog.querySelector('.qmgrid-dialog-primary');
        filename.addEventListener('input', () => this.updateExportDialog());
        filename.addEventListener('keydown', event => {
            if (event.key === 'Enter' && !event.isComposing) {
                event.preventDefault();
                submit.click();
            }
        });
        dialog.querySelector('.qmgrid-dialog-secondary').addEventListener('click', () => dialog.close());
        dialog.querySelector('.qmgrid-export-toggle-columns').addEventListener('click', () => {
            const inputs = Array.from(dialog.querySelectorAll('[data-column]'));
            const select = !inputs.every(input => input.checked);
            inputs.forEach(input => { input.checked = select; });
            this.updateExportDialog();
        });
        submit.addEventListener('click', () => {
            this.updateExportDialog();
            if (submit.disabled) return;
            const format = dialog.querySelector('[data-format]:checked').dataset.format;
            const scope = dialog.querySelector('[data-scope]:checked').dataset.scope;
            const columnIndices = Array.from(dialog.querySelectorAll('[data-column]:checked'), input => Number(input.value));
            const extension = EXPORT_EXTENSIONS[format];
            let name = filename.value.trim();
            if (extension && name.toLowerCase().endsWith(extension)) name = name.slice(0, -extension.length).trim();
            dialog.close();
            this.exportData(format, {
                columnIndices, selectedOnly: scope === 'selected', visibleOnly: scope === 'page',
                filename: name || 'qmgrid-export'
            });
        });
        return dialog;
    }

    updateExportDialog() {
        const dialog = this.exportDialog;
        const previous = this.exportDialogColumns;
        const available = this.config.columns;
        if (previous.length !== available.length || available.some((column, index) => {
            const saved = previous[index];
            return saved.column !== column || saved.key !== column.key || saved.title !== column.title;
        })) {
            const checked = Array.from(dialog.querySelectorAll('[data-column]:checked'), input => previous[Number(input.value)]);
            this.renderExportColumns(column => checked.some(saved => saved.column === column && saved.key === column.key));
        }
        const format = dialog.querySelector('[data-format]:checked').dataset.format;
        const selected = this.getSelectedRows().length;
        const scopes = [
            ['all', this.config.serverSide ? 'Loaded rows' : 'All matching rows', this.filteredData.length, true],
            ['page', 'Current page only', this.getVisibleRows().length, this.config.pagination && !this.config.serverSide],
            ['selected', 'Selected rows', selected, this.config.selectable || this.config.exportOptions.selectedOnly || selected > 0]
        ];
        for (const [scope, label, count, visible] of scopes) {
            const option = dialog.querySelector(`[data-scope="${scope}"]`);
            const card = option.parentElement;
            card.hidden = !visible;
            option.disabled = !visible;
            if (!visible && option.checked) dialog.querySelector('[data-scope="all"]').checked = true;
            card.querySelector('strong').textContent = label;
            card.querySelector('small').textContent = `${count} ${count === 1 ? 'row' : 'rows'}`;
        }
        const scope = dialog.querySelector('[data-scope]:checked').dataset.scope;
        const rows = scopes.find(item => item[0] === scope)[2];
        const columnCount = dialog.querySelectorAll('[data-column]:checked').length;
        const toggle = dialog.querySelector('.qmgrid-export-toggle-columns');
        toggle.disabled = this.config.columns.length === 0;
        toggle.textContent = columnCount === this.config.columns.length ? 'Deselect all' : 'Select all';
        const summary = dialog.querySelector('.qmgrid-export-summary');
        const count = `${rows} ${rows === 1 ? 'row' : 'rows'} × ${columnCount} ${columnCount === 1 ? 'column' : 'columns'}`;
        if (summary.textContent !== count) summary.textContent = count;
        dialog.querySelector('.qmgrid-export-extension').textContent = EXPORT_EXTENSIONS[format];
        dialog.querySelector('.qmgrid-export-filename-label').textContent =
            format === 'print' || format === 'pdf' ? 'Document title' : 'Filename';
        const submit = dialog.querySelector('.qmgrid-dialog-primary');
        submit.textContent = format === 'print' ? 'Print' : format === 'pdf' ? 'Save as PDF…' : 'Export';
        submit.disabled = rows === 0 || columnCount === 0 || !dialog.querySelector('.qmgrid-export-filename').value.trim();
    }

    debounce(func, wait) {
        return (...args) => {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    search(term) {
        if (typeof term !== 'string') {
            term = String(term || '');
        }
        
        this.searchTerm = term.toLowerCase();
        
        if (this.config.serverSide) {
            this.currentPage = 1; // Reset to first page on search
            this.loadServerData();
        } else {
            this.applyFilters();
            this.currentPage = 1;
            this.render();
        }
        
        this.emit(EVENTS.SEARCH, { term });
        return this;
    }

    applyFilters() {
        this.filteredDataIndices = [];
        this.originalData.forEach((row, index) => {
            const matches = !this.searchTerm || this.config.columns.some(column => {
                const value = this.getCellValue(row, column.key);
                return value != null && String(value).toLowerCase().includes(this.searchTerm);
            });
            if (matches) this.filteredDataIndices.push(index);
        });
        if (this.sortColumn) {
            this.filteredDataIndices.sort((a, b) => {
                const left = this.getCellValue(this.originalData[a], this.sortColumn);
                const right = this.getCellValue(this.originalData[b], this.sortColumn);
                const order = left < right ? -1 : left > right ? 1 : 0;
                return this.sortDirection === 'desc' ? -order : order;
            });
        }
        this.filteredData = this.filteredDataIndices.map(index => this.originalData[index]);
        this.syncSelectedRows();
        const lastPage = this.config.pagination ? Math.ceil(this.filteredData.length / this.config.pageSize) : 1;
        this.currentPage = Math.min(this.currentPage, Math.max(1, lastPage));
    }

    setData(data) {
        if (!Array.isArray(data)) {
            throw new Error('Data must be an array');
        }
        
        if (this.config.serverSide) {
            console.warn('setData() called with server-side processing enabled. This will switch to client-side mode for this data.');
            this.cancelServerRequest();
            this.hideLoading();
            this.config.serverSide = false;
        }
        
        this.originalData = [...data];
        this.config.data = data;
        this.currentPage = 1;
        this.selectedDataIndices.clear();
        this.applyFilters();
        this.render();
        this.emit(EVENTS.DATA_CHANGE, { data });
        return this;
    }

    addRow(row) {
        if (!row || typeof row !== 'object') {
            throw new Error('Row must be an object');
        }
        
        if (this.config.serverSide) {
            console.warn('addRow() not supported in server-side mode. Use server API to add data.');
            return this;
        }
        
        this.originalData.push(row);
        this.config.data.push(row);
        this.applyFilters();
        this.render();
        this.emit(EVENTS.ROW_ADD, { row });
        return this;
    }

    removeRow(index) {
        if (!Number.isInteger(index) || index < 0 || index >= this.originalData.length) {
            console.warn(`Invalid row index: ${index}`);
            return this;
        }
        
        if (this.config.serverSide) {
            console.warn('removeRow() not supported in server-side mode. Use server API to remove data.');
            return this;
        }
        
        const removedRow = this.originalData.splice(index, 1)[0];
        this.config.data.splice(index, 1);
        this.selectedDataIndices.delete(index);
        this.selectedDataIndices = new Set(Array.from(this.selectedDataIndices, selectedIndex =>
            selectedIndex > index ? selectedIndex - 1 : selectedIndex
        ));
        
        this.applyFilters();
        this.render();
        this.emit(EVENTS.ROW_REMOVE, { row: removedRow, index });
        return this;
    }

    updateRow(index, newData) {
        if (!Number.isInteger(index) || index < 0 || index >= this.originalData.length) {
            console.warn(`Invalid row index: ${index}`);
            return this;
        }
        
        if (!newData || typeof newData !== 'object') {
            throw new Error('New data must be an object');
        }
        
        if (this.config.serverSide) {
            console.warn('updateRow() not supported in server-side mode. Use server API to update data.');
            return this;
        }
        
        this.originalData[index] = { ...this.originalData[index], ...newData };
        this.config.data[index] = { ...this.config.data[index], ...newData };
        this.applyFilters();
        this.render();
        this.emit(EVENTS.ROW_UPDATE, { row: this.originalData[index], index });
        return this;
    }

    sort(column, direction = null) {
        if (!column || typeof column !== 'string') {
            console.warn('Sort column must be a non-empty string');
            return this;
        }
        
        // Validate column exists
        const columnExists = this.config.columns.some(col => col.key === column);
        if (!columnExists) {
            console.warn(`Column '${column}' does not exist`);
            return this;
        }
        
        if (direction && !['asc', 'desc'].includes(direction)) {
            console.warn('Sort direction must be "asc" or "desc"');
            direction = null;
        }

        if (this.sortColumn === column && direction === null) {
            this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
        } else {
            this.sortColumn = column;
            this.sortDirection = direction || 'asc';
        }

        if (this.config.serverSide) {
            this.currentPage = 1; // Reset to first page on sort
            this.loadServerData();
        } else {
            this.applyFilters();
            this.render();
        }

        this.emit(EVENTS.SORT, { column, direction: this.sortDirection });
        return this;
    }

    goToPage(page) {
        if (!Number.isSafeInteger(page)) return this;
        if (this.config.serverSide) {
            const totalPages = Math.ceil(this.totalRecords / this.config.pageSize);
            if (page >= 1 && page <= totalPages) {
                this.currentPage = page;
                this.loadServerData();
                this.emit(EVENTS.PAGE_CHANGE, { page });
            }
        } else {
            const totalPages = Math.ceil(this.filteredData.length / this.config.pageSize);
            if (page >= 1 && page <= totalPages) {
                this.currentPage = page;
                this.render();
                this.emit(EVENTS.PAGE_CHANGE, { page });
            }
        }
        return this;
    }

    setPageSize(size) {
        if (!Number.isSafeInteger(size) || size < 1) {
            console.warn('Page size must be a positive integer');
            return this;
        }
        
        this.config.pageSize = size;
        this.syncPageSizeControl();
        this.currentPage = 1;
        
        if (this.config.serverSide) {
            this.loadServerData();
        } else {
            this.render();
        }
        
        this.emit('pageSizeChange', { pageSize: size });
        return this;
    }

    syncPageSizeControl() {
        const select = this.container.querySelector('.page-size-select');
        if (!select) return;
        const size = this.config.pageSize;
        if (!Array.from(select.options).some(option => Number(option.value) === size)) {
            const option = document.createElement('option');
            option.value = size;
            option.textContent = size;
            const nextOption = Array.from(select.options).find(entry => Number(entry.value) > size);
            select.insertBefore(option, nextOption || null);
        }
        select.value = String(size);
    }

    selectRow(index, selected) {
        const localIndex = this.config.serverSide ? index - this.serverPageOffset : index;
        if (!Number.isInteger(localIndex) || localIndex < 0 || localIndex >= this.filteredData.length) return this;
        const selection = this.config.serverSide ? this.selectedRows : this.selectedDataIndices;
        const key = this.config.serverSide ? index : this.filteredDataIndices[index];
        if (selected && !this.config.multiSelect) selection.clear();
        if (selected) selection.add(key);
        else selection.delete(key);
        if (!this.config.serverSide) this.syncSelectedRows();
        
        this.render();
        this.emit(EVENTS.ROW_SELECT, { index, selected, selectedRows: Array.from(this.selectedRows) });
        return this;
    }

    selectAll(selected) {
        const selection = this.config.serverSide ? this.selectedRows : this.selectedDataIndices;
        if (selected) {
            this.filteredData.forEach((_, index) => {
                selection.add(this.config.serverSide ? index + this.serverPageOffset : this.filteredDataIndices[index]);
            });
        } else {
            selection.clear();
        }
        if (!this.config.serverSide) this.syncSelectedRows();
        
        this.render();
        this.emit('selectAll', { selected, selectedRows: Array.from(this.selectedRows) });
        return this;
    }

    getSelectedRows() {
        if (this.config.serverSide) {
            return Array.from(this.selectedRows, index => this.filteredData[index - this.serverPageOffset]);
        }
        return Array.from(this.selectedDataIndices, index => this.originalData[index]);
    }

    syncSelectedRows() {
        this.selectedRows.clear();
        this.filteredDataIndices.forEach((dataIndex, index) => {
            if (this.selectedDataIndices.has(dataIndex)) this.selectedRows.add(index);
        });
    }

    clearSelection() {
        this.selectedRows.clear();
        this.selectedDataIndices.clear();
        this.render();
        this.emit('selectionClear');
        return this;
    }

    showLoading() {
        const loadingDiv = this.container.querySelector('.qmgrid-loading');
        const table = this.container.querySelector('.qmgrid-wrapper table');
        if (loadingDiv) {
            loadingDiv.hidden = false;
            loadingDiv.parentElement.classList.add('is-loading');
        }
        if (table) table.setAttribute('aria-busy', 'true');
        return this;
    }

    hideLoading() {
        const loadingDiv = this.container.querySelector('.qmgrid-loading');
        const table = this.container.querySelector('.qmgrid-wrapper table');
        if (loadingDiv) {
            loadingDiv.hidden = true;
            loadingDiv.parentElement.classList.remove('is-loading');
        }
        if (table) table.removeAttribute('aria-busy');
        return this;
    }

    /**
     * Load data from server
     * @returns {Promise<void>}
     * @private
     */
    async loadServerData() {
        const ajax = this.config.ajax;
        const mapping = this.config.serverResponse;
        this.cancelServerRequest();
        const request = new AbortController();
        this.currentRequest = request;
        const isCurrent = () => this.currentRequest === request;
        const initialPage = this.currentPage;
        let params = {
            page: initialPage,
            pageSize: this.config.pageSize,
            search: this.searchTerm,
            sortBy: this.sortColumn,
            sortDir: this.sortDirection,
            draw: ++this.requestId
        };
        const eventData = { page: params.page, search: params.search, sort: params.sortBy, direction: params.sortDir };

        this.isLoading = true;
        this.showLoading();
        try {
            this.emit(EVENTS.SERVER_REQUEST_START, { ...eventData });
            if (!isCurrent()) return;
            let result = await this.requestServerPage(ajax, mapping, params, request.signal);
            // A shrinking result set may require another request for a lower page.
            while (isCurrent() && result && result.total !== null) {
                const lastPage = Math.max(1, Math.ceil(result.total / params.pageSize));
                if (params.page <= lastPage) break;
                eventData.page = lastPage;
                params = { ...params, page: lastPage };
                if (result.total === 0) break;
                params.draw = ++this.requestId;
                result = await this.requestServerPage(ajax, mapping, params, request.signal);
            }
            if (!isCurrent() || !result) return;

            const offset = (params.page - 1) * params.pageSize;
            const data = result.total === 0 ? [] : result.data;
            const total = result.total == null ? (data.length ? offset + data.length : 0) : result.total;
            this.currentPage = params.page;
            this.originalData = [...data];
            this.filteredData = [...data];
            this.totalRecords = total;
            this.serverPageOffset = offset;
            this.selectedRows.clear();
            this.render();
            if (isCurrent()) this.emit(EVENTS.SERVER_DATA_LOADED, { ...eventData, data, total });
            if (isCurrent() && params.page !== initialPage) this.emit(EVENTS.PAGE_CHANGE, { page: params.page });
        } catch (error) {
            if (!isCurrent()) return;
            if (ajax.error) ajax.error(error, params.page, params.search);
            if (isCurrent()) {
                if (this.config.errorDialogs && this.container.isConnected) {
                    this.showMessage(error.message, { title: 'Could not load table data', type: 'error' });
                }
                this.emit(EVENTS.SERVER_ERROR, { ...eventData, error: error.message });
            }
        } finally {
            if (isCurrent()) {
                this.currentRequest = null;
                this.isLoading = false;
                this.hideLoading();
                if (ajax.complete) ajax.complete();
                this.emit(EVENTS.SERVER_REQUEST_END, eventData);
            }
        }
    }

    async requestServerPage(ajax, mapping, params, signal) {
        const requestData = ajax.data ? ajax.data(params) : params;
        if (signal.aborted || (ajax.beforeSend && ajax.beforeSend(requestData, params) === false)) return null;
        const retryAttempts = Number.isInteger(ajax.retryAttempts) && ajax.retryAttempts >= 0
            ? ajax.retryAttempts : DEFAULTS.MAX_RETRY_ATTEMPTS;
        const retryDelay = ajax.retryDelay == null ? DEFAULTS.RETRY_DELAY : ajax.retryDelay;
        for (let attempt = 0; !signal.aborted; attempt++) {
            try {
                return await this.fetchServerPage(ajax, mapping, requestData, params.draw, signal);
            } catch (error) {
                if (signal.aborted) return null;
                if (attempt >= retryAttempts) throw error;
                await this.waitForRetry(retryDelay * (attempt + 1), signal);
            }
        }
        return null;
    }

    cancelServerRequest() {
        const request = this.currentRequest;
        this.currentRequest = null;
        this.isLoading = false;
        if (request) request.abort();
    }

    async fetchServerPage(ajax, mapping, data, draw, signal) {
        const method = (ajax.method || 'GET').toUpperCase();
        const url = new URL(ajax.url, document.baseURI);
        const headers = new Headers(ajax.headers);
        const options = { method, headers };
        if (method === 'GET') {
            Object.entries(this.flattenObject(data)).forEach(([key, value]) => {
                if (value != null) url.searchParams.set(key, value);
            });
        } else {
            if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
            options.body = JSON.stringify(data);
        }

        const controller = new AbortController();
        options.signal = controller.signal;
        const abort = () => controller.abort();
        signal.addEventListener('abort', abort, { once: true });
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, ajax.timeout == null ? DEFAULTS.SERVER_TIMEOUT : ajax.timeout);
        try {
            const response = await fetch(url.href, options);
            if (!response.ok) throw new Error('HTTP error ' + response.status + ' ' + response.statusText);
            const result = await response.json();
            const responseDraw = mapping.draw ? this.getNestedValue(result, mapping.draw) : null;
            if (responseDraw != null && String(responseDraw) !== String(draw)) return null;
            const error = mapping.error ? this.getNestedValue(result, mapping.error) : null;
            if (error) throw new Error(error);
            const rows = this.getNestedValue(result, mapping.data);
            if (!Array.isArray(rows)) throw new Error('Server response data is not an array');
            const total = mapping.totalRecords ? this.getNestedValue(result, mapping.totalRecords) : null;
            return { data: rows, total: Number.isFinite(total) && total >= 0 ? total : null };
        } catch (error) {
            if (timedOut) throw new Error('Server request timed out');
            throw error;
        } finally {
            clearTimeout(timer);
            signal.removeEventListener('abort', abort);
        }
    }

    waitForRetry(delay, signal) {
        return new Promise(resolve => {
            const finish = () => {
                clearTimeout(timer);
                signal.removeEventListener('abort', finish);
                resolve();
            };
            const timer = setTimeout(finish, delay);
            signal.addEventListener('abort', finish, { once: true });
        });
    }

    /**
     * Helper method to get nested values from server response
     * @param {Object} obj - Object to search in
     * @param {string} path - Dot-separated path to value
     * @returns {*} Value at path or null
     * @private
     */
    getNestedValue(obj, path) {
        if (!path || !obj) return obj;
        return path.split('.').reduce((current, key) => {
            return current && current[key] !== undefined ? current[key] : null;
        }, obj);
    }

    /**
     * Helper method to flatten nested objects for URL parameters
     * @param {Object} obj - Object to flatten
     * @param {string} prefix - Prefix for keys
     * @returns {Object} Flattened object
     * @private
     */
    flattenObject(obj, prefix = '') {
        const flattened = {};
        
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                const value = obj[key];
                const newKey = prefix ? `${prefix}.${key}` : key;
                
                if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
                    Object.assign(flattened, this.flattenObject(value, newKey));
                } else {
                    flattened[newKey] = value;
                }
            }
        }
        
        return flattened;
    }

    /**
     * Refresh server data (reload current page with current filters)
     * @returns {Promise<QMGrid>} Returns this for method chaining
     */
    async refresh() {
        if (this.config.serverSide) {
            await this.loadServerData();
        } else {
            this.applyFilters();
            this.render();
        }
        return this;
    }

    // Export functionality
    /**
     * Export table data to various formats
     * @param {string} format - Export format ('csv', 'excel', 'pdf', 'print')
     * @param {Object} options - Export options
     * @returns {QMGrid} Returns this for method chaining
     */
    exportData(format, options = {}) {
        const exportOptions = { ...this.config.exportOptions, ...options };
        let data;
        try {
            let columns = this.config.columns;
            if (exportOptions.columnIndices != null) {
                const indices = new Set(exportOptions.columnIndices);
                columns = columns.filter((column, index) => indices.has(index));
                if (!columns.length) throw new Error('Choose at least one column to export.');
            }
            data = this.getExportData(exportOptions);
            switch (typeof format === 'string' ? format.toLowerCase() : '') {
                case EXPORT_FORMATS.CSV:
                    this.exportToCSV(data, columns, exportOptions);
                    break;
                case EXPORT_FORMATS.EXCEL:
                    this.exportToExcel(data, columns, exportOptions);
                    break;
                case EXPORT_FORMATS.PDF:
                    this.openPrintWindow(data, columns, exportOptions, true);
                    break;
                case EXPORT_FORMATS.PRINT:
                    this.openPrintWindow(data, columns, exportOptions, false);
                    break;
                default:
                    throw new Error('Unsupported export format.');
            }
        } catch (error) {
            if (this.config.errorDialogs && this.container.isConnected) {
                this.showMessage(error.message, { title: this.config.language.export.error, type: 'error' });
            }
            this.emit(EVENTS.EXPORT_ERROR, { format, options: exportOptions, error });
            return this;
        }

        this.emit(EVENTS.EXPORT, { format, options: exportOptions, data });
        return this;
    }

    getExportData(options) {
        if (options.selectedOnly) return this.getSelectedRows();
        if (options.visibleOnly) return [...this.getVisibleRows()];
        return [...this.filteredData];
    }

    getExportValue(row, column, options) {
        const value = this.getCellValue(row, column.key);
        if (value == null || value === '') return '';
        if (column.type === 'date') return this.formatDateForExport(value, options.dateFormat);
        if (column.type === 'currency') {
            const number = parseFloat(value);
            if (Number.isFinite(number)) return number;
        }
        return value;
    }

    exportToCSV(data, columns, options) {
        const separator = options.csvSeparator == null ? ',' : options.csvSeparator;
        if (typeof separator !== 'string' || Array.from(separator).length !== 1 || /["\r\n]/.test(separator)) {
            throw new Error('The CSV separator must be one character other than a quote or line break.');
        }

        const escapeField = value => {
            let field = value == null ? '' : String(value);
            // Keep formula-like text out of spreadsheet formulas while preserving real numeric values.
            if (options.csvMode !== 'raw' && typeof value !== 'number' &&
                (/^[\s\u0000-\u001f]*[=+@\uff1d\uff0b\uff0d\uff20-]/.test(field) || /^[\t\r\n]/.test(field))) {
                field = "'" + field;
            }
            return field.includes(separator) || /["\r\n]/.test(field)
                ? '"' + field.replace(/"/g, '""') + '"'
                : field;
        };

        const rows = data.map(row => columns.map(col => escapeField(this.getExportValue(row, col, options))).join(separator));
        const header = options.includeHeaders ? columns.map(col => escapeField(col.title)).join(separator) + '\n' : '';
        this.downloadFile(header + rows.join('\n'), options.filename + '.csv', 'text/csv;charset=utf-8');
    }

    exportToExcel(data, columns, options) {
        const escapeXml = value => this.escapeHtml(String(value)
            .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '\ufffd'))
            .replace(/\r/g, '&#13;');
        const sheetName = String(options.excelSheetName || 'Data')
            .replace(/[\\/:?*\[\]\u0000-\u001f]/g, '_')
            .trim().slice(0, 31).replace(/^'+|'+$/g, '') || 'Data';
        const makeRow = values => '<Row>' + values.map(value => {
            let type = 'String';
            if (typeof value === 'number' && Number.isFinite(value)) type = 'Number';
            if (typeof value === 'boolean') {
                type = 'Boolean';
                value = value ? 1 : 0;
            }
            return '<Cell><Data ss:Type="' + type + '">' + escapeXml(value) + '</Data></Cell>';
        }).join('') + '</Row>';
        const header = options.includeHeaders ? makeRow(columns.map(col => String(col.title))) : '';
        const rows = data.map(row => makeRow(columns.map(col => this.getExportValue(row, col, options)))).join('\n');
        const workbook = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<?mso-application progid="Excel.Sheet"?>',
            '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
            ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
            '<Worksheet ss:Name="' + escapeXml(sheetName) + '"><Table>',
            header, rows,
            '</Table></Worksheet></Workbook>'
        ].join('\n');
        this.downloadFile(workbook, options.filename + '.xml', 'application/xml;charset=utf-8');
    }

    openPrintWindow(data, columns, options, pdf) {
        const printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('Allow popups for this page to open the print dialog.');
        printWindow.opener = null;

        const title = this.escapeHtml(options.filename);
        const size = /^[a-z][a-z0-9-]*$/i.test(options.pdfPageSize) ? options.pdfPageSize : 'A4';
        const orientation = options.pdfOrientation === 'landscape' ? 'landscape' : 'portrait';
        const pageStyle = pdf ? '@page { size: ' + size + ' ' + orientation + '; margin: 1cm; }' : '';
        const header = options.includeHeaders
            ? '<thead><tr>' + columns.map(col => '<th scope="col">' + this.escapeHtml(col.title) + '</th>').join('') + '</tr></thead>'
            : '';
        const rows = data.map(row => '<tr>' + columns.map(col =>
            '<td>' + this.escapeHtml(this.getExportValue(row, col, options)) + '</td>'
        ).join('') + '</tr>').join('\n');

        const printDocument = printWindow.document;
        printDocument.open();
        printDocument.write([
            '<!DOCTYPE html><html><head><meta charset="utf-8">',
            '<title>' + title + '</title>',
            '<style>',
            pageStyle,
            'body { font: 12px/1.5 "Segoe UI", system-ui, sans-serif; color: #20253a; margin: ' + (pdf ? '0' : '20px') + '; }',
            'h1 { font-size: 20px; letter-spacing: -.02em; margin: 0 0 16px; }',
            'table { border-collapse: collapse; width: 100%; }',
            'th, td { border-bottom: 1px solid #dfe3ee; padding: 8px 12px; text-align: start; overflow-wrap: anywhere; }',
            'th { background: #eeedfb; color: #424b65; } tbody tr:nth-child(even) { background: #fafbfe; }',
            '@media print { body { margin: 0; print-color-adjust: exact; } tr { break-inside: avoid; } }',
            '</style></head><body><h1>' + title + '</h1><table>',
            header, '<tbody>', rows, '</tbody></table></body></html>'
        ].join('\n'));
        printWindow.addEventListener('load', () => printWindow.print(), { once: true });
        printDocument.close();
    }

    /**
     * Helper method to download file
     * @param {string} content - File content
     * @param {string} filename - File name
     * @param {string} mimeType - MIME type
     * @private
     */
    downloadFile(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.style.display = 'none';
        document.body.appendChild(link);
        try {
            link.click();
        } finally {
            link.remove();
            setTimeout(() => window.URL.revokeObjectURL(url), 0);
        }
    }

    /**
     * Format date for export
     * @param {*} value - Date value
     * @param {string} format - Date format
     * @returns {string} Formatted date
     * @private
     */
    formatDateForExport(value, format) {
        try {
            const date = new Date(value);
            if (isNaN(date.getTime())) return String(value);

            const dateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
            if (dateOnly && date.toISOString().slice(0, 10) !== value) return value;
            const year = dateOnly ? value.slice(0, 4) : date.getFullYear();
            const month = dateOnly ? value.slice(5, 7) : String(date.getMonth() + 1).padStart(2, '0');
            const day = dateOnly ? value.slice(8) : String(date.getDate()).padStart(2, '0');
            
            switch (format) {
                case 'YYYY-MM-DD':
                    return `${year}-${month}-${day}`;
                case 'MM/DD/YYYY':
                    return `${month}/${day}/${year}`;
                case 'DD/MM/YYYY':
                    return `${day}/${month}/${year}`;
                default:
                    return date.toLocaleDateString(undefined, dateOnly ? { timeZone: 'UTC' } : undefined);
            }
        } catch (error) {
            return String(value);
        }
    }

    /**
     * Escape HTML characters
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     * @private
     */
    escapeHtml(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Event system
    on(event, callback) {
        if (!this.events) this.events = {};
        if (!this.events[event]) this.events[event] = [];
        this.events[event].push(callback);
    }

    off(event, callback) {
        if (!this.events || !this.events[event]) return;
        this.events[event] = this.events[event].filter(cb => cb !== callback);
    }

    emit(event, data) {
        if (!this.events || !this.events[event]) return;
        this.events[event].forEach(callback => callback(data));
    }

    destroy() {
        // Cancel any pending server request
        this.cancelServerRequest();
        this.resetDialogs();
        
        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = null;
        }
        
        this.eventListeners.forEach(({ element, event, handler }) => {
            if (element && element.removeEventListener) {
                element.removeEventListener(event, handler);
            }
        });
        this.eventListeners.clear();
        
        this.originalData = [];
        this.filteredData = [];
        this.selectedRows.clear();
        this.selectedDataIndices.clear();
        this.filteredDataIndices = [];
        this.events = {};
        this.isLoading = false;
        this.totalRecords = 0;
        
        if (this.container) {
            this.container.innerHTML = '';
            this.container.className = this.container.className.replace(/qmgrid-container/g, '').trim();
        }
        
        this.container = null;
        this.config = null;
    }
}

// Export for different module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = QMGrid;
    module.exports.QMGrid = QMGrid;
    module.exports.default = QMGrid;
} else if (typeof define === 'function' && define.amd) {
    define([], function() { return QMGrid; });
} else {
    window.QMGrid = QMGrid;
}
