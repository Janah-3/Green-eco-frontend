(function () {
    'use strict';

    // ============================================================
    // API Configurations & Endpoints
    // ============================================================
    const BASE_URL = "http://localhost:3000/api";
    
    // API Endpoints:
    // GET  - Fetch all rewards: /api/rewards
    // POST - Redeem a specific reward: /api/rewards/{id}/redeem
    const ENDPOINTS = {
        VOUCHERS: `${BASE_URL}/rewards`,
        REDEEM: (id) => `${BASE_URL}/rewards/${id}/redeem`
    };

    // Helper: Escapes free-text values to prevent XSS attacks
    function escapeHtml(value) {
        if (value === null || value === undefined) return "";
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    // Helper: Retrieves authorization and base headers for fetch requests
    function getAuthHeaders() {
        const token = typeof getToken === 'function' 
            ? getToken() 
            : (localStorage.getItem("greeneco_token") || localStorage.getItem("token"));

        return {
            "Authorization": token ? `Bearer ${token}` : '',
            "Content-Type": "application/json",
            "Accept": "application/json",
            "ngrok-skip-browser-warning": "true"
        };
    }

    // Helper: Brand logo fallback mapping with corrected assets relative path
    function getLogo(name) {
        switch ((name || "").toLowerCase().trim()) {
            case "breadfast":     return "../assets/images/logos/breadfast logo.png";
            case "talabat":       return "../assets/images/logos/Talabat_logo.svg.webp";
            case "amazon":        return "../assets/images/logos/amazon-logo-amazon-.webp";
            case "lc waikiki":    return "../assets/images/logos/logo_LCWaikiki.png";
            case "games2egypt":   return "../assets/images/logos/game2egypt logo.png";
            case "dar el shorouk": return "../assets/images/logos/dar elshorok logo.png";
            default:              return "../assets/images/logos/default.png";
        }
    }

    // ============================================================
    // API Method 1: GET — Retrieve Rewards List
    // ============================================================
    async function loadVouchers() {
        const container = document.getElementById("rewardsContainer");

        try {
            const response = await fetch(ENDPOINTS.VOUCHERS, {
                method: "GET",
                headers: getAuthHeaders()
            });

            if (!response.ok) {
                throw new Error(`HTTP Error Status: ${response.status}`);
            }

            const result = await response.json();
            
            // Handle pagination unwrapping (matches Laravel paginated response format)
            const rewards = result.data?.data || result.data || result || [];
            
            displayVouchers(rewards);

        } catch (error) {
            console.error("Error fetching rewards:", error);
            if (container) {
                container.innerHTML = `
                    <div class="col-12 text-center text-danger py-5">
                        Unable to load rewards. Please check your connection and try again.
                    </div>
                `;
            }
        }
    }

    // ============================================================
    // DOM Rendering
    // ============================================================
    function displayVouchers(items) {
        const container = document.getElementById("rewardsContainer");
        if (!container) return;

        container.innerHTML = "";

        if (!Array.isArray(items) || items.length === 0) {
            container.innerHTML = `
                <div class="col-12 text-center text-muted py-5">
                    No vouchers available.
                </div>
            `;
            return;
        }

        const cardsHtml = items.map(item => {
            const isActive = item.is_active ?? true;
            
            // Handle image logo fallback safely
            const logo = (item.brand_logo && item.brand_logo.trim() !== "")
                ? item.brand_logo
                : getLogo(item.name);

            return `
            <div class="col-md-6 col-lg-4 mb-4">
                <div class="voucher-card p-4 border rounded-3 bg-white shadow-sm h-100 d-flex flex-column justify-content-between">
                    <div>
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <span class="voucher-badge badge ${isActive ? "bg-success" : "bg-secondary"}">
                                ${isActive ? "Active" : "Inactive"}
                            </span>
                            <img src="${escapeHtml(logo)}" 
                                 class="brand-logo" 
                                 alt="${escapeHtml(item.name ?? "Reward")}"
                                 style="max-height: 40px; max-width: 100px; object-fit: contain;"
                                 onerror="this.onerror=null; this.src='https://via.placeholder.com/80x40?text=Brand';">
                        </div>

                        <h4 class="fw-bold text-capitalize mb-1">${escapeHtml(item.name ?? "Reward")}</h4>
                        <p class="text-muted small mb-3">${escapeHtml(item.description || "Exclusive Reward")}</p>
                    </div>

                    <div class="voucher-footer mt-auto">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <span class="fw-bold text-success fs-5">${escapeHtml(item.points_cost)} Points</span>
                            <span class="badge bg-light text-dark border">
                                ${escapeHtml(item.value)}${item.type === 'percent' ? '%' : ' EGP'} OFF
                            </span>
                        </div>

                        ${!isActive
                            ? `<button class="btn btn-secondary w-100 py-2 rounded-pill" disabled>Unavailable</button>`
                            : `<button
                                class="btn btn-success w-100 py-2 rounded-pill fw-semibold"
                                onclick="window.redeemVoucher('${item.id}', this)">
                                Redeem Voucher
                               </button>`
                        }
                    </div>
                </div>
            </div>`;
        }).join('');

        container.innerHTML = cardsHtml;
    }

    // ============================================================
    // API Method 2: POST — Redeem Button Handler
    // ============================================================
    async function redeemVoucher(rewardId, buttonEl) {
        if (!rewardId) return;

        // UI Loading State
        if (buttonEl) {
            buttonEl.disabled = true;
            buttonEl.textContent = "Redeeming...";
        }

        try {
            const response = await fetch(ENDPOINTS.REDEEM(rewardId), {
                method: "POST",
                headers: getAuthHeaders(),
                body: JSON.stringify({ reward_id: rewardId })
            });

            const result = await response.json();

            if (response.ok) {
                alert("Voucher redeemed successfully!");
                await loadVouchers();
            } else {
                alert(result.message || "Failed to redeem voucher.");
                if (buttonEl) {
                    buttonEl.disabled = false;
                    buttonEl.textContent = "Redeem Voucher";
                }
            }

        } catch (error) {
            console.error("Error during redemption:", error);
            alert("Something went wrong while connecting to the server.");

            if (buttonEl) {
                buttonEl.disabled = false;
                buttonEl.textContent = "Redeem Voucher";
            }
        }
    }

    // Initial load
    document.addEventListener("DOMContentLoaded", loadVouchers);

    // Global export for inline HTML onclick binding
    window.redeemVoucher = redeemVoucher;
})();