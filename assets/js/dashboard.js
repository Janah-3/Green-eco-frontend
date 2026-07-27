(function () {
    'use strict';

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;

    async function fetchJson(url) {
        try { return await api.get(url); } catch { return null; }
    }

    function paginatedTotal(res) {
        if (!res) return 0;
        if (res.total) return res.total;
        if (res.meta?.total) return res.meta.total;
        if (res.data?.total) return res.data.total;
        return 0;
    }

    function dateFilter(pickups, range) {
        if (range === 'all') return pickups;
        const now = new Date();
        const days = range === 'weekly' ? 7 : 30;
        
        const start = new Date(now.getTime() - days * 86400000);
        const end = new Date(now.getTime() + days * 86400000);
        
        const s = start.toISOString().split('T')[0];
        const e = end.toISOString().split('T')[0];
        
        return pickups.filter(p => {
            const dt = (p.date || p.created_at || '').split('T')[0];
            return dt && dt >= s && dt <= e;
        });
    }

    function renderWaste(pickups) {
        const materialWeights = {};
        let totalKg = 0;
        pickups.forEach(p => {
            (p.pickup_items || []).forEach(item => {
                const name = item.waste_category?.name || 'Other';
                const w = parseFloat(item.weight_kg) || 0;
                materialWeights[name] = (materialWeights[name] || 0) + w;
                totalKg += w;
            });
        });

        const wasteColors = ['#2e73b8', '#e8b11a', '#94a3b8', '#22c55e', '#f97316', '#a855f7', '#ec4899'];
        const wasteEntries = Object.entries(materialWeights).sort((a, b) => b[1] - a[1]);

        const elWasteTotal = document.getElementById('waste-total-kg');
        if (elWasteTotal) elWasteTotal.textContent = totalKg > 0 ? `${totalKg.toFixed(1)} kg` : 'No data';

        const wasteDonut = document.getElementById('waste-donut');
        if (wasteDonut && wasteEntries.length > 0) {
            let cumulative = 0;
            const parts = wasteEntries.map(([, w], i) => {
                const pct = totalKg > 0 ? (w / totalKg) * 100 : 0;
                const start = cumulative;
                cumulative += pct;
                return `${wasteColors[i % wasteColors.length]} ${start}% ${cumulative}%`;
            });
            wasteDonut.style.background = `conic-gradient(${parts.join(', ')})`;
        } else if (wasteDonut) {
            wasteDonut.style.background = '#e5e7eb';
        }

        const wasteList = document.getElementById('waste-categories-list');
        if (wasteList && wasteEntries.length > 0) {
            wasteList.innerHTML = wasteEntries.map(([name, weight], i) => {
                const pct = totalKg > 0 ? (weight / totalKg) * 100 : 0;
                return `
                <div>
                    <div class="flex justify-between items-center">
                        <div class="flex items-center gap-3">
                            <span class="w-3 h-3 rounded-full" style="background:${wasteColors[i % wasteColors.length]}"></span>
                            <span class="font-body-md text-gray-900">${name}</span>
                        </div>
                        <div class="text-right">
                            <span class="font-bold text-gray-900">${weight.toFixed(1)}kg</span>
                            <span class="block text-[12px] text-gray-500">${pct.toFixed(1)}% share</span>
                        </div>
                    </div>
                    <div class="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1">
                        <div class="h-full transition-all duration-700" style="width:${pct}%;background:${wasteColors[i % wasteColors.length]}"></div>
                    </div>
                </div>
            `}).join('');
        } else if (wasteList) {
            wasteList.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">No waste data in this period</p>';
        }
    }

    const [usersRes, pickupsRes, driversRes, factoriesRes] = await Promise.all([
        fetchJson('/api/admin/users?per_page=1'),
        fetchJson('/api/admin/pickups?per_page=50'),
        fetchJson('/api/admin/drivers?per_page=50'),
        fetchJson('/api/admin/factories?per_page=1'),
    ]);

    const pickups = getArray(pickupsRes);
    const drivers = getArray(driversRes);

    /* ---------- Phase 1: Total Users ---------- */
    const elUsers = document.getElementById('kpi-users');
    if (elUsers) elUsers.textContent = paginatedTotal(usersRes).toLocaleString();

    /* ---------- Phase 2: Total Pickups ---------- */
    const elPickups = document.getElementById('kpi-pickups');
    if (elPickups) elPickups.textContent = paginatedTotal(pickupsRes).toLocaleString();

    /* ---------- Phase 3: Active Drivers ---------- */
    const available = drivers.filter(d => d.status === 1).length;
    const unavailable = drivers.filter(d => d.status === 0).length;
    const totalDrivers = drivers.length;

    const elKpiDrivers = document.getElementById('kpi-drivers');
    if (elKpiDrivers) elKpiDrivers.textContent = available;

    const elDriverTotal = document.getElementById('driver-total');
    if (elDriverTotal) elDriverTotal.textContent = totalDrivers;
    const elAvail = document.getElementById('driver-available');
    if (elAvail) elAvail.textContent = available;
    const elBusy = document.getElementById('driver-busy');
    if (elBusy) elBusy.textContent = unavailable;

    const driverBar = document.getElementById('driver-bar');
    if (driverBar && totalDrivers > 0) {
        const pctAvail = (available / totalDrivers) * 100;
        const pctBusy = (unavailable / totalDrivers) * 100;
        driverBar.innerHTML = `
            <div class="h-full bg-success transition-all duration-700" style="width: ${pctAvail}%"></div>
            <div class="h-full bg-error transition-all duration-700" style="width: ${pctBusy}%"></div>
        `;
    }

    /* ---------- Phase 4: Partner Factories ---------- */
    const elFactories = document.getElementById('kpi-factories');
    if (elFactories) elFactories.textContent = paginatedTotal(factoriesRes).toLocaleString();

    /* ---------- Phase 5: Pickup Status Distribution ---------- */
    const statusGroups = {};
    pickups.forEach(p => {
        const label = statusLabel(p.status);
        statusGroups[label] = (statusGroups[label] || 0) + 1;
    });

    const statusConfig = {
        'Pending':   { icon: 'schedule',         color: 'bg-warning-amber',  bg: 'bg-warning-amber/10' },
        'Accepted':  { icon: 'check_circle',     color: 'bg-brand-dark',     bg: 'bg-brand-dark/10' },
        'Assigned':  { icon: 'local_shipping',   color: 'bg-paper-blue',     bg: 'bg-paper-blue/10' },
        'On The Way':{ icon: 'route',            color: 'bg-brand-blue',     bg: 'bg-brand-blue/10' },
        'Picked Up': { icon: 'inventory_2',      color: 'bg-brand-blue',     bg: 'bg-brand-blue/10' },
        'Delivered': { icon: 'task_alt',         color: 'bg-success',        bg: 'bg-success/10' },
        'Completed': { icon: 'verified',         color: 'bg-success',        bg: 'bg-success/10' },
        'Canceled':  { icon: 'cancel',           color: 'bg-gray-400',       bg: 'bg-gray-100' },
    };

    const statusList = document.getElementById('pickup-status-list');
    if (statusList && pickups.length > 0) {
        const total = pickups.length;
        statusList.innerHTML = Object.entries(statusGroups).map(([label, count]) => {
            const cfg = statusConfig[label] || { icon: 'help', color: 'bg-gray-400', bg: 'bg-gray-100' };
            const pct = (count / total) * 100;
            return `
            <div class="flex items-center gap-4">
                <div class="w-10 h-10 rounded-lg ${cfg.bg} flex items-center justify-center ${cfg.color.replace('bg-', 'text-')}">
                    <span class="material-symbols-outlined">${cfg.icon}</span>
                </div>
                <div class="flex-1">
                    <div class="flex justify-between mb-1">
                        <span class="font-label-md text-gray-900">${label}</span>
                        <span class="font-bold">${count}</span>
                    </div>
                    <div class="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div class="h-full ${cfg.color} transition-all duration-700" style="width: ${pct}%"></div>
                    </div>
                </div>
            </div>
        `}).join('');
    } else if (statusList) {
        statusList.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">No pickup data</p>';
    }

    /* ---------- Phase 6: Waste Breakdown (with Weekly/Monthly toggle) ---------- */
    let activeRange = 'monthly';

    function setActiveButton(range) {
        const btnWeekly = document.getElementById('waste-btn-weekly');
        const btnMonthly = document.getElementById('waste-btn-monthly');
        if (!btnWeekly || !btnMonthly) return;

        const active = 'bg-brand-blue text-white border-brand-blue';
        const inactive = 'bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200';

        btnWeekly.className = `px-3 py-1 rounded-lg text-label-md font-bold border transition-all ${range === 'weekly' ? active : inactive}`;
        btnMonthly.className = `px-3 py-1 rounded-lg text-label-md font-bold border transition-all ${range === 'monthly' ? active : inactive}`;
    }

    function updateWasteLabel(range) {
        const el = document.getElementById('waste-period-label');
        if (!el) return;
        const now = new Date();
        const days = range === 'weekly' ? 7 : 30;
        
        const start = new Date(now.getTime() - days * 86400000);
        const end = new Date(now.getTime() + days * 86400000);
        
        const fmt = (dt) => `${dt.getMonth()+1}/${dt.getDate()}`;
        el.textContent = `(${fmt(start)} - ${fmt(end)})`;
    }

    function updateWaste() {
        const filtered = dateFilter(pickups, activeRange);
        renderWaste(filtered);
        setActiveButton(activeRange);
        updateWasteLabel(activeRange);
    }

    document.addEventListener('click', e => {
        const btn = e.target.closest('[data-range]');
        if (btn) {
            activeRange = btn.dataset.range;
            updateWaste();
        }
    });

    updateWaste();

    /* ---------- Phase 7: Recent Pickups Table ---------- */
    const tbody = document.getElementById('pickups-table-body');
    if (tbody && pickups.length) {
        tbody.innerHTML = pickups.slice(0, 5).map(p => {
            const initial = (p.user?.name || 'U').charAt(0).toUpperCase();
            return `
            <tr class="hover:bg-gray-50/50 transition-colors cursor-pointer" onclick="window.location='PickupRequests.html'">
                <td class="px-6 py-4 font-data-mono text-brand-dark font-bold">#PR-${p.id}</td>
                <td class="px-6 py-4">
                    <div class="flex items-center gap-2">
                        <span class="w-8 h-8 rounded-full bg-brand-blue/10 flex items-center justify-center text-[10px] font-bold text-brand-blue">${initial}</span>
                        <span class="text-sm text-gray-900 font-semibold">${p.user?.name || 'User ' + p.user_id}</span>
                    </div>
                </td>
                <td class="px-6 py-4 text-sm text-gray-500">${p.address?.street || ''}, ${p.address?.city || ''}</td>
                <td class="px-6 py-4 text-sm text-gray-500">${(p.date || '').split('T')[0] || ''}</td>
                <td class="px-6 py-4 text-right"><span class="status-badge status-${['pending','processing','processing','processing','processing','active','active','cancelled'][p.status-1] || ''}">${statusLabel(p.status)}</span></td>
            </tr>
        `}).join('');
    }

    /* ---------- Phase 8: Factory List ---------- */
    const factoryRes = await fetchJson('/api/admin/factories?per_page=5');
    const factories = getArray(factoryRes);
    const factoryList = document.getElementById('factory-list');
    if (factoryList && factories.length > 0) {
        factoryList.innerHTML = factories.map(f => {
            const areas = (f.supported_areas || []).join(', ') || 'N/A';
            return `
            <div class="flex flex-col gap-1 border-b border-gray-100 pb-3 last:border-0">
                <div class="flex justify-between items-center text-label-md">
                    <span class="text-gray-900 font-bold">${f.name}</span>
                </div>
                <div class="text-xs text-gray-500">${f.type || 'General'} · ${areas}</div>
            </div>
        `}).join('');
    } else if (factoryList) {
        factoryList.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">No factories found</p>';
    }
});

})();
