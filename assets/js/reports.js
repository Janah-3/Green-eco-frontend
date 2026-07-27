(function () {
    'use strict';

const REPORT_BASE = window.location.protocol === 'file:' ? 'http://127.0.0.1:8000/api' : '/api';

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;
    try {
        const res = await api.get('/api/admin/reports?page=1&per_page=15');
        const data = getArray(res);
        const meta = getPaginationMeta(res);
        const tbody = document.getElementById('reports-table-body');
        if (!tbody) return;
        tbody.innerHTML = data.map(r => {
            const dateStr = (r.created_at || '').split('T')[0];
            const timeStr = (r.created_at || '').split('T')[1]?.split(':').slice(0, 2).join(':') || '';
            const period = r.from_date && r.to_date
                ? `${(r.from_date || '').split('T')[0]} - ${(r.to_date || '').split('T')[0]}`
                : 'N/A';
            const token = getToken() || '';
            const dlUrl = `${REPORT_BASE}/admin/reports/${r.id}/download?token=${encodeURIComponent(token)}`;
            return `
            <tr class="hover:bg-gray-50 transition-colors group cursor-pointer">
                <td class="px-6 py-4">
                    <span class="font-bold text-brand-dark bg-brand-dark/5 px-3 py-1.5 rounded-lg text-sm">#REP-${r.id}</span>
                </td>
                <td class="px-6 py-4">
                    <div class="flex flex-col">
                        <span class="font-semibold text-gray-900">${dateStr}</span>
                        <span class="text-xs text-gray-400">${timeStr}</span>
                    </div>
                </td>
                <td class="px-6 py-4">
                    <div class="flex items-center gap-2 text-gray-500">
                        <span class="material-symbols-outlined text-sm text-brand-dark">date_range</span>
                        <span>${period}</span>
                    </div>
                </td>
                <td class="px-6 py-4">
                    <span class="bg-brand-dark/10 text-brand-dark px-3 py-1 rounded-lg text-xs font-bold">PDF</span>
                </td>
                <td class="px-6 py-4 text-right">
                    <button class="btn btn-outline px-4 py-2 text-xs" onclick="event.stopPropagation(); window.open('${dlUrl}', '_blank')">
                        <span class="material-symbols-outlined text-sm">download</span>
                        Download PDF
                    </button>
                </td>
            </tr>
        `}).join('');
        if (meta) {
            const footerInfo = document.querySelector('.card.overflow-hidden .flex.items-center.justify-between p.text-sm');
            if (footerInfo) {
                const start = ((meta.current_page - 1) * meta.per_page) + 1;
                const end = Math.min(start + data.length - 1, meta.total);
                footerInfo.innerHTML = `Showing <span class="font-bold text-gray-900">${start} - ${end}</span> of <span class="font-bold text-gray-900">${meta.total}</span> reports`;
            }
        }
    } catch (e) {
        console.error('Failed to load reports:', e);
    }
});

})();
