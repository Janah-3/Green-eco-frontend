(function () {
    'use strict';

let editingFactoryId = null;
let factoryAreas = [];

// Escapes free-text values (factory name/type/phone/address/areas) before inserting into innerHTML.
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// Escapes free-text values for safe embedding inside a single-quoted JS
// string literal within an inline onclick="..." HTML attribute.
function escapeJsAttr(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/\\/g, '\\\\').replace(/'/g, "\\'")
        .replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/\n/g, '\\n').replace(/\r/g, '');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!getToken()) return;

    document.getElementById('factory-save-btn')?.addEventListener('click', submitFactory);
    const modal = document.getElementById('factoryModal');
    modal?.addEventListener('click', (e) => {
        if (e.target === modal) closeFactoryModal();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeFactoryModal();
    });

    const addInput = document.getElementById('add-area-input');
    addInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const val = e.target.value.trim();
            if (val && !factoryAreas.includes(val)) {
                factoryAreas.push(val);
                renderAreas();
            }
            e.target.value = '';
        }
    });

    const params = new URLSearchParams(window.location.search);
    const editId = params.get('id');
    if (editId) {
        editingFactoryId = parseInt(editId);
        await fetchAndFillFactory(editingFactoryId);
    }

    await fetchFactories();
});

function renderAreas() {
    const container = document.getElementById('supported-areas-container');
    if (!container) return;
    const input = container.querySelector('#add-area-input');
    container.innerHTML = factoryAreas.map(area => `
        <span class="bg-brand-dark/10 text-brand-dark text-[10px] font-extrabold px-3 py-1.5 rounded-lg flex items-center gap-2 border border-primary/20">
            ${escapeHtml(area)} <button class="material-symbols-outlined text-xs hover:text-error transition-colors" onclick="removeArea('${escapeJsAttr(area)}')">close</button>
        </span>
    `).join('');
    if (input) container.appendChild(input);
}

window.removeArea = function(area) {
    factoryAreas = factoryAreas.filter(a => a !== area);
    renderAreas();
};

async function fetchFactories() {
    try {
        const res = await api.get('/api/admin/factories?page=1&per_page=15');
        const data = getArray(res);
        const tbody = document.getElementById('factories-table-body');
        if (!tbody) return;
        tbody.innerHTML = data.map(f => `
            <tr class="hover:bg-gray-50 transition-colors group cursor-pointer">
                <td class="px-6 py-4">
                    <div class="flex items-center gap-4">
                        <div class="w-10 h-10 bg-brand-dark/5 rounded-lg flex items-center justify-center text-brand-dark">
                            <span class="material-symbols-outlined text-xl">factory</span>
                        </div>
                        <div>
                            <div class="font-bold text-gray-900 group-hover:text-brand-dark transition-colors">${escapeHtml(f.name) || 'N/A'}</div>
                            <div class="text-[10px] font-bold text-gray-500/50 tracking-tighter">FACT-${String(f.id).padStart(4, '0')}</div>
                        </div>
                    </div>
                </td>
                <td class="px-6 py-4">
                    <span class="bg-brand-dark/10 text-brand-dark text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-tight">${escapeHtml(f.type) || 'General'}</span>
                </td>
                <td class="px-6 py-4">
                    <div class="text-sm font-semibold text-gray-900">${escapeHtml(f.phone)}</div>
                    <div class="text-[11px] text-gray-500">${escapeHtml(f.address)}</div>
                </td>
                <td class="px-6 py-4">
                    <div class="flex flex-wrap gap-1.5">
                        ${(f.supported_areas || []).map(area => `<span class="bg-gray-100 text-gray-500 text-[10px] font-bold px-2 py-0.5 rounded border border-gray-200">${escapeHtml(area)}</span>`).join('') || '<span class="text-gray-400 text-xs">No areas listed</span>'}
                    </div>
                </td>
                <td class="px-6 py-5 text-right">
                    <div class="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                        <button class="btn btn-ghost text-brand-dark" onclick="editFactory(${f.id})"><span class="material-symbols-outlined text-lg">edit</span></button>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error('Failed to load factories:', e);
    }
}

async function fetchAndFillFactory(id) {
    try {
        const res = await api.get(`/api/admin/factories/${id}`);
        if (res?.success && res.data) {
            const f = res.data;
            document.getElementById('factory-name').value = f.name || '';
            document.getElementById('factory-type').value = f.type || '';
            document.getElementById('factory-phone').value = f.phone || '';
            document.getElementById('factory-address').value = f.address || '';
            document.getElementById('factoryModal').classList.remove('hidden');
            document.querySelector('#factoryModal h2').textContent = 'Edit Factory';
            document.getElementById('factory-save-btn').textContent = 'Update Factory';

            factoryAreas = Array.isArray(f.supported_areas) ? [...f.supported_areas] : [];
            renderAreas();
        }
    } catch (e) {
        console.error('Failed to load factory:', e);
    }
}

function openFactoryModal() {
    editingFactoryId = null;
    factoryAreas = [];
    document.getElementById('factory-name').value = '';
    document.getElementById('factory-type').value = '';
    document.getElementById('factory-phone').value = '';
    document.getElementById('factory-address').value = '';
    document.getElementById('factory-msg').textContent = '';
    document.querySelector('#factoryModal h2').textContent = 'Add New Factory';
    document.getElementById('factory-save-btn').textContent = 'Confirm & Register';
    document.getElementById('factoryModal').classList.remove('hidden');
    renderAreas();
}

function closeFactoryModal() {
    editingFactoryId = null;
    factoryAreas = [];
    document.getElementById('factoryModal').classList.add('hidden');
}

async function submitFactory() {
    const name = document.getElementById('factory-name').value.trim();
    const type = document.getElementById('factory-type').value.trim();
    const phone = document.getElementById('factory-phone').value.trim();
    const address = document.getElementById('factory-address').value.trim();
    const msg = document.getElementById('factory-msg');
    const btn = document.getElementById('factory-save-btn');

    if (!name || !type || !phone || !address) {
        msg.textContent = 'All fields required.';
        msg.className = 'text-xs text-error';
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Saving...';
    msg.textContent = '';

    const payload = { name, type, phone, address, supported_areas: factoryAreas };

    try {
        let res;
        if (editingFactoryId) {
            res = await api.put(`/api/admin/factories/${editingFactoryId}`, payload);
        } else {
            res = await api.post('/api/admin/factories', payload);
        }
        if (res && res.success) {
            closeFactoryModal();
            if (editingFactoryId && window.location.search.includes('id=')) {
                window.location.href = 'RecyclingFactories.html';
            } else {
                await fetchFactories();
            }
        } else {
            const errMsg = res?.message || res?.errors?.name?.join(', ') || 'Failed to save.';
            msg.textContent = errMsg;
            msg.className = 'text-xs text-error';
        }
    } catch (e) {
        msg.textContent = 'Network error.';
        msg.className = 'text-xs text-error';
    } finally {
        btn.disabled = false;
        if (!editingFactoryId) btn.textContent = 'Confirm & Register';
    }
}

window.editFactory = function(id) {
    editingFactoryId = id;
    fetchAndFillFactory(id);
};

    // ─── Exports needed by inline HTML event handlers ───
    window.openFactoryModal = openFactoryModal;
    window.closeFactoryModal = closeFactoryModal;
})();
