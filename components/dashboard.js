(function () {
    'use strict';

const BASE_URL = "http://localhost:3000/api";
const TOKEN = localStorage.getItem("greeneco_token") || localStorage.getItem("token");

// Escapes free-text values (user/admin-entered labels, names, codes) before
// they're interpolated into innerHTML, to prevent stored/reflected XSS.
function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

const logoutBtn = document.getElementById('logoutBtn');

if (logoutBtn) {
    logoutBtn.addEventListener('click', function (e) {
        e.preventDefault();

        if (typeof setToken === 'function') setToken(null);
        else localStorage.removeItem('greeneco_token');

        if (typeof setUser === 'function') setUser(null);

        window.location.href = '/index.html';
    });
}

// Adjust this mapping to match your actual Laravel status enum/constants
const STATUS_MAP = {
    1: "Pending",
    2: "Completed",
    3: "Canceled"
    // add more as needed
};

function getStatusLabel(status) {
    return STATUS_MAP[status] || "Unknown";
}

// confirmation messages

function showPickupSuccess() {
    const modal = new bootstrap.Modal(
        document.getElementById("pickupSuccessModal")
    );
    modal.show();
}

function showBinSuccess() {
    const modal = new bootstrap.Modal(
        document.getElementById("binSuccessModal")
    );
    modal.show();
}

// sidebar
const headers = {
    Authorization: `Bearer ${TOKEN}`,
    "ngrok-skip-browser-warning": "true"
};

const menuLinks = document.querySelectorAll(".menu-link");
const pages = document.querySelectorAll(".page-section");

menuLinks.forEach(link => {
    link.addEventListener("click", function (e) {
        e.preventDefault();

        menuLinks.forEach(item => {
            item.classList.remove("active");
        });

        this.classList.add("active");

        pages.forEach(page => {
            page.classList.remove("active-page");
        });

        const targetPage = document.getElementById(this.dataset.page);

        if (targetPage) {
            targetPage.classList.add("active-page");
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    });
});

async function loadSidebarUser() {
    try {
        const response = await fetch(`${BASE_URL}/me`, { headers });
        const result = await response.json();

        document.getElementById("sidebarUserName").textContent = result.name;

        const userPhoto = document.getElementById("userPhoto");
        userPhoto.src = result.photo || "./images/default-user.png";
    }
    catch (error) {
        console.error("Sidebar Error:", error);
    }
}

loadSidebarUser();

// user overview

async function loadUser() {
    try {
        const response = await fetch(`${BASE_URL}/me`, {
            headers: { Authorization: `Bearer ${TOKEN}` }
        });

        const result = await response.json();

        document.getElementById("userName").textContent = result.name;
        document.getElementById("rewardPoints").textContent = result.points;
    }
    catch (error) {
        console.error(error);
    }
}

async function loadOverviewPickups() {
    try {
        const response = await fetch(`${BASE_URL}/pickup-requests`, {
            headers: { Authorization: `Bearer ${TOKEN}` }
        });

        const result = await response.json();
        const pickups = result.data?.data || [];

        document.getElementById("totalRequests").textContent = pickups.length;

        const completed = pickups.filter(
            pickup => getStatusLabel(pickup.status) === "Completed"
        );
        document.getElementById("completedPickups").textContent = completed.length;

        const nextPickup = pickups.find(pickup => {
            const label = getStatusLabel(pickup.status);
            return label !== "Completed" && label !== "Canceled";
        });

        if (nextPickup) {
            document.getElementById("pickupDate").textContent = nextPickup.date;
            document.getElementById("pickupTime").textContent = nextPickup.time_slot;
            document.getElementById("pickupStatus").textContent = getStatusLabel(nextPickup.status);
            document.getElementById("pickupAddress").textContent = nextPickup.address?.label || "-";
        }
    }
    catch (error) {
        console.error(error);
    }
}

async function loadVouchersCount() {
    try {
        const response = await fetch(`${BASE_URL}/vouchers`, {
            headers: { Authorization: `Bearer ${TOKEN}` }
        });

        const result = await response.json();
        const vouchers = result.data?.data || [];

        document.getElementById("activeVouchers").textContent = vouchers.length;
    }
    catch (error) {
        console.error(error);
    }
}

loadUser();
loadOverviewPickups();
loadVouchersCount();

// reward history

async function loadRewardHistory() {
    try {
        // Get Pickup Requests
        const pickupResponse = await fetch(`${BASE_URL}/pickup-requests`, {
            headers: { Authorization: `Bearer ${TOKEN}` }
        });

        const pickupResult = await pickupResponse.json();
        const pickups = pickupResult.data?.data || [];

        // Get User Vouchers
        const voucherResponse = await fetch(`${BASE_URL}/vouchers`, {
            headers: { Authorization: `Bearer ${TOKEN}` }
        });

        const voucherResult = await voucherResponse.json();
        const vouchers = voucherResult.data?.data || [];

        // Summary Cards
        let totalWeight = 0;
        let totalPoints = 0;

        pickups.forEach(pickup => {
            totalWeight += Number(pickup.weight || pickup.estimated_kg || 0);
            totalPoints += Number(pickup.total_points_earned || 0);
        });

        document.getElementById("totalWeight").textContent = `${totalWeight} kg`;
        document.getElementById("totalPoints").textContent = totalPoints;
        document.getElementById("redeemedVouchers").textContent = vouchers.length;

        // Table
        const tbody = document.getElementById("rewardHistoryBody");
        tbody.innerHTML = "";

        pickups.forEach(pickup => {
            const statusLabel = getStatusLabel(pickup.status);

            tbody.innerHTML += `
            <tr>
                <td>${escapeHtml(pickup.date) || "-"}</td>
                <td>${pickup.weight || pickup.estimated_kg || "-"} kg</td>
                <td class="text-success fw-bold">
                    +${pickup.total_points_earned || 0}
                </td>
                <td>-</td>
                <td>
                    <span class="badge ${statusLabel === "Completed" ? "bg-success" : "bg-warning text-dark"}">
                        ${statusLabel}
                    </span>
                </td>
            </tr>
            `;
        });
    }
    catch (error) {
        console.error(error);
    }
}

loadRewardHistory();

// bin request

const BIN_API = `${BASE_URL}/bin-requests`;

const pricePerBin = 3000;
let quantity = 1;

const binForm = document.getElementById("binRequestForm");
const requestBtn = document.getElementById("requestBtn");
const quantityInput = document.getElementById("quantity");
const plusBtn = document.getElementById("plusBtn");
const minusBtn = document.getElementById("minusBtn");
const binAddressSelect = document.getElementById("binAddress");

function updateBinRequest() {
    const totalPrice = quantity * pricePerBin;

    quantityInput.value = quantity;

    requestBtn.innerHTML = `
        <i class="fa-solid fa-cart-shopping me-2"></i>
        Purchase ${quantity} Bin${quantity > 1 ? "s" : ""} ($${totalPrice})
    `;
}

plusBtn.addEventListener("click", () => {
    quantity++;
    updateBinRequest();
});

minusBtn.addEventListener("click", () => {
    if (quantity > 1) {
        quantity--;
        updateBinRequest();
    }
});

updateBinRequest();

async function loadBinAddresses() {
    try {
        const response = await fetch(`${BASE_URL}/addresses`, {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();

        binAddressSelect.innerHTML =
            `<option selected disabled>Select Address</option>`;

        const addresses = result.data?.data;

        if (response.ok && addresses && addresses.length) {
            addresses.forEach(address => {
                binAddressSelect.innerHTML += `
                    <option value="${address.id}">
                        ${escapeHtml(address.label)} - ${escapeHtml(address.city)}
                    </option>
                `;
            });
        } else {
            binAddressSelect.innerHTML +=
                `<option disabled>No saved addresses</option>`;
        }
    }
    catch (error) {
        console.error(error);
    }
}

loadBinAddresses();

binForm.addEventListener("submit", requestBin);

async function requestBin(e) {
    e.preventDefault();

    const data = {
        quantity: quantity,
        address_id: Number(binAddressSelect.value),
        payment_method: "cash"
    };

    try {
        const response = await fetch(BIN_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok) {
            showBinSuccess();
            binForm.reset();
            quantity = 1;
            updateBinRequest();
            loadBinAddresses();
        }
        else {
            alert(result.message || "Failed to request bin.");
        }
    }
    catch (error) {
        console.error(error);
    }
}

async function getBinRequests(status = "") {
    let url = BIN_API;

    if (status) {
        url += `?status=${status}`;
    }

    try {
        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();
        return result.data?.data || [];
    }
    catch (error) {
        console.error(error);
    }
}

async function getBinRequest(id) {
    try {
        const response = await fetch(`${BIN_API}/${id}`, {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();
        return result.data;
    }
    catch (error) {
        console.error(error);
    }
}

async function cancelBinRequest(id) {
    try {
        const response = await fetch(`${BIN_API}/${id}/cancel`, {
            method: "PATCH",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();

        if (response.ok) {
            alert("Request canceled.");
        }
        else {
            alert(result.message || "Cancel failed.");
        }
    }
    catch (error) {
        console.error(error);
    }
}

// pickup schedule

const pickupForm = document.querySelector("#pickupschedule form");
const PICKUP_API = `${BASE_URL}/pickup-requests`;

pickupForm.addEventListener("submit", schedulePickup);

async function schedulePickup(e) {
    e.preventDefault();

    const data = {
        address_id: Number(document.querySelector("#pickupAddressSelect").value),
        date: document.querySelector('input[type="date"]').value,
        time_slot: document.querySelector("#time_slot").value,
        estimated_kg: Number(document.querySelector('input[type="number"]').value),
        notes: document.querySelector("textarea").value,
        waste_category_id: 1
    };

    try {
        const response = await fetch(PICKUP_API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (response.ok) {
            showPickupSuccess();
            pickupForm.reset();
        } else {
            alert(result.message || "Failed to schedule pickup.");
        }
    } catch (error) {
        console.error(error);
        alert("Something went wrong.");
    }
}

async function getPickupRequests(status = "") {
    try {
        let url = PICKUP_API;

        if (status) {
            url += `?status=${status}`;
        }

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();
        return result.data?.data || [];
    } catch (error) {
        console.error(error);
    }
}

async function getPickup(id) {
    try {
        const response = await fetch(`${PICKUP_API}/${id}`, {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();
        return result.data;
    } catch (error) {
        console.error(error);
    }
}

async function cancelPickup(id) {
    try {
        const response = await fetch(`${PICKUP_API}/${id}/cancel`, {
            method: "PATCH",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();

        if (response.ok) {
            alert("Pickup canceled.");
        } else {
            alert(result.message || "Failed to cancel pickup.");
        }
    } catch (error) {
        console.error(error);
    }
}

async function loadAddresses() {
    try {
        const response = await fetch(`${BASE_URL}/addresses`, {
            method: "GET",
            headers: {
                "Accept": "application/json",
                "Authorization": `Bearer ${TOKEN}`
            }
        });

        const result = await response.json();

        const addressSelect = document.getElementById("pickupAddressSelect");

        addressSelect.innerHTML =
            `<option selected disabled>Select Address</option>`;

        const addresses = result.data?.data;

        if (response.ok && addresses && addresses.length) {
            addresses.forEach(address => {
                addressSelect.innerHTML += `
                    <option value="${address.id}">
                        ${escapeHtml(address.label)} - ${escapeHtml(address.city)}
                    </option>
                `;
            });
        } else {
            addressSelect.innerHTML =
                `<option selected disabled>No saved addresses</option>`;
        }
    } catch (error) {
        console.error(error);
    }
}

loadAddresses();

// pickup history

async function loadPickupHistory() {
    try {
        const response = await fetch(`${BASE_URL}/pickup-requests`, {
            headers: { Authorization: `Bearer ${TOKEN}` }
        });

        const result = await response.json();
        const pickups = result.data?.data || [];

        displayPickupStats(pickups);
        displayPickupTable(pickups);
    }
    catch (error) {
        console.error(error);
    }
}

function displayPickupStats(pickups) {
    const total = pickups.length;
    const completed = pickups.filter(p => getStatusLabel(p.status) === "Completed").length;
    const pending = pickups.filter(p => getStatusLabel(p.status) === "Pending").length;
    const cancelled = pickups.filter(p => getStatusLabel(p.status) === "Canceled").length;

    document.getElementById("pickupStats").innerHTML = `
    <div class="col-lg-3 col-md-6">
        <div class="history-card total-card">
            <i class="fa-solid fa-box"></i>
            <div class="history-content"><h3>${total}</h3><span>Total Requests</span></div>
        </div>
    </div>
    <div class="col-lg-3 col-md-6">
        <div class="history-card completed-card">
            <i class="fa-solid fa-circle-check"></i>
            <div class="history-content"><h3>${completed}</h3><span>Completed</span></div>
        </div>
    </div>
    <div class="col-lg-3 col-md-6">
        <div class="history-card pending-card">
            <i class="fa-solid fa-clock"></i>
            <div class="history-content"><h3>${pending}</h3><span>Pending</span></div>
        </div>
    </div>
    <div class="col-lg-3 col-md-6">
        <div class="history-card cancelled-card">
            <i class="fa-solid fa-xmark"></i>
            <div class="history-content"><h3>${cancelled}</h3><span>Cancelled</span></div>
        </div>
    </div>
    `;
}

function displayPickupTable(pickups) {
    const tbody = document.getElementById("pickupTableBody");
    tbody.innerHTML = "";

    pickups.forEach(pickup => {
        const statusLabel = getStatusLabel(pickup.status);

        tbody.innerHTML += `
        <tr>
            <td>${escapeHtml(pickup.date)}</td>
            <td>${pickup.estimated_kg} kg</td>
            <td>${escapeHtml(pickup.address?.label ?? "N/A")}</td>
            <td>${escapeHtml(pickup.driver?.name ?? "Not Assigned")}</td>
            <td><span class="status ${statusLabel.toLowerCase()}">${statusLabel}</span></td>
        </tr>
        `;
    });
}

loadPickupHistory();

// vouchers history

async function loadVouchers() {
    try {
        const response = await fetch(`${BASE_URL}/vouchers`, {
            headers: { Authorization: `Bearer ${TOKEN}` }
        });

        const result = await response.json();
        const vouchers = result.data?.data || [];

        const container = document.getElementById("vouchersContainer");
        container.innerHTML = "";

        vouchers.forEach(voucher => {
            container.innerHTML += `
            <div class="col-md-6 col-lg-4">
                <div class="card shadow-sm rounded-4 h-100">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <span class="badge bg-success">Active</span>
                            <i class="fa-solid fa-ticket fs-3 gifticon"></i>
                        </div>

                        <h4 class="fw-bold">${escapeHtml(voucher.code)}</h4>

                        <p class="text-muted">
                            ${escapeHtml(voucher.reward?.name ?? "Voucher")}
                        </p>

                        <p>Expiry: ${escapeHtml(voucher.expiry_date)}</p>
                    </div>
                </div>
            </div>
            `;
        });
    }
    catch (error) {
        console.error(error);
    }
}

loadVouchers();

})();