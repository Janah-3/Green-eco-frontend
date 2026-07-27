(function () {
    'use strict';

let editingVoucherId = null;
let currentPage = 1;
let currentFilter = 'all';
let allVouchers = [];

// Escapes free-text values (voucher code, user name) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;
    document.getElementById('voucher-save-btn')?.addEventListener('click', submitVoucher);
    const modal = document.getElementById('voucherModal');
    modal?.addEventListener('click', (e) => {
        if (e.target === modal) closeVoucherModal();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeVoucherModal();
    });
    await fetchAllVouchers();
});

function setFilter(filter, btn) {
    currentFilter = filter;
    currentPage = 1;
    btn.parentElement.querySelectorAll('button').forEach(b => {
        b.className = 'px-4 py-2 rounded-full bg-gray-100 text-gray-500 hover:bg-brand-dark/10 text-sm font-bold transition-colors';
    });
    btn.className = 'px-4 py-2 rounded-full bg-brand-dark text-white text-sm font-bold';
    renderVouchers();
}

function voucherStatus(v) {
    if (v.expiry_date && new Date(v.expiry_date) < new Date()) return 'Expired';
    if (v.deleted_at) return 'Redeemed';
    return 'Active';
}

async function fetchAllVouchers() {
    try {
        const res = await api.get('/api/admin/vouchers?page=1&per_page=500');
        allVouchers = getArray(res);
        renderVouchers();
    } catch (e) {
        console.error('Failed to load vouchers:', e);
    }
}

function renderVouchers() {
    const filtered = currentFilter === 'all' ? allVouchers : allVouchers.filter(v => voucherStatus(v) === currentFilter);
    const perPage = 15;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * perPage;
    const pageItems = filtered.slice(startIdx, startIdx + perPage);
    const tbody = document.getElementById('vouchers-table-body');
    if (!tbody) return;
    tbody.innerHTML = pageItems.map(v => {
        const valueDisplay = v.type === 'percent' ? `${v.value}%` : `${v.value} EGP`;
        const typeDisplay = v.type === 'percent' ? 'Percentage' : 'Flat Discount';
        const status = voucherStatus(v);
        const statusClass = status === 'Active' ? 'active' : status === 'Expired' ? 'expired' : 'redeemed';
        return `
        <tr class="hover:bg-gray-50 transition-colors cursor-pointer" onclick="editVoucher(${v.id})">
            <td class="px-6 py-4 font-bold text-brand-dark">#VC-${v.id}</td>
            <td class="px-6 py-4">
                <span class="bg-brand-dark/10 text-brand-dark px-3 py-1.5 rounded-lg font-bold border border-brand-dark/20">${escapeHtml(v.code) || 'N/A'}</span>
            </td>
            <td class="px-6 py-4">
                <p class="font-bold text-gray-900">${valueDisplay}</p>
                <p class="text-xs text-gray-500">${typeDisplay}</p>
            </td>
            <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-full bg-brand-dark/10 flex items-center justify-center font-bold text-brand-dark text-xs">${escapeHtml((v.user?.name || '?').charAt(0).toUpperCase())}</div>
                    <span>${escapeHtml(v.user?.name) || 'User ' + v.user_id}</span>
                </div>
            </td>
            <td class="px-6 py-4 text-gray-500">${(v.expiry_date || '').split('T')[0]}</td>
            <td class="px-6 py-4">
                <span class="status-badge status-${statusClass}">
                    <span class="dot"></span>
                    ${status}
                </span>
            </td>
            <td class="px-6 py-4 text-right">
                <button class="btn btn-ghost text-brand-dark p-1" onclick="event.stopPropagation(); editVoucher(${v.id})" title="Edit">
                    <span class="material-symbols-outlined text-lg">edit</span>
                </button>
                <button class="btn btn-ghost p-1 ${v.deleted_at ? 'text-success' : 'text-error'}" onclick="event.stopPropagation(); toggleVoucher(${v.id})" title="${v.deleted_at ? 'Restore' : 'Deactivate'}">
                    <span class="material-symbols-outlined text-lg">${v.deleted_at ? 'undo' : 'delete'}</span>
                </button>
            </td>
        </tr>
    `}).join('');
    updatePaginationUI(filtered.length, totalPages);
}

function updatePaginationUI(totalFiltered, totalPages) {
    const info = document.getElementById('voucher-pagination-info');
    if (info) {
        const start = totalFiltered === 0 ? 0 : (currentPage - 1) * 15 + 1;
        const end = Math.min(start + 15 - 1, totalFiltered);
        info.innerHTML = `Showing <span class="font-bold text-gray-900">${start} - ${end}</span> of <span class="font-bold text-gray-900">${totalFiltered}</span> vouchers`;
    }
    const container = document.getElementById('voucher-pagination');
    if (!container) return;
    let html = '';
    html += `<button class="pagination-btn pagination-btn-inactive" ${currentPage <= 1 ? 'disabled' : ''} onclick="goToPage(${currentPage - 1})"><span class="material-symbols-outlined">chevron_left</span></button>`;
    for (let i = Math.max(1, currentPage - 2); i <= Math.min(totalPages, currentPage + 2); i++) {
        html += `<button class="pagination-btn ${i === currentPage ? 'pagination-btn-active' : 'pagination-btn-inactive'}" onclick="goToPage(${i})">${i}</button>`;
    }
    if (totalPages > currentPage + 2) {
        html += `<span class="px-2 text-gray-400">...</span>`;
        html += `<button class="pagination-btn pagination-btn-inactive" onclick="goToPage(${totalPages})">${totalPages}</button>`;
    }
    html += `<button class="pagination-btn pagination-btn-inactive" ${currentPage >= totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage + 1})"><span class="material-symbols-outlined">chevron_right</span></button>`;
    container.innerHTML = html;
}

function goToPage(page) {
    currentPage = page;
    renderVouchers();
}

function openVoucherModal() {
    editingVoucherId = null;
    document.getElementById('voucher-code').value = '';
    document.getElementById('voucher-type').value = 'fixed';
    document.getElementById('voucher-value').value = '';
    document.getElementById('voucher-expiry').value = '';
    document.getElementById('voucher-user-id').value = '';
    document.getElementById('voucher-msg').textContent = '';
    document.getElementById('voucher-modal-title').textContent = 'Create New Voucher';
    document.getElementById('voucher-save-btn').textContent = 'Create Voucher';
    document.getElementById('voucherModal').classList.remove('hidden');
}

function closeVoucherModal() {
    editingVoucherId = null;
    document.getElementById('voucherModal').classList.add('hidden');
}

async function editVoucher(id) {
    editingVoucherId = id;
    try {
        const res = await api.get(`/api/admin/vouchers/${id}`);
        if (res?.success && res.data) {
            const v = res.data;
            document.getElementById('voucher-code').value = v.code || '';
            document.getElementById('voucher-type').value = v.type || 'fixed';
            document.getElementById('voucher-value').value = v.value || '';
            document.getElementById('voucher-expiry').value = (v.expiry_date || '').split('T')[0];
            document.getElementById('voucher-user-id').value = v.user?.id || v.user_id || '';
            document.getElementById('voucher-msg').textContent = '';
            document.getElementById('voucher-modal-title').textContent = 'Edit Voucher';
            document.getElementById('voucher-save-btn').textContent = 'Update Voucher';
            document.getElementById('voucherModal').classList.remove('hidden');
        }
    } catch (e) {
        console.error('Failed to load voucher:', e);
    }
}

async function toggleVoucher(id) {
    try {
        const res = await api.delete(`/api/admin/vouchers/${id}`);
        if (res && res.success) {
            await fetchAllVouchers();
        }
    } catch (e) {
        console.error('Failed to toggle voucher:', e);
    }
}

async function submitVoucher() {
    const code = document.getElementById('voucher-code').value.trim();
    const type = document.getElementById('voucher-type').value;
    const value = document.getElementById('voucher-value').value;
    const expiry_date = document.getElementById('voucher-expiry').value;
    const user_id = document.getElementById('voucher-user-id').value;
    const msg = document.getElementById('voucher-msg');
    const btn = document.getElementById('voucher-save-btn');

    if (!code || !value || !expiry_date || !user_id) {
        msg.textContent = 'All fields required.';
        msg.className = 'text-xs text-error';
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Saving...';
    msg.textContent = '';

    const payload = { code, type, value: parseFloat(value), expiry_date, user_id: parseInt(user_id) };

    try {
        let res;
        if (editingVoucherId) {
            res = await api.put(`/api/admin/vouchers/${editingVoucherId}`, payload);
        } else {
            res = await api.post('/api/admin/vouchers', payload);
        }
        if (res && res.success) {
            closeVoucherModal();
            await fetchAllVouchers();
        } else {
            const errMsg = res?.message || res?.errors?.code?.join(', ') || 'Failed to save voucher.';
            msg.textContent = errMsg;
            msg.className = 'text-xs text-error';
        }
    } catch (e) {
        msg.textContent = 'Network error.';
        msg.className = 'text-xs text-error';
    } finally {
        btn.disabled = false;
        if (!editingVoucherId) btn.textContent = 'Create Voucher';
        else btn.textContent = 'Update Voucher';
    }
}

    // ─── Exports needed by inline HTML event handlers ───
    window.toggleVoucher = toggleVoucher;
    window.goToPage = goToPage;
    window.editVoucher = editVoucher;
    window.closeVoucherModal = closeVoucherModal;
    window.openVoucherModal = openVoucherModal;
    window.setFilter = setFilter;
})();
