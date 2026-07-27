(function () {
    'use strict';

// Escapes free-text values (address, factory, waste category names) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;

    const params   = new URLSearchParams(window.location.search);
    const pickupId = params.get('id');
    if (!pickupId) return showError('No pickup ID in URL.');

    const res = await api.get(`/api/admin/pickups/${pickupId}`);

    // Backend returns the pickup directly or wrapped in data
    const pickup = res?.data ?? res;
    if (!pickup || !pickup.id) return showError('Pickup not found.');

    renderAll(pickup);

    document.getElementById('loading-state').classList.add('hidden');
    document.getElementById('pickup-content').classList.remove('hidden');
});

// ─── Master render ──────────────────────────────────────────────────────────────

function renderAll(p) {
    // Title / status
    set('pickup-id-title', `#PR-${p.id}`);
    set('pickup-date',      (p.date || '').split('T')[0] || '—');
    set('pickup-time-slot', p.time_slot || '—');

    const label = pickupStatusLabel(p.status);
    const badgeMap = {
        6: 'status-active', 7: 'status-active',
        1: 'status-pending',
        4: 'status-processing',
        2: 'status-processing', 3: 'status-processing', 5: 'status-processing',
        8: 'status-cancelled',
    };
    const badge = document.getElementById('pickup-status-badge');
    badge.textContent = label;
    badge.className = `status-badge ${badgeMap[p.status] || ''}`;

    // KPIs
    const items   = p.pickup_items || p.pickupItems || [];
    const totalKg = items.reduce((s, i) => s + (parseFloat(i.weight_kg) || 0), 0);
    const cats    = [...new Set(items.map(i => i.waste_category?.name).filter(Boolean))];

    set('kpi-weight',     totalKg > 0 ? totalKg.toFixed(1) : '0');
    set('kpi-points',     (p.total_points_earned ?? 0).toLocaleString());
    set('kpi-categories', cats.length || items.length || '—');
    set('kpi-driver',     p.driver?.name || (p.driver_id ? `Driver #${p.driver_id}` : 'Unassigned'));

    // User
    const u = p.user || {};
    const initials = (u.name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    set('user-avatar-initials', initials);
    set('detail-user-name',     u.name  || `User #${p.user_id}`);
    set('detail-user-email',    u.email || '—');
    set('detail-user-phone',    u.phone || '—');
    set('detail-user-id',       `#USR-${p.user_id}`);
    const userLink = document.getElementById('detail-user-link');
    if (userLink && p.user_id) userLink.href = `UserDetails.html?id=${p.user_id}`;

    // Address
    const addrEl = document.getElementById('address-block');
    const a = p.address;
    if (a) {
        addrEl.innerHTML = `
            <p class="font-bold text-gray-900">${escapeHtml(a.label) || 'Address'}</p>
            <p class="text-gray-600">${escapeHtml(a.street)}</p>
            ${a.apartment_num ? `<p class="text-gray-500">Apt ${escapeHtml(a.apartment_num)}${a.floor_num ? ', Floor ' + escapeHtml(a.floor_num) : ''}</p>` : ''}
            <p class="text-gray-500">${escapeHtml(a.government || a.city)}</p>
        `;
    }

    // Factory
    const factEl = document.getElementById('factory-block');
    const f = p.recycling_factory;
    if (f) {
        factEl.innerHTML = `
            <p class="font-bold text-gray-900">${escapeHtml(f.name) || `Factory #${p.factory_id}`}</p>
            ${f.type   ? `<p class="text-gray-500 text-xs uppercase font-bold mt-0.5">${escapeHtml(f.type)}</p>` : ''}
            ${f.phone  ? `<p class="text-gray-500 mt-1">${escapeHtml(f.phone)}</p>` : ''}
            ${f.address? `<p class="text-gray-500">${escapeHtml(f.address)}</p>` : ''}
        `;
    } else if (p.factory_id) {
        factEl.innerHTML = `<p class="font-semibold">Factory #${p.factory_id}</p>`;
    }

    // Pre-fill assign inputs
    if (p.driver_id)  document.getElementById('assign-driver-id').value  = p.driver_id;
    if (p.factory_id) document.getElementById('assign-factory-id').value = p.factory_id;

    // Waste items table
    renderItems(items);

    // Status actions
    renderActions(p);

    // Assign button
    document.getElementById('assign-btn').addEventListener('click', () => assignResources(p.id));
}

function renderItems(items) {
    const tbody = document.getElementById('items-tbody');
    if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="4" class="px-6 py-6 text-center text-gray-400 italic">No waste items recorded for this pickup.</td></tr>`;
        return;
    }
    tbody.innerHTML = items.map(item => {
        const cat  = escapeHtml(item.waste_category?.name) || `Cat #${item.waste_category_id}`;
        const pts  = item.waste_category?.points_per_kg ?? '—';
        const kg   = parseFloat(item.weight_kg) || 0;
        const sub  = pts !== '—' ? (kg * pts).toFixed(0) + ' pts' : '—';
        return `
        <tr class="hover:bg-gray-50 transition-colors">
            <td class="px-6 py-4">
                <span class="inline-flex items-center gap-1.5 bg-brand-dark/5 text-brand-dark px-3 py-1 rounded-full text-sm font-bold">
                    <span class="material-symbols-outlined text-[14px]">recycling</span>
                    ${cat}
                </span>
            </td>
            <td class="px-6 py-4 font-bold text-gray-900">${kg} kg</td>
            <td class="px-6 py-4 text-gray-500">${pts !== '—' ? pts + ' pts' : '—'}</td>
            <td class="px-6 py-4 text-gray-700 font-semibold">${sub}</td>
        </tr>`;
    }).join('');
}

const PSTATUS = { Pending: 1, Accepted: 2, Assigned: 3, OnTheWay: 4, PickedUp: 5, Delivered: 6, Completed: 7, Canceled: 8 };

function renderActions(p) {
    const panel = document.getElementById('actions-panel');
    const note  = document.getElementById('action-note');
    const btns  = [];

    if (p.status === PSTATUS.Pending) {
        btns.push(actionBtn('check_circle', 'Accept Pickup', 'btn-primary', () => doAction(p.id, 'accept')));
        btns.push(actionBtn('cancel', 'Reject', 'btn-ghost text-error', () => doAction(p.id, 'reject')));
    }
    if (p.status === PSTATUS.Accepted || p.status === PSTATUS.Assigned) {
        btns.push(actionBtn('local_shipping', 'Mark On The Way', 'btn-primary', () => doAction(p.id, 'status', PSTATUS.OnTheWay)));
    }
    if (p.status === PSTATUS.OnTheWay) {
        btns.push(actionBtn('inventory_2', 'Mark Picked Up', 'btn-primary', () => doAction(p.id, 'status', PSTATUS.PickedUp)));
    }
    if (p.status === PSTATUS.PickedUp) {
        btns.push(actionBtn('checklist', 'Mark Delivered', 'btn-primary', () => doAction(p.id, 'status', PSTATUS.Delivered)));
    }
    if (p.status === PSTATUS.Delivered) {
        btns.push(actionBtn('task_alt', 'Mark Completed', 'btn-primary', () => doAction(p.id, 'status', PSTATUS.Completed)));
    }

    if (btns.length) {
        panel.innerHTML = '';
        btns.forEach(b => panel.appendChild(b));
        note.textContent = '';
    } else {
        panel.innerHTML = `<p class="text-gray-400 text-sm">No actions for status: <strong>${pickupStatusLabel(p.status)}</strong></p>`;
    }
}

function actionBtn(icon, label, cls, fn) {
    const btn = document.createElement('button');
    btn.className = `btn ${cls} flex items-center gap-2`;
    btn.innerHTML = `<span class="material-symbols-outlined text-[18px]">${icon}</span>${label}`;
    btn.addEventListener('click', fn);
    return btn;
}

async function doAction(id, action, statusVal) {
    let ep, payload = {};
    if (action === 'accept') { ep = `/api/admin/pickups/${id}/accept`; }
    else if (action === 'reject') { ep = `/api/admin/pickups/${id}/reject`; }
    else if (action === 'status') { ep = `/api/admin/pickups/${id}/status`; payload = { status: statusVal }; }
    else return;
    const res = await api.patch(ep, payload);
    if (res?.success !== false && (res?.id || res?.data?.id)) {
        location.reload();
    } else {
        alert(res?.message || `Action failed.`);
    }
}

async function assignResources(pickupId) {
    const driverId  = parseInt(document.getElementById('assign-driver-id').value)  || null;
    const factoryId = parseInt(document.getElementById('assign-factory-id').value) || null;
    const msg       = document.getElementById('assign-msg');

    msg.textContent = 'Saving…';
    try {
        if (factoryId) {
            const fRes = await api.post(`/api/admin/pickups/${pickupId}/assign-factory`, { factory_id: factoryId });
            if (!fRes?.success && !fRes?.id) throw new Error('Factory assignment failed');
        }
        if (driverId) {
            const dRes = await api.post(`/api/admin/pickups/${pickupId}/assign-driver`, { driver_id: driverId });
            if (!dRes?.success && !dRes?.id) throw new Error('Driver assignment failed');
        }
        msg.className  = 'text-xs text-success';
        msg.textContent = 'Assignment saved.';
        setTimeout(() => location.reload(), 800);
    } catch (e) {
        msg.className  = 'text-xs text-error';
        msg.textContent = e.message || 'Failed to save assignment.';
    }
}

// ─── Utilities ──────────────────────────────────────────────────────────────────

function set(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function showError(msg) {
    document.getElementById('loading-state').classList.add('hidden');
    document.getElementById('error-state').classList.remove('hidden');
    const el = document.getElementById('error-msg');
    if (el) el.textContent = msg;
}

})();
