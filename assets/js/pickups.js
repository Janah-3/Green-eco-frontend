(function () {
    'use strict';

let currentPage = 1;
let lastPage = 1;
let totalPickups = 0;
let currentFilter = '';
const PER_PAGE = 10;

// Escapes free-text values (user/driver/factory names, addresses) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const STATUS_FILTERS = [
    { label: 'All', value: '' },
    { label: 'Pending', value: '1' },
    { label: 'Accepted', value: '2' },
    { label: 'Assigned', value: '3' },
    { label: 'On The Way', value: '4' },
    { label: 'Picked Up', value: '5' },
    { label: 'Delivered', value: '6' },
    { label: 'Completed', value: '7' },
    { label: 'Canceled', value: '8' },
];

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;
    renderFilterTabs();
    document.getElementById('tab-group')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        document.querySelectorAll('#tab-group button').forEach(b => {
            b.classList.remove('bg-white', 'shadow-sm', 'text-brand-dark', 'font-bold');
            b.classList.add('text-gray-500');
        });
        btn.classList.add('bg-white', 'shadow-sm', 'text-brand-dark', 'font-bold');
        btn.classList.remove('text-gray-500');
        currentFilter = btn.dataset.filter;
        currentPage = 1;
        fetchPickups();
    });
    document.getElementById('pagination')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-page]');
        if (btn) goToPage(parseInt(btn.dataset.page));
    });
    await fetchPickups();
});

function renderFilterTabs() {
    const group = document.getElementById('tab-group');
    if (!group) return;
    group.innerHTML = STATUS_FILTERS.map((f, i) =>
        `<button class="px-6 py-2 rounded-lg text-sm transition-all ${i === 0 ? 'bg-white shadow-sm text-brand-dark font-bold' : 'text-gray-500'}" data-filter="${f.value}">${f.label}</button>`
    ).join('');
}

async function fetchPickups() {
    const tbody = document.getElementById('pickups-table-body');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-12 text-center text-gray-500"><span class="material-symbols-outlined animate-spin text-brand-light mb-2 inline-block">progress_activity</span><p class="mt-2">Loading pickups...</p></td></tr>';
    try {
        let endpoint = `/api/admin/pickups?page=${currentPage}&per_page=${PER_PAGE}`;
        const res = await api.get(endpoint);
        const pickups = getArray(res);
        const meta = getPaginationMeta(res);
        if (meta) {
            currentPage = meta.current_page || 1;
            lastPage = meta.last_page || 1;
            totalPickups = meta.total || 0;
        } else {
            lastPage = 1;
            totalPickups = pickups.length;
        }
        const filtered = currentFilter ? pickups.filter(p => String(p.status) === currentFilter) : pickups;
        renderTable(filtered);
        renderPagination();
        updateKPIs(pickups);
    } catch (e) {
        console.error('Failed to load pickups:', e);
        tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-12 text-center text-error">Failed to load pickups.</td></tr>';
    }
}

function renderTable(pickups) {
    const tbody = document.getElementById('pickups-table-body');
    if (!tbody) return;
    tbody.innerHTML = pickups.map(p => {
        const label = pickupStatusLabel(p.status);
        const st = p.status === 7 || p.status === 6 ? 'active' : p.status === 8 ? 'cancelled' : p.status === 1 ? 'pending' : 'processing';
        return `
        <tr class="hover:bg-gray-50 transition-colors group cursor-pointer" onclick="window.location='DeliveryDetails.html?id=${p.id}'">
            <td class="px-6 py-4"><span class="font-bold text-brand-dark">#PR-${p.id}</span></td>
            <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-full bg-brand-dark/20 flex items-center justify-center text-brand-dark font-bold text-xs">${escapeHtml((p.user?.name || 'U').charAt(0).toUpperCase())}</div>
                    <div>
                        <p class="font-bold text-sm">${escapeHtml(p.user?.name) || 'User ' + p.user_id}</p>
                        <p class="text-xs text-gray-500">${escapeHtml(p.user?.email)}</p>
                    </div>
                </div>
            </td>
            <td class="px-6 py-4">
                <div class="max-w-[180px]">
                    <p class="text-sm truncate">${escapeHtml(p.address?.street)}</p>
                    <p class="text-xs text-gray-500">${escapeHtml(p.address?.city)}${p.address?.government ? ', ' + escapeHtml(p.address.government) : ''}</p>
                </div>
            </td>
            <td class="px-6 py-4">
                <div>
                    <p class="text-sm font-semibold">${(p.date || '').split('T')[0]}</p>
                    <p class="text-xs text-gray-500">${escapeHtml(p.time_slot)}</p>
                </div>
            </td>
            <td class="px-6 py-4">
                <span class="status-badge status-${st}"><span class="dot"></span>${label}</span>
            </td>
            <td class="px-6 py-4">
                <div class="flex flex-col gap-1">
                    ${p.driver ? `<span class="text-xs font-bold text-gray-900">Driver: ${escapeHtml(p.driver.name) || p.driver_id}</span>` : '<span class="text-xs italic text-gray-500/60">Unassigned</span>'}
                    ${p.recycling_factory ? `<span class="text-xs font-bold text-gray-900">Factory: ${escapeHtml(p.recycling_factory.name) || p.factory_id}</span>` : '<span class="text-xs italic text-gray-500/60">No Factory</span>'}
                </div>
            </td>
            <td class="px-6 py-4 text-right">
                <div class="flex justify-end gap-2">
                    ${renderActionBtns(p)}
                </div>
            </td>
        </tr>`;
    }).join('');
    if (pickups.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-12 text-center text-gray-500">No pickups found.</td></tr>';
    }
}

function renderActionBtns(p) {
    if (p.status === 1) {
        return `<button class="btn btn-primary inline-flex items-center no-underline text-xs py-1 px-3" onclick="event.stopPropagation(); doAction(${p.id},'accept')">Accept</button>
                <button class="btn btn-ghost text-xs py-1 px-3" onclick="event.stopPropagation(); doAction(${p.id},'reject')">Reject</button>`;
    }
    if (p.status >= 2 && p.status <= 6) {
        const nextMap = { 2: { label: 'Assign Driver', ep: '' }, 3: { label: 'On The Way', ep: 'status' }, 4: { label: 'Picked Up', ep: 'status' }, 5: { label: 'Delivered', ep: 'status' }, 6: { label: 'Complete', ep: 'status' } };
        const next = nextMap[p.status];
        if (next) {
            const statusVal = p.status + 1;
            return `<button class="btn btn-primary text-xs py-1 px-3" onclick="event.stopPropagation(); doAction(${p.id},'status',${statusVal})">${next.label}</button>`;
        }
    }
    return '<span class="text-xs text-gray-400 italic">—</span>';
}

async function doAction(id, action, statusVal) {
    try {
        let ep, payload = {};
        if (action === 'accept') { ep = `/api/admin/pickups/${id}/accept`; }
        else if (action === 'reject') { ep = `/api/admin/pickups/${id}/reject`; }
        else if (action === 'status') { ep = `/api/admin/pickups/${id}/status`; payload = { status: statusVal }; }
        else return;
        const res = await api.patch(ep, payload);
        if (res?.success !== false && (res?.id || res?.data?.id)) { location.reload(); }
        else { alert(res?.message || 'Action failed'); }
    } catch (e) { console.error(e); alert('Action failed'); }
}

function renderPagination() {
    const container = document.getElementById('pagination');
    const info = document.getElementById('pagination-info');
    if (!container) return;
    if (lastPage <= 1) {
        container.innerHTML = '';
        if (info) info.textContent = totalPickups > 0 ? `${totalPickups} pickup(s)` : '';
        return;
    }
    const from = (currentPage - 1) * PER_PAGE + 1;
    const to = Math.min(currentPage * PER_PAGE, totalPickups);
    if (info) info.textContent = `Showing ${from} to ${to} of ${totalPickups} pickups`;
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
    fetchPickups();
}

function updateKPIs(pickups) {
    const total = pickups.length;
    const pending = pickups.filter(p => p.status === 1).length;
    const onWay = pickups.filter(p => p.status === 4).length;
    const completed = pickups.filter(p => p.status === 7).length;
    const rate = total > 0 ? ((completed / total) * 100).toFixed(1) : 0;
    const kpiEls = document.querySelectorAll('.kpi-card h3');
    if (kpiEls.length >= 4) {
        kpiEls[0].textContent = total;
        kpiEls[1].textContent = pending;
        kpiEls[2].textContent = onWay;
        if (kpiEls[3]) kpiEls[3].textContent = rate + '%';
    }
}

    // ─── Exports needed by inline HTML event handlers ───
    window.doAction = doAction;
})();
