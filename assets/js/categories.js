(function () {
    'use strict';

let editingCategoryId = null;

// Escapes free-text values before inserting into innerHTML (HTML context).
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
    document.getElementById('cat-save-btn')?.addEventListener('click', submitCategory);
    const addModal = document.getElementById('addModal');
    addModal?.addEventListener('click', (e) => {
        if (e.target === addModal) closeCatModal();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeCatModal();
    });
    await fetchCategories();
});

async function fetchCategories() {
    try {
        const res = await api.get('/api/admin/waste-categories');
        const tbody = document.getElementById('categories-table-body');
        if (!tbody) return;
        if (!res || res.success === false) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-error py-8">Failed to load categories.</td></tr>';
            return;
        }
        const data = getArray(res);
        if (!data.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-gray-400 py-8">No categories found.</td></tr>';
            return;
        }
        tbody.innerHTML = data.map(cat => `
            <tr class="hover:bg-gray-50 transition-colors group">
                <td class="p-4">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-lg bg-brand-light/10 text-brand-dark flex items-center justify-center">
                            <span class="material-symbols-outlined text-[20px]">category</span>
                        </div>
                        <div>
                            <p class="font-label-md text-label-md text-on-surface font-bold">${escapeHtml(cat.name)}</p>
                        </div>
                    </div>
                </td>
                <td class="p-4 font-body-md text-body-md text-on-surface-variant max-w-xs truncate">
                    ${escapeHtml(cat.description) || 'No description provided'}
                </td>
                <td class="p-4">
                    <span class="inline-flex items-center gap-1.5 bg-brand-gold/10 text-brand-gold px-3 py-1 rounded-full font-label-md text-[13px] font-bold">
                        <span class="material-symbols-outlined text-[14px]">toll</span>
                        ${cat.points_per_kg} pts / kg
                    </span>
                </td>
                <td class="p-4">
                    <span class="text-sm font-bold">EGP ${parseFloat(cat.price_per_kg).toFixed(2)}</span>
                </td>
                <td class="p-4 text-right">
                    <div class="flex items-center justify-end gap-2">
                        <button class="w-8 h-8 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-gray-100 hover:text-brand-dark transition-colors" onclick="editCategory(${cat.id}, '${escapeJsAttr(cat.name)}', ${cat.points_per_kg}, ${cat.price_per_kg})">
                            <span class="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button class="w-8 h-8 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-red-100 hover:text-red-600 transition-colors" onclick="deleteCategory(${cat.id})">
                            <span class="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        console.error('Failed to load categories:', e);
        const tbody = document.getElementById('categories-table-body');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-error py-8">Failed to load categories.</td></tr>';
        }
    }
}

function openCatModal(cat) {
    editingCategoryId = cat?.id || null;
    document.getElementById('cat-name').value = cat?.name || '';
    document.getElementById('cat-points').value = cat?.points_per_kg || '';
    document.getElementById('cat-price').value = cat?.price_per_kg || '';
    document.getElementById('addModal').classList.remove('hidden');
}

function closeCatModal() {
    editingCategoryId = null;
    document.getElementById('cat-name').value = '';
    document.getElementById('cat-points').value = '';
    document.getElementById('cat-price').value = '';
    document.getElementById('addModal').classList.add('hidden');
    document.getElementById('cat-msg').textContent = '';
}

window.editCategory = function(id, name, points, price) {
    openCatModal({ id, name, points_per_kg: points, price_per_kg: price });
};

window.deleteCategory = async function(id) {
    if (!confirm('Delete this category?')) return;
    try {
        const res = await api.delete(`/api/admin/waste-categories/${id}`);
        if (res && res.success) { await fetchCategories(); }
        else { alert('Failed to delete category'); }
    } catch (e) { console.error(e); }
};

async function submitCategory() {
    const name = document.getElementById('cat-name').value.trim();
    const points = parseFloat(document.getElementById('cat-points').value);
    const price = parseFloat(document.getElementById('cat-price').value);
    const msg = document.getElementById('cat-msg');
    const btn = document.getElementById('cat-save-btn');

    if (!name || isNaN(points) || isNaN(price)) {
        msg.textContent = 'All fields required.';
        msg.className = 'text-xs text-error';
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Saving...';
    msg.textContent = '';

    try {
        let res;
        if (editingCategoryId) {
            res = await api.put(`/api/admin/waste-categories/${editingCategoryId}`, { name, points_per_kg: points, price_per_kg: price });
        } else {
            res = await api.post('/api/admin/waste-categories', { name, points_per_kg: points, price_per_kg: price });
        }
        if (res && res.success) {
            closeCatModal();
            await fetchCategories();
        } else {
            const errMsg = res?.message
                || (res?.errors?.name ? res.errors.name.join(', ') : null)
                || 'Failed to save.';
            msg.textContent = errMsg;
            msg.className = 'text-xs text-error';
        }
    } catch (e) {
        msg.textContent = 'Network error.';
        msg.className = 'text-xs text-error';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Save Category';
    }
}

    // ─── Exports needed by inline HTML event handlers ───
    window.openCatModal = openCatModal;
    window.closeCatModal = closeCatModal;
})();
