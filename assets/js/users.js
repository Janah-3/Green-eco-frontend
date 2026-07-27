(function () {
    'use strict';

let allUsers = [];
let currentPage = 1;
const perPage = 10;

// Escapes free-text values (user-entered name/email/phone) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;
    
    document.getElementById('searchInput').addEventListener('input', () => { currentPage = 1; renderTable(); });
    document.getElementById('statusFilter').addEventListener('change', () => { currentPage = 1; renderTable(); });
    document.getElementById('roleFilter').addEventListener('change', () => { currentPage = 1; renderTable(); });
    
    try {
        const res = await api.get('/api/admin/users?per_page=1000');
        allUsers = getArray(res);
        allUsers.forEach(u => { u.isActive = u.is_active ?? u.isActive ?? true; });
        renderTable();
    } catch (e) {
        console.error('Failed to load users:', e);
    }
});

function renderTable() {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;

    // Filters
    const search = document.getElementById('searchInput').value.toLowerCase();
    const statusVal = document.getElementById('statusFilter').value;
    const roleVal = document.getElementById('roleFilter').value;

    let filtered = allUsers.filter(u => {
        const matchSearch = (u.name || '').toLowerCase().includes(search) || (u.email || '').toLowerCase().includes(search);
        let matchStatus = true;
        if (statusVal === 'Active') matchStatus = u.isActive === true;
        if (statusVal === 'Suspended') matchStatus = u.isActive === false;
        let matchRole = true;
        if (roleVal !== 'All Roles') matchRole = (u.role || 'user') === roleVal.toLowerCase();
        
        return matchSearch && matchStatus && matchRole;
    });

    // Pagination
    const total = filtered.length;
    const totalPages = Math.ceil(total / perPage) || 1;
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const start = (currentPage - 1) * perPage;
    const end = start + perPage;
    const paginated = filtered.slice(start, end);

    tbody.innerHTML = paginated.map(user => `
        <tr class="hover:bg-gray-50 transition-colors cursor-pointer" onclick="window.location='UserDetails.html?id=${user.id}'">
            <td class="px-6 py-4 font-data-mono text-gray-500 text-sm">#${user.id}</td>
            <td class="px-6 py-4">
                <div class="flex items-center space-x-3">
                    <div class="w-10 h-10 rounded-full bg-brand-dark/10 text-brand-dark flex items-center justify-center font-bold text-xs">${escapeHtml((user.name || '?').charAt(0).toUpperCase())}</div>
                    <span class="font-bold text-gray-900">${escapeHtml(user.name) || 'N/A'}</span>
                </div>
            </td>
            <td class="px-6 py-4 text-gray-500 text-sm">${escapeHtml(user.email)}</td>
            <td class="px-6 py-4 text-gray-500 text-sm">${escapeHtml(user.phone)}</td>
            <td class="px-6 py-4">
                <span class="bg-brand-dark/10 text-brand-dark px-3 py-1 rounded-full text-xs font-bold ${user.role === 'admin' || user.role === 'super_admin' ? 'bg-brand-dark text-white' : ''}">${user.role || 'user'}</span>
            </td>
            <td class="px-6 py-4">
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${user.isActive ? 'bg-success text-white' : 'bg-error text-white'}">
                    <span class="w-1.5 h-1.5 rounded-full bg-white"></span>
                    ${user.isActive ? 'Active' : 'Suspended'}
                </span>
            </td>
            <td class="px-6 py-4 text-right">
                <div class="flex items-center justify-end space-x-1">
                    ${(user.role !== 'admin' && user.role !== 'super_admin') ? `
                    <button class="p-2 text-amber-500 hover:text-amber-600 transition-colors" onclick="event.stopPropagation(); assignAdmin(${user.id})" title="Assign Admin">
                        <span class="material-symbols-outlined text-xl">shield_person</span>
                    </button>
                    ` : ''}
                    <button class="p-2 text-gray-400 hover:text-brand-dark transition-colors" onclick="event.stopPropagation(); toggleUserStatus(${user.id}, ${!user.isActive})" title="${user.isActive ? 'Suspend' : 'Activate'}">
                        <span class="material-symbols-outlined text-xl">${user.isActive ? 'lock' : 'lock_open'}</span>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    if (paginated.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-8 text-center text-gray-500">No users found.</td></tr>';
    }

    renderPagination(total, start, end);
}

function renderPagination(total, start, end) {
    const container = document.getElementById('pagination-container');
    if (!container) return;

    if (total === 0) {
        container.innerHTML = `<p class="text-xs text-gray-500">Showing <span class="font-bold">0</span> of <span class="font-bold">0</span> users</p>`;
        return;
    }

    const totalPages = Math.ceil(total / perPage);
    const showingEnd = Math.min(end, total);
    
    let html = `
        <div class="px-6 py-4 bg-gray-50 flex items-center justify-between w-full">
            <p class="text-xs text-gray-500">Showing <span class="font-bold">${start + 1}-${showingEnd}</span> of <span class="font-bold">${total}</span> users</p>
            <div class="flex items-center space-x-2">
                <button onclick="goToPage(${currentPage - 1})" class="w-10 h-10 flex items-center justify-center rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50 transition-all disabled:opacity-30" ${currentPage === 1 ? 'disabled' : ''}>
                    <span class="material-symbols-outlined" data-icon="chevron_left">chevron_left</span>
                </button>
    `;

    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
            if (i === currentPage) {
                html += `<button class="w-10 h-10 flex items-center justify-center rounded-lg bg-brand-dark text-white font-bold text-sm">${i}</button>`;
            } else {
                html += `<button onclick="goToPage(${i})" class="w-10 h-10 flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 text-sm font-medium">${i}</button>`;
            }
        } else if (i === currentPage - 2 || i === currentPage + 2) {
            html += `<span class="text-gray-400">...</span>`;
        }
    }

    html += `
                <button onclick="goToPage(${currentPage + 1})" class="w-10 h-10 flex items-center justify-center rounded-lg border border-gray-200 text-gray-400 hover:bg-gray-50 transition-all disabled:opacity-30" ${currentPage === totalPages ? 'disabled' : ''}>
                    <span class="material-symbols-outlined" data-icon="chevron_right">chevron_right</span>
                </button>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

window.goToPage = function(page) {
    currentPage = page;
    renderTable();
};

async function assignAdmin(userId) {
    if (!confirm('Assign admin privileges to this user?')) return;
    try {
        const res = await api.post(`/api/admins/assign/${userId}`);
        if (res && res.success === true) {
            const user = allUsers.find(u => u.id === userId);
            if (user) user.role = 'admin';
            renderTable();
        } else {
            alert(res?.message || 'Failed to assign admin');
        }
    } catch (e) {
        console.error('Assign admin failed:', e);
    }
}

async function toggleUserStatus(userId, activate) {
    if (!confirm(activate ? 'Activate this user?' : 'Suspend this user?')) return;
    try {
        const endpoint = activate ? `/api/admin/users/${userId}/activate` : `/api/admin/users/${userId}/suspend`;
        const res = await api.patch(endpoint);
        if (res && res.success === true) {
            const user = allUsers.find(u => u.id === userId);
            if (user) { user.isActive = activate; user.is_active = activate; }
            renderTable();
        } else {
            alert(res?.message || 'Failed to update user status');
        }
    } catch (e) {
        console.error('Status update failed:', e);
    }
}

    // ─── Exports needed by inline HTML event handlers ───
    window.assignAdmin = assignAdmin;
    window.toggleUserStatus = toggleUserStatus;
})();
