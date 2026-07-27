(function () {
    'use strict';

    const TOKEN_KEY = 'greeneco_token';
    const USER_KEY = 'greeneco_user';

    const api = {
        baseUrl: 'http://localhost:3000',

        getToken() {
            return localStorage.getItem(TOKEN_KEY);
        },

        setToken(token) {
            if (token) localStorage.setItem(TOKEN_KEY, token);
            else localStorage.removeItem(TOKEN_KEY);
        },

        getUser() {
            try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
        },

        setUser(user) {
            if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
            else localStorage.removeItem(USER_KEY);
        },

        getHeaders() {
            const token = this.getToken();
            const headers = {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            return headers;
        },

        async request(endpoint, options = {}) {
            const url = `${this.baseUrl}${endpoint}`;
            const config = {
                ...options,
                headers: {
                    ...this.getHeaders(),
                    ...options.headers
                }
            };

            try {
                const response = await fetch(url, config);
                if (response.status === 401) {
                    this.setToken(null);
                    this.setUser(null);
                    if (!window.location.pathname.includes('login.html') &&
                        !window.location.pathname.includes('auth/')) {
                        const dest = window.location.pathname.includes('/admin/')
                            ? '/login.html'
                            : '/auth/index.html';
                        window.location.href = dest;
                    }
                    return null;
                }
                const text = await response.text();
                try { return JSON.parse(text); } catch {
                    return { success: false, message: 'Invalid server response' };
                }
            } catch (error) {
                console.error('API Error:', error);
                return { success: false, message: 'Network error. Check server connection.' };
            }
        },

        async get(endpoint) { return this.request(endpoint, { method: 'GET' }); },
        async post(endpoint, data) { return this.request(endpoint, { method: 'POST', body: JSON.stringify(data) }); },
        async put(endpoint, data) { return this.request(endpoint, { method: 'PUT', body: JSON.stringify(data) }); },
        async patch(endpoint, data) { return this.request(endpoint, { method: 'PATCH', body: JSON.stringify(data) }); },
        async delete(endpoint) { return this.request(endpoint, { method: 'DELETE' }); }
    };

    // Legacy public-site convenience functions (kept internal; only the
    // apiGet/apiPost/etc. wrappers below are part of the public API).
    async function apiFn(path, options) {
        let opts = options || {};
        let headers = opts.headers || {};
        headers['Content-Type'] = 'application/json';
        headers['skip-ngrok-warning'] = 'true';
        let token = api.getToken();
        if (token) headers['Authorization'] = 'Bearer ' + token;
        let resp = await fetch(api.baseUrl + path, {
            method: opts.method || 'GET',
            headers: headers,
            body: opts.body ? JSON.stringify(opts.body) : undefined
        });
        let data;
        try { data = await resp.json(); } catch { data = { message: 'Network error' }; }
        if (!resp.ok) throw data;
        return data;
    }

    function apiGet(path) { return apiFn(path); }
    function apiPost(path, body) { return apiFn(path, { method: 'POST', body: body }); }
    function apiPut(path, body) { return apiFn(path, { method: 'PUT', body: body }); }
    function apiPatch(path, body) { return apiFn(path, { method: 'PATCH', body: body }); }
    function apiDelete(path) { return apiFn(path, { method: 'DELETE' }); }

    function getArray(res) {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.data && res.data.data && Array.isArray(res.data.data)) return res.data.data;
        return [];
    }

    function getPaginationMeta(res) {
        if (res?.data?.meta) return res.data.meta;
        if (res?.meta) return res.meta;
        if (res?.data?.current_page) return res.data;
        if (res?.current_page) return res;
        return null;
    }

    function statusLabel(code) {
        const map = { 1: 'Pending', 2: 'Accepted', 3: 'Assigned', 4: 'On The Way', 5: 'Picked Up', 6: 'Delivered', 7: 'Completed', 8: 'Canceled' };
        return map[code] || `Status ${code}`;
    }

    function pickupStatusLabel(code) {
        const map = { 1: 'Pending', 2: 'Accepted', 3: 'Assigned', 4: 'On The Way', 5: 'Picked Up', 6: 'Delivered', 7: 'Completed', 8: 'Canceled' };
        return map[code] || `Status ${code}`;
    }

    function binStatusLabel(code) {
        const map = { 1: 'Pending', 2: 'Dispatched', 3: 'Delivered', 4: 'Canceled' };
        return map[code] || `Status ${code}`;
    }

    // Legacy token functions for backward compat
    function getToken() { return api.getToken(); }
    function setToken(token) { api.setToken(token); }
    function getUser() { return api.getUser(); }
    function setUser(user) { api.setUser(user); }

    // ─── Public API: only these are attached to window ───────────────────────
    window.api = api;
    window.getArray = getArray;
    window.getPaginationMeta = getPaginationMeta;
    window.statusLabel = statusLabel; // was missing before; user-details.js, dashboard.js and overview.html all call this global
    window.pickupStatusLabel = pickupStatusLabel;
    window.binStatusLabel = binStatusLabel;
    window.getToken = getToken;
    window.setToken = setToken;
    window.getUser = getUser;
    window.setUser = setUser;
    window.apiGet = apiGet;
    window.apiPost = apiPost;
    window.apiPut = apiPut;
    window.apiPatch = apiPatch;
    window.apiDelete = apiDelete;
})();
