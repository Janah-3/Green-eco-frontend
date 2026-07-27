(function () {
    'use strict';

let allDrivers = [];
let filteredDrivers = [];
let currentFilter = 'all';
let editingDriverId = null;
let currentPage = 1;
let lastPage = 1;
let totalDrivers = 0;
const PER_PAGE = 15;

// Escapes free-text values (driver name/phone/license) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;

    document.getElementById('add-driver-btn')?.addEventListener('click', openAddModal);

    document.getElementById('add-driver-form')?.addEventListener('submit', submitAddDriver);
    document.getElementById('cancel-add-driver')?.addEventListener('click', closeAddModal);
    document.getElementById('add-driver-overlay')?.addEventListener('click', (e) => {
        if (e.target === document.getElementById('add-driver-overlay')) closeAddModal();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAddModal();
    });

    document.getElementById('pagination')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-page]');
        if (btn) goToPage(parseInt(btn.dataset.page));
    });

    document.getElementById('status-filters')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.status-filter-btn');
        if (!btn) return;
        document.querySelectorAll('.status-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        currentPage = 1;
        applyFilter();
    });

    await fetchDrivers();
});

function getPaginationMeta(res) {
    if (res && res.data && res.data.meta) return res.data.meta;
    if (res && res.meta) return res.meta;
    return null;
}

async function fetchDrivers() {
    const tbody = document.getElementById('drivers-table-body');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="6" class="px-6 py-8 text-center text-gray-500"><span class="material-symbols-outlined animate-spin text-brand-light mb-2 inline-block">progress_activity</span><p class="mt-2">Loading drivers...</p></td></tr>';
    try {
        const res = await api.get(`/api/admin/drivers?page=${currentPage}&per_page=${PER_PAGE}`);
        allDrivers = getArray(res);
        const meta = getPaginationMeta(res);
        if (meta) {
            currentPage = meta.current_page || 1;
            lastPage = meta.last_page || 1;
            totalDrivers = meta.total || 0;
        } else {
            lastPage = 1;
            totalDrivers = allDrivers.length;
        }
        applyFilter();
    } catch (e) {
        console.error('Failed to load drivers:', e);
        tbody.innerHTML = '<tr><td colspan="6" class="px-6 py-8 text-center text-error">Failed to load drivers.</td></tr>';
    }
}

function applyFilter() {
    if (currentFilter === 'all') {
        filteredDrivers = [...allDrivers];
    } else {
        const filterVal = parseInt(currentFilter);
        filteredDrivers = allDrivers.filter(d => {
            const s = d.status;
            const sv = s === 1 || s === 'available' ? 1 : s === 0 || s === 'busy' ? 0 : 2;
            return sv === filterVal;
        });
    }
    renderTable();
    renderPagination();
}

function renderTable() {
    const tbody = document.getElementById('drivers-table-body');
    if (!tbody) return;

    const pageDrivers = filteredDrivers.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

    tbody.innerHTML = pageDrivers.map(driver => {
        const s = driver.status;
        const st = s === 1 || s === 'available' ? 'active' : s === 0 || s === 'busy' ? 'processing' : 'neutral';
        const statusLabel = s === 1 || s === 'available' ? 'Available' : s === 0 || s === 'busy' ? 'Busy' : 'Removed';
        const isRemoved = s === 2 || s === 'removed';
        const toggleLabel = s === 1 || s === 'available' ? 'Set Busy' : 'Set Available';
        const toggleIcon = s === 1 || s === 'available' ? 'toggle_on' : 'toggle_off';
        return `
        <tr class="hover:bg-gray-50 transition-colors group cursor-pointer">
            <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-full bg-brand-dark/10 flex items-center justify-center text-brand-dark font-bold text-xs">${escapeHtml((driver.name || 'D').charAt(0).toUpperCase())}</div>
                    <div>
                        <p class="text-sm font-bold text-gray-900">${escapeHtml(driver.name) || 'N/A'}</p>
                    </div>
                </div>
            </td>
            <td class="px-6 py-4 text-sm text-gray-500">#USR-${driver.user_id || driver.id}</td>
            <td class="px-6 py-4 text-sm text-gray-500">${escapeHtml(driver.phone)}</td>
            <td class="px-6 py-4 text-sm text-gray-500 font-bold">${escapeHtml(driver.license) || 'N/A'}</td>
            <td class="px-6 py-4">
                <span class="status-badge status-${st}">
                    <span class="dot"></span>
                    ${statusLabel}
                </span>
            </td>
            <td class="px-6 py-4 text-right">
                <div class="flex items-center justify-end gap-1">
                    ${isRemoved ? '' : `
                    <button class="p-2 text-gray-400 hover:text-brand-dark rounded-lg transition-colors" onclick="toggleDriverStatus(${driver.id})" title="${toggleLabel}">
                        <span class="material-symbols-outlined text-xl">${toggleIcon}</span>
                    </button>
                    `}
                    <button class="p-2 text-gray-400 hover:text-error rounded-lg transition-colors" onclick="deleteDriver(${driver.id})" title="Remove">
                        <span class="material-symbols-outlined text-xl">delete</span>
                    </button>
                </div>
            </td>
        </tr>
    `}).join('');

    if (pageDrivers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="px-6 py-8 text-center text-gray-500">No drivers found.</td></tr>';
    }

    const countEl = document.getElementById('driver-count');
    if (countEl) countEl.textContent = filteredDrivers.length;
    const memberEl = document.getElementById('member-count');
    if (memberEl) {
        const filterLabel = currentFilter === 'all' ? 'Members' : currentFilter === '1' ? 'Available' : currentFilter === '0' ? 'Busy' : 'Removed';
        memberEl.textContent = `${filteredDrivers.length} ${filterLabel}`;
    }
}

function renderPagination() {
    const container = document.getElementById('pagination');
    const info = document.getElementById('pagination-info');
    if (!container) return;

    const totalFiltered = filteredDrivers.length;
    const totalPages = Math.ceil(totalFiltered / PER_PAGE);

    if (totalPages <= 1) {
        container.innerHTML = '';
        if (info) info.textContent = totalFiltered > 0 ? `${totalFiltered} driver(s)` : '';
        return;
    }
    const from = (currentPage - 1) * PER_PAGE + 1;
    const to = Math.min(currentPage * PER_PAGE, totalFiltered);
    if (info) info.textContent = `Showing ${from} to ${to} of ${totalFiltered} drivers`;
    let html = '';
    if (currentPage > 1) {
        html += `<button class="pagination-btn pagination-btn-inactive" data-page="${currentPage - 1}"><span class="material-symbols-outlined">chevron_left</span></button>`;
    }
    for (let i = 1; i <= totalPages; i++) {
        const active = i === currentPage ? 'pagination-btn-active' : 'pagination-btn-inactive';
        html += `<button class="pagination-btn ${active}" data-page="${i}">${i}</button>`;
    }
    if (currentPage < totalPages) {
        html += `<button class="pagination-btn pagination-btn-inactive" data-page="${currentPage + 1}"><span class="material-symbols-outlined">chevron_right</span></button>`;
    }
    container.innerHTML = html;
}

function goToPage(page) {
    if (page < 1 || page > Math.ceil(filteredDrivers.length / PER_PAGE) || page === currentPage) return;
    currentPage = page;
    renderTable();
    renderPagination();
}

async function toggleDriverStatus(id) {
    const driver = allDrivers.find(d => d.id === id);
    if (!driver) return;
    const currentStatus = driver.status === 1 || driver.status === 'available' ? 1 : 0;
    const newStatus = currentStatus === 1 ? 0 : 1;
    const toggleLabel = newStatus === 1 ? 'Available' : 'Busy';
    try {
        const res = await api.put(`/api/admin/drivers/${id}`, {
            name: driver.name,
            phone: driver.phone,
            license: driver.license,
            status: newStatus,
        });
        if (res && res.success) {
            driver.status = newStatus;
            applyFilter();
        } else {
            alert('Failed to update driver status.');
        }
    } catch (e) {
        console.error('Toggle status failed:', e);
        alert('Failed to update driver status.');
    }
}

function openAddModal() {
    editingDriverId = null;
    document.getElementById('add-driver-overlay').classList.remove('hidden');
    document.querySelector('#add-driver-overlay h3').textContent = 'Add New Driver';
    document.getElementById('submit-add-driver').textContent = 'Save Driver';
    document.getElementById('add-driver-form').reset();
    document.getElementById('add-driver-msg').textContent = '';
    document.getElementById('add-driver-name').focus();
}

function closeAddModal() {
    editingDriverId = null;
    document.getElementById('add-driver-overlay').classList.add('hidden');
    document.getElementById('add-driver-form').reset();
    document.getElementById('add-driver-msg').textContent = '';
}

async function submitAddDriver(e) {
    e.preventDefault();
    const name = document.getElementById('add-driver-name').value.trim();
    const phone = document.getElementById('add-driver-phone').value.trim();
    const license = document.getElementById('add-driver-license').value.trim();
    const msg = document.getElementById('add-driver-msg');
    const btn = document.getElementById('submit-add-driver');

    if (!name || !phone || !license) {
        msg.textContent = 'All fields are required.';
        msg.className = 'text-xs text-error';
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Saving...';
    msg.textContent = '';

    try {
        let res;
        if (editingDriverId) {
            res = await api.put(`/api/admin/drivers/${editingDriverId}`, { name, phone, license });
        } else {
            res = await api.post('/api/admin/drivers', { name, phone, license });
        }
        if (res && res.success) {
            closeAddModal();
            currentPage = 1;
            await fetchDrivers();
        } else {
            msg.textContent = res?.message || 'Failed to save driver.';
            msg.className = 'text-xs text-error';
        }
    } catch (e) {
        msg.textContent = 'Network error.';
        msg.className = 'text-xs text-error';
    } finally {
        btn.disabled = false;
        btn.textContent = editingDriverId ? 'Update Driver' : 'Save Driver';
    }
}

async function deleteDriver(id) {
    if (!confirm('Remove this driver?')) return;
    try {
        const res = await api.delete(`/api/admin/drivers/${id}`);
        if (res && res.success) {
            const idx = allDrivers.findIndex(d => d.id === id);
            if (idx !== -1) allDrivers[idx].status = 2;
            applyFilter();
        }
        else { alert('Failed to remove driver'); }
    } catch (e) { console.error(e); }
}

    // ─── Exports needed by inline HTML event handlers ───
    window.toggleDriverStatus = toggleDriverStatus;
    window.closeAddModal = closeAddModal;
    window.deleteDriver = deleteDriver;
})();
