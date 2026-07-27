document.addEventListener('DOMContentLoaded', async () => {
    if (window.location.pathname.includes('login.html')) return;

    const token = api.getToken();
    if (!token) {
        window.location.href = '/login.html';
        return;
    }

    try {
        const userRes = await api.get('/api/me');
        if (!userRes || !userRes.success) {
            api.setToken(null);
            api.setUser(null);
            window.location.href = '/login.html';
            return;
        }
        api.setUser(userRes.data);
    } catch {
        api.setToken(null);
        api.setUser(null);
        window.location.href = '/login.html';
        return;
    }

    const userData = api.getUser();
    if (userData.role !== 'admin' && userData.role !== 'super_admin') {
        window.location.href = '/index.html';
        return;
    }

    try {
        const sidebarRes = await fetch('/components/sidebar.html');
        const sidebarHtml = await sidebarRes.text();

        const sidebarContainer = document.getElementById('sidebar-container');
        if (sidebarContainer) sidebarContainer.innerHTML = sidebarHtml;

        const currentPath = window.location.pathname.split('/').pop() || 'overview.html';
        const sidebarLinks = document.querySelectorAll('.sidebar-link');
        sidebarLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href && currentPath.includes(href.replace('/admin/', ''))) {
                link.classList.add('sidebar-link-active');
            }
        });

        const logoutLinks = document.querySelectorAll('a');
        logoutLinks.forEach(link => {
            if (link.textContent.toLowerCase().includes('logout')) {
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    api.setToken(null);
                    api.setUser(null);
                    window.location.href = '/login.html';
                });
            }
        });
    } catch (error) {
        console.error('Error loading layout:', error);
    }
});
