(function () {
    'use strict';

let currentPage = 1;
let lastPage = 1;
let totalBinRequests = 0;
let currentFilter = '';
let searchQuery = '';
const PER_PAGE = 15;

// Escapes free-text values (user name/address) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const BIN_FILTERS = [
    { label: 'All Requests', value: '' },
    { label: 'Pending', value: '1' },
    { label: 'Dispatched', value: '2' },
    { label: 'Delivered', value: '3' },
    { label: 'Canceled', value: '4' },
];

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;

    renderFilterBtns();
    document.getElementById('bin-filter-group')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        document.querySelectorAll('#bin-filter-group button').forEach(b => {
            b.classList.remove('bg-brand-dark', 'text-white');
            b.classList.add('bg-gray-50', 'text-gray-500');
        });
        btn.classList.add('bg-brand-dark', 'text-white');
        btn.classList.remove('bg-gray-50', 'text-gray-500');
        currentFilter = btn.dataset.filter;
        currentPage = 1;
        fetchBinRequests();
    });

    const searchInput = document.getElementById('bin-search');
    if (searchInput) {
        let timer;
        searchInput.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                searchQuery = searchInput.value.trim();
                currentPage = 1;
                fetchBinRequests();
            }, 400);
        });
    }

    document.getElementById('bin-pagination')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-page]');
        if (btn) goToPage(parseInt(btn.dataset.page));
    });

    await fetchBinRequests();
});

function renderFilterBtns() {
    const group = document.getElementById('bin-filter-group');
    if (!group) return;
    group.innerHTML = BIN_FILTERS.map((f, i) =>
        `<button class="px-4 py-1.5 rounded-full text-sm font-bold transition-all active:scale-95 ${i === 0 ? 'bg-brand-dark text-white' : 'bg-gray-50 text-gray-500 hover:bg-brand-dark/10 hover:text-brand-dark'}" data-filter="${f.value}">${f.label}</button>`
    ).join('');
}

async function fetchBinRequests() {
    const tbody = document.getElementById('bin-requests-table-body');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="8" class="px-6 py-8 text-center text-gray-500"><span class="material-symbols-outlined animate-spin text-brand-light mb-2 inline-block">progress_activity</span><p class="mt-2">Loading bin requests...</p></td></tr>';
    try {
        let endpoint = `/api/admin/bin-requests?page=${currentPage}&per_page=${PER_PAGE}`;
        if (currentFilter) endpoint += `&status=${currentFilter}`;
        if (searchQuery) endpoint += `&search=${encodeURIComponent(searchQuery)}`;
        const res = await api.get(endpoint);
        const items = getArray(res);
        const meta = getPaginationMeta(res);
        if (meta) {
            currentPage = meta.current_page || 1;
            lastPage = meta.last_page || 1;
            totalBinRequests = meta.total || 0;
        } else {
            lastPage = 1;
            totalBinRequests = items.length;
        }
        renderTable(items);
        renderPagination();
        updateStats(items);
    } catch (e) {
        console.error('Failed:', e);
        tbody.innerHTML = '<tr><td colspan="8" class="px-6 py-8 text-center text-error">Failed to load.</td></tr>';
    }
}

function renderTable(items) {
    const tbody = document.getElementById('bin-requests-table-body');
    if (!tbody) return;
    tbody.innerHTML = items.map(br => {
        const label = binStatusLabel(br.status);
        const st = br.status === 3 ? 'active' : br.status === 4 ? 'cancelled' : br.status === 1 ? 'pending' : 'processing';
        return `
        <tr class="hover:bg-gray-50 transition-colors group cursor-pointer border-l-4 border-l-transparent hover:border-l-brand-dark">
            <td class="px-6 py-4 font-bold text-brand-dark">#BR-${br.id}</td>
            <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-brand-dark/10 flex items-center justify-center font-bold text-brand-dark text-xs">${escapeHtml((br.user?.name || 'U').charAt(0).toUpperCase())}</div>
                    <span class="font-body-md text-gray-900">${escapeHtml(br.user?.name) || 'User ' + br.user_id}</span>
                </div>
            </td>
            <td class="px-6 py-4">
                <div class="text-body-md text-gray-900">${escapeHtml(br.address?.street)}</div>
                <div class="text-[12px] text-gray-500">${escapeHtml(br.address?.city)}${br.address?.government ? ', ' + escapeHtml(br.address.government) : ''}</div>
            </td>
            <td class="px-6 py-4 text-body-md text-gray-900">${br.quantity || '—'}</td>
            <td class="px-6 py-4 text-body-md text-gray-900">${br.price != null ? '$' + parseFloat(br.price).toFixed(2) : '—'}</td>
            <td class="px-6 py-4 text-body-md text-gray-500">${(br.created_at || '').split('T')[0]}</td>
            <td class="px-6 py-4">
                <span class="status-badge status-${st}"><span class="dot"></span>${label}</span>
            </td>
            <td class="px-6 py-4 text-right">
                <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    ${br.status === 3 || br.status === 4 ? '' : `
                    <button class="p-1.5 hover:bg-brand-dark/10 rounded-lg text-brand-dark" onclick="openStatusModal(${br.id}, ${br.status})" title="Update Status">
                        <span class="material-symbols-outlined text-[20px]">edit</span>
                    </button>
                    `}
                </div>
            </td>
        </tr>`;
    }).join('');
    if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="px-6 py-8 text-center text-gray-500">No bin requests found.</td></tr>';
    }
}

function renderPagination() {
    const container = document.getElementById('bin-pagination');
    const info = document.getElementById('bin-pagination-info');
    if (!container) return;
    if (lastPage <= 1) {
        container.innerHTML = '';
        if (info) info.textContent = totalBinRequests > 0 ? `${totalBinRequests} request(s)` : '';
        return;
    }
    const from = (currentPage - 1) * PER_PAGE + 1;
    const to = Math.min(currentPage * PER_PAGE, totalBinRequests);
    if (info) info.textContent = `Showing ${from} to ${to} of ${totalBinRequests} requests`;
    let html = '';
    if (currentPage > 1) html += `<button class="pagination-btn pagination-btn-inactive" data-page="${currentPage - 1}"><span class="material-symbols-outlined">chevron_left</span></button>`;
    for (let i = 1; i <= lastPage; i++) {
        html += `<button class="pagination-btn ${i === currentPage ? 'pagination-btn-active' : 'pagination-btn-inactive'}" data-page="${i}">${i}</button>`;
    }
    if (currentPage < lastPage) html += `<button class="pagination-btn pagination-btn-inactive" data-page="${currentPage + 1}"><span class="material-symbols-outlined">chevron_right</span></button>`;
    container.innerHTML = html;
}

function goToPage(page) {
    if (page < 1 || page > lastPage || page === currentPage) return;
    currentPage = page;
    fetchBinRequests();
}

function updateStats(items) {
    const pending = items.filter(i => i.status === 1).length;
    const dispatched = items.filter(i => i.status === 2).length;
    const delivered = items.filter(i => i.status === 3).length;
    const statEls = document.querySelectorAll('.bin-stat-value');
    if (statEls.length >= 3) {
        statEls[0].textContent = pending;
        statEls[1].textContent = dispatched;
        statEls[2].textContent = delivered;
    }
}

let editingBinId = null;

const STATUS_TRANSITIONS = {
    1: [{ value: 2, label: 'Dispatched' }, { value: 4, label: 'Canceled' }],
    2: [{ value: 3, label: 'Delivered' }, { value: 4, label: 'Canceled' }],
    3: [],
    4: [],
};

function openStatusModal(id, currentStatus) {
    editingBinId = id;
    const overlay = document.getElementById('bin-status-overlay');
    if (!overlay) return;
    overlay.classList.remove('hidden');

    const select = document.getElementById('bin-status-select');
    const transitions = STATUS_TRANSITIONS[currentStatus] || [];
    select.innerHTML = transitions.map(t =>
        `<option value="${t.value}">${t.label}</option>`
    ).join('');
    if (transitions.length === 0) {
        select.innerHTML = '<option value="">No further transitions</option>';
    }

    document.getElementById('bin-status-msg').textContent = '';
}

function closeStatusModal() {
    editingBinId = null;
    const overlay = document.getElementById('bin-status-overlay');
    if (overlay) overlay.classList.add('hidden');
}

async function submitBinStatus() {
    if (!editingBinId) return;
    const select = document.getElementById('bin-status-select');
    const newStatus = parseInt(select.value);
    const msg = document.getElementById('bin-status-msg');
    const btn = document.getElementById('submit-bin-status');
    if (!newStatus) return;
    btn.disabled = true;
    btn.textContent = 'Updating...';
    msg.textContent = '';
    try {
        const res = await api.patch(`/api/admin/bin-requests/${editingBinId}/status`, { status: newStatus });
        if (res?.success) {
            closeStatusModal();
            await fetchBinRequests();
        } else {
            msg.textContent = res?.message || 'Failed to update status.';
            msg.className = 'text-xs text-error';
        }
    } catch (e) {
        msg.textContent = e?.message || 'Network error.';
        msg.className = 'text-xs text-error';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Update Status';
    }
}

    // ─── Exports needed by inline HTML event handlers ───
    window.closeStatusModal = closeStatusModal;
    window.submitBinStatus = submitBinStatus;
    window.openStatusModal = openStatusModal;
})();
