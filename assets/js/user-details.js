(function () {
    'use strict';

// Escapes free-text values (address label/street, waste category names) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;

    // --- Read ?id= from URL ---
    const params = new URLSearchParams(window.location.search);
    const userId = params.get('id');
    if (!userId) return showError('No user ID in URL.');

    // --- Fetch user + pickups in parallel ---
    const [userRes, pickupsRes] = await Promise.all([
        api.get(`/admin/users/${userId}`),
        api.get(`/admin/pickups?per_page=100`)
    ]);

    const user = userRes?.data;
    if (!user) return showError('User not found.');
    user.isActive = user.is_active ?? user.isActive ?? true;

    // Pickups filtered to this user
    const allPickups = getArray(pickupsRes);
    const pickups   = allPickups.filter(p => p.user_id === user.id);

    // Addresses: pull from the pickups' address objects (unique by id)
    const addrMap = {};
    pickups.forEach(p => { if (p.address) addrMap[p.address.id] = p.address; });
    const addresses = Object.values(addrMap);

    renderProfile(user);
    renderStats(user, pickups);
    renderAddresses(addresses);
    renderPickups(pickups, 'all');

    // Suspend / Activate button
    const suspendBtn = document.getElementById('suspend-btn');
    suspendBtn.classList.remove('hidden');
    updateSuspendBtn(user.isActive);
    suspendBtn.addEventListener('click', async () => {
        const activate = !user.isActive;
        const endpoint = activate
            ? `/admin/users/${user.id}/activate`
            : `/admin/users/${user.id}/suspend`;
        const res = await api.patch(endpoint);
        const payload = res?.data ?? res;
        if (res && res.success === true) {
            user.isActive = activate;
            user.is_active = activate;
            updateSuspendBtn(user.isActive);
            renderProfile(user);
        } else {
            alert('Failed to update status.');
        }
    });

    document.getElementById('loading-state').classList.add('hidden');
    document.getElementById('user-content').classList.remove('hidden');
});

// ─── Render helpers ────────────────────────────────────────────────────────────

function renderProfile(user) {
    set('page-title',       user.name || '—');
    set('user-name',        user.name || '—');
    set('user-email',       user.email || '—');
    set('user-phone',       user.phone || '—');
    set('user-id-label',    `#USR-${user.id}`);
    set('user-points',      (user.points ?? 0).toLocaleString());

    const since = user.created_at
        ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        : '—';
    set('user-since', since);

    // Avatar
    const avatar = document.getElementById('user-avatar');
    if (user.photo) {
        avatar.src = `http://127.0.0.1:8000/storage/${user.photo}`;
        avatar.onerror = () => { avatar.src = avatarFallback(user.name); };
    } else {
        avatar.src = avatarFallback(user.name);
    }

    // Status dot
    const dot = document.getElementById('status-dot');
    dot.className = `absolute bottom-1 right-1 w-6 h-6 border-2 border-white rounded-full ${user.isActive ? 'bg-success' : 'bg-error'}`;

    // Status badge
    const badge = document.getElementById('user-status-badge');
    badge.textContent = user.isActive ? 'Active' : 'Suspended';
    badge.className = `px-3 py-1 rounded-lg text-xs font-bold uppercase ${user.isActive ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`;
}

function renderStats(user, pickups) {
    const totalKg = pickups.reduce((sum, p) =>
        sum + (p.pickup_items || []).reduce((s, i) => s + (parseFloat(i.weight_kg) || 0), 0), 0);
    const delivered = pickups.filter(p => p.status === 3).length;
    const pending   = pickups.filter(p => [1, 2, 7].includes(p.status)).length;

    set('user-total-kg',           totalKg > 0 ? totalKg.toFixed(1) : '0');
    set('user-total-pickups',      pickups.length);
    set('user-completed-pickups',  delivered);
    set('user-pending-pickups',    pending);
}

function renderAddresses(addresses) {
    const grid = document.getElementById('addresses-grid');
    if (!addresses.length) {
        grid.innerHTML = '<p class="text-gray-400 text-sm col-span-3">No saved addresses found.</p>';
        return;
    }
    const iconFor = label => {
        const l = (label || '').toLowerCase();
        if (l.includes('home'))   return 'home';
        if (l.includes('work') || l.includes('office')) return 'work';
        return 'location_on';
    };
    grid.innerHTML = addresses.map(a => `
        <div class="bg-white shadow-md border border-gray-100 rounded-lg p-5 flex gap-4">
            <div class="w-12 h-12 bg-brand-dark/10 rounded-lg flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-brand-dark">${iconFor(a.label)}</span>
            </div>
            <div class="space-y-1">
                <h5 class="font-bold">${escapeHtml(a.label) || 'Address'}</h5>
                <p class="text-body-md text-gray-500">${escapeHtml(a.street)}</p>
                ${a.apartment_num ? `<p class="text-body-md text-gray-500">Apt ${escapeHtml(a.apartment_num)}${a.floor_num ? ', Floor ' + escapeHtml(a.floor_num) : ''}</p>` : ''}
                <p class="text-xs text-gray-500 mt-1">Gov: ${escapeHtml(a.government || a.city) || '—'}</p>
            </div>
        </div>
    `).join('');
}

// Keep all pickups in memory for client-side filtering
let _allPickups = [];

function renderPickups(pickups, filter) {
    _allPickups = pickups;
    applyPickupFilter(filter);
}

window.filterHistory = function(filter) {
    ['all','delivered','pending'].forEach(f => {
        const btn = document.getElementById(`filter-${f}`);
        if (btn) btn.className = f === filter ? 'btn btn-ghost text-brand-dark' : 'btn btn-ghost';
    });
    applyPickupFilter(filter);
};

function applyPickupFilter(filter) {
    let rows = _allPickups;
    if (filter === 'delivered') rows = rows.filter(p => p.status === 6);
    if (filter === 'pending')   rows = rows.filter(p => [1, 2].includes(p.status));

    const tbody = document.getElementById('pickups-tbody');
    if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="px-6 py-8 text-center text-gray-400">No pickups found.</td></tr>`;
        set('pickups-count', 'No pickups found.');
        return;
    }

    tbody.innerHTML = rows.map(p => {
        const label = statusLabel(p.status);
        const badgeCls = {
            'Completed': 'bg-success/10 text-success',
            'Delivered': 'bg-success/10 text-success',
            'Pending':   'bg-warning-amber/10 text-warning-amber',
            'Accepted':  'bg-brand-dark/10 text-brand-dark',
            'Assigned':  'bg-blue-100 text-blue-700',
            'On The Way':'bg-brand-blue/10 text-brand-blue',
            'Picked Up': 'bg-brand-blue/10 text-brand-blue',
            'Canceled':  'bg-gray-100 text-gray-500',
        }[label] || 'bg-gray-100 text-gray-500';

        const items = (p.pickup_items || []).map(i =>
            `<span class="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-[11px] font-bold">${i.weight_kg}kg ${escapeHtml(i.waste_category?.name)}</span>`
        ).join(' ');

        const date = p.date ? p.date.split('T')[0] : '—';

        return `
        <tr class="hover:bg-gray-50 transition-colors">
            <td class="px-6 py-4 font-data-mono font-bold text-brand-dark">#PR-${p.id}</td>
            <td class="px-6 py-4 text-gray-500 text-sm">${date}</td>
            <td class="px-6 py-4">
                <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${badgeCls}">
                    ${label}
                </span>
            </td>
            <td class="px-6 py-4">
                ${items || '<span class="text-gray-400 text-xs italic">No items</span>'}
            </td>
            <td class="px-6 py-4 text-gray-500 text-sm">${p.total_points_earned ?? 0}</td>
        </tr>`;
    }).join('');

    set('pickups-count', `Showing ${rows.length} of ${_allPickups.length} pickups`);
}

// ─── Utilities ─────────────────────────────────────────────────────────────────

function set(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function avatarFallback(name) {
    const initials = (name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(initials)}&background=1a3c5e&color=fff&size=128`;
}

function updateSuspendBtn(isActive) {
    const icon  = document.getElementById('suspend-icon');
    const label = document.getElementById('suspend-label');
    if (icon)  icon.textContent  = isActive ? 'lock' : 'lock_open';
    if (label) label.textContent = isActive ? 'Suspend User' : 'Activate User';
}

function showError(msg) {
    document.getElementById('loading-state').classList.add('hidden');
    document.getElementById('error-state').classList.remove('hidden');
    const el = document.getElementById('error-msg');
    if (el) el.textContent = msg;
}

})();
