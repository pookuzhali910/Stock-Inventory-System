// --- Auth & API Fetcher --- //
const BASE_URL = '/api';

function getToken() {
    return localStorage.getItem('token');
}

function setToken(token) {
    localStorage.setItem('token', token);
}

function clearAuth() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
}

async function apiFetch(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    // Default to handling formdata properly if body is FormData
    if (options.body instanceof FormData) {
        delete headers['Content-Type'];
    }

    try {
        const response = await fetch(`${BASE_URL}${endpoint}`, {
            ...options,
            headers
        });

        if (response.status === 401 && window.location.pathname !== '/') {
            clearAuth();
            window.location.href = '/';
            return null;
        }

        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.detail || 'An error occurred');
        }
        
        return data;
    } catch (error) {
        showToast(error.message, 'error');
        throw error;
    }
}

// --- App Initialization --- //
function initApp() {
    // If on login page, bind login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
        // Redirect if already logged in
        if (getToken()) {
            window.location.href = '/dashboard';
        }
    } else {
        // Protected pages
        if (!getToken()) {
            window.location.href = '/';
            return;
        }
        loadUserProfile();
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    const formData = new FormData();
    formData.append('username', email);
    formData.append('password', password);

    try {
        const data = await apiFetch('/auth/login', {
            method: 'POST',
            body: formData
        });
        
        setToken(data.access_token);
        
        // Fetch user context
        const user = await apiFetch('/auth/me');
        localStorage.setItem('user', JSON.stringify(user));
        
        window.location.href = '/dashboard';
    } catch (err) {
        // Toast shown in apiFetch
    }
}

function loadUserProfile() {
    const userStr = localStorage.getItem('user');
    if (userStr) {
        const user = JSON.parse(userStr);
        document.getElementById('userName').textContent = user.name;
        document.getElementById('userRole').textContent = user.role;
        document.getElementById('userInitial').textContent = user.name.charAt(0).toUpperCase();
    }
    
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            clearAuth();
            window.location.href = '/';
        });
    }
}

// Sidebar logic (reused across pages)
function renderSidebar(activePage) {
    const sidebarHtml = `
        <div class="sidebar-header">
            <div class="logo-icon">📦</div>
            <h2>Inventory</h2>
        </div>
        <nav class="sidebar-nav">
            <a href="/dashboard" class="nav-item ${activePage === 'dashboard' ? 'active' : ''}"><span class="nav-icon">📊</span><span>Dashboard</span></a>
            <a href="/products" class="nav-item ${activePage === 'products' ? 'active' : ''}"><span class="nav-icon">🏷️</span><span>Products</span></a>
            <a href="/transactions" class="nav-item ${activePage === 'transactions' ? 'active' : ''}"><span class="nav-icon">🔁</span><span>Transactions</span></a>
            <a href="/suppliers" class="nav-item ${activePage === 'suppliers' ? 'active' : ''}"><span class="nav-icon">🚚</span><span>Suppliers</span></a>
            <a href="/reports" class="nav-item ${activePage === 'reports' ? 'active' : ''}"><span class="nav-icon">📋</span><span>Reports</span></a>
        </nav>
        <div class="sidebar-footer">
            <div class="user-info">
                <div class="user-avatar" id="userInitial">U</div>
                <div class="user-details">
                    <div class="user-name" id="userName">User</div>
                    <div class="user-role" id="userRole">Role</div>
                </div>
            </div>
            <button id="logoutBtn" class="btn btn-outline btn-block mt-3">Logout</button>
        </div>
    `;
    const sidebarElement = document.getElementById('sidebar');
    if(sidebarElement) sidebarElement.innerHTML = sidebarHtml;
    loadUserProfile();
}

// --- Utils --- //
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
}

function formatDate(dateStr) {
    if(!dateStr) return "-";
    const d = new Date(dateStr);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function openModal(modalId) { document.getElementById(modalId).classList.add('active'); }
function closeModal(modalId) { document.getElementById(modalId).classList.remove('active'); }

// --- Dashboard Logic --- //
async function loadDashboard() {
    try {
        const data = await apiFetch('/dashboard/summary');
        
        document.getElementById('totalProducts').textContent = data.total_products;
        document.getElementById('totalValue').textContent = formatCurrency(data.total_inventory_value);
        document.getElementById('lowStockCount').textContent = data.low_stock_count;
        document.getElementById('todayTx').textContent = data.today_transactions;

        // Recent Tx
        const txTbody = document.getElementById('recentTxTable');
        if (data.recent_transactions.length === 0) {
            txTbody.innerHTML = '<tr><td colspan="5" class="text-center">No recent transactions</td></tr>';
        } else {
            txTbody.innerHTML = data.recent_transactions.map(tx => `
                <tr>
                    <td>${formatDate(tx.created_at)}</td>
                    <td><span class="badge badge-${tx.transaction_type === 'IN' ? 'success' : (tx.transaction_type === 'OUT' ? 'warning' : 'info')}">${tx.transaction_type}</span></td>
                    <td>${tx.product_name}</td>
                    <td>${tx.transaction_type === 'OUT' ? '-' : (tx.transaction_type==='IN'?'+':'')}${tx.quantity}</td>
                    <td>${tx.creator_name}</td>
                </tr>
            `).join('');
        }

        // Low stock list
        const lsList = document.getElementById('lowStockList');
        if (data.low_stock_items.length === 0) {
            lsList.innerHTML = '<li class="text-center text-muted">No low stock items.</li>';
        } else {
            lsList.innerHTML = data.low_stock_items.map(item => `
                <li>
                    <div>
                        <strong>${item.name}</strong> <span class="text-muted">(${item.sku})</span>
                    </div>
                    <div>
                        <span class="text-danger font-weight-bold">${item.quantity_on_hand}</span> / <span class="text-muted">${item.reorder_level}</span>
                    </div>
                </li>
            `).join('');
        }
    } catch (e) {}
}

// --- Products Logic --- //
async function loadProducts(search = '') {
    try {
        const products = await apiFetch(`/products${search ? `?search=${encodeURIComponent(search)}` : ''}`);
        const tbody = document.getElementById('productsTable');
        
        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center">No products found.</td></tr>';
            return;
        }

        tbody.innerHTML = products.map(p => {
            const isLow = p.quantity_on_hand <= p.reorder_level;
            return `
                <tr>
                    <td>${p.sku}</td>
                    <td>${p.name}</td>
                    <td>${p.category_name || '-'}</td>
                    <td>${formatCurrency(p.unit_price)}</td>
                    <td>${p.quantity_on_hand} ${p.unit}</td>
                    <td>
                        <span class="badge ${isLow ? 'badge-danger' : 'badge-success'}">
                            ${isLow ? 'Low Stock' : 'In Stock'}
                        </span>
                    </td>
                    <td>
                         <button class="btn btn-sm btn-outline" onclick='editProduct(${JSON.stringify(p).replace(/'/g, "&apos;")})'>Edit</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (e) {}
}

// Fetch categories for product form
async function loadCategoriesOptions() {
    try {
        const categories = await apiFetch('/categories');
        const select = document.getElementById('productCategory');
        if(!select) return;
        select.innerHTML = '<option value="">Select Category</option>' + 
            categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    } catch (e) {}
}

async function loadSuppliersOptions() {
    try {
        const suppliers = await apiFetch('/suppliers');
        const select = document.getElementById('productSupplier');
        if(!select) return;
        select.innerHTML = '<option value="">Select Supplier</option>' + 
            suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    } catch(e) {}
}


function openProductModal() {
    document.getElementById('modalTitle').textContent = 'Add Product';
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    openModal('productModal');
}

function closeProductModal() {
    closeModal('productModal');
}

function editProduct(product) {
    document.getElementById('modalTitle').textContent = 'Edit Product';
    document.getElementById('productId').value = product.id;
    document.getElementById('productSku').value = product.sku;
    document.getElementById('productName').value = product.name;
    document.getElementById('productDescription').value = product.description || '';
    document.getElementById('productCategory').value = product.category_id || '';
    document.getElementById('productSupplier').value = product.supplier_id || '';
    document.getElementById('productUnit').value = product.unit;
    document.getElementById('productPrice').value = product.unit_price;
    document.getElementById('productReorder').value = product.reorder_level;
    openModal('productModal');
}

async function saveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('productId').value;
    const isEdit = !!id;
    
    const payload = {
        sku: document.getElementById('productSku').value,
        name: document.getElementById('productName').value,
        description: document.getElementById('productDescription').value,
        unit: document.getElementById('productUnit').value,
        unit_price: parseFloat(document.getElementById('productPrice').value),
        reorder_level: parseInt(document.getElementById('productReorder').value),
    };
    
    const catId = document.getElementById('productCategory').value;
    if(catId) payload.category_id = parseInt(catId);
    
    const supId = document.getElementById('productSupplier').value;
    if(supId) payload.supplier_id = parseInt(supId);

    // Initial quantity for new products is 0 (set by schema defaults). Transactions used for stock.

    try {
        if(isEdit) {
            await apiFetch(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            showToast('Product updated successfully');
        } else {
            payload.quantity_on_hand = 0; 
            await apiFetch('/products', { method: 'POST', body: JSON.stringify(payload) });
            showToast('Product created successfully');
        }
        closeProductModal();
        loadProducts();
    } catch(e) {}
}

// --- Suppliers Logic --- //
async function loadSuppliers() {
    try {
        const suppliers = await apiFetch('/suppliers');
        const tbody = document.getElementById('suppliersTable');
        
        if (suppliers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No suppliers found.</td></tr>';
            return;
        }

        tbody.innerHTML = suppliers.map(s => `
            <tr>
                <td>${s.name}</td>
                <td>${s.contact_person || '-'}</td>
                <td>${s.email || '-'}</td>
                <td>${s.phone || '-'}</td>
                <td>${s.lead_time_days}</td>
                <td>
                    <button class="btn btn-sm btn-outline" onclick='editSupplier(${JSON.stringify(s).replace(/'/g, "&apos;")})'>Edit</button>
                </td>
            </tr>
        `).join('');
    } catch(e) {}
}

function openSupplierModal() {
    document.getElementById('modalTitle').textContent = 'Add Supplier';
    document.getElementById('supplierForm').reset();
    document.getElementById('supplierId').value = '';
    openModal('supplierModal');
}

function closeSupplierModal() { clearInterval('supplierModal'); closeModal('supplierModal'); }

function editSupplier(s) {
    document.getElementById('modalTitle').textContent = 'Edit Supplier';
    document.getElementById('supplierId').value = s.id;
    document.getElementById('supplierName').value = s.name;
    document.getElementById('contactPerson').value = s.contact_person || '';
    document.getElementById('supplierEmail').value = s.email || '';
    document.getElementById('supplierPhone').value = s.phone || '';
    document.getElementById('supplierAddress').value = s.address || '';
    document.getElementById('leadTimeDays').value = s.lead_time_days;
    openModal('supplierModal');
}

async function saveSupplier(e) {
    e.preventDefault();
    const id = document.getElementById('supplierId').value;
    const isEdit = !!id;
    
    const payload = {
        name: document.getElementById('supplierName').value,
        contact_person: document.getElementById('contactPerson').value,
        email: document.getElementById('supplierEmail').value,
        phone: document.getElementById('supplierPhone').value,
        address: document.getElementById('supplierAddress').value,
        lead_time_days: parseInt(document.getElementById('leadTimeDays').value || 0)
    };

    try {
        if(isEdit) {
            await apiFetch(`/suppliers/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            showToast('Supplier updated successfully');
        } else {
            await apiFetch('/suppliers', { method: 'POST', body: JSON.stringify(payload) });
            showToast('Supplier added successfully');
        }
        closeModal('supplierModal');
        loadSuppliers();
    } catch(e) {}
}


// --- Transactions Logic --- //
async function loadTransactions() {
    try {
        const typeFilter = document.getElementById('filterType') ? document.getElementById('filterType').value : '';
        const qs = typeFilter ? `?type=${typeFilter}` : '';
        const transactions = await apiFetch(`/transactions${qs}`);
        const tbody = document.getElementById('transactionsTable');
        
        if (transactions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center">No transactions found.</td></tr>';
            return;
        }

        tbody.innerHTML = transactions.map(tx => {
            const badgeClass = tx.transaction_type === 'IN' ? 'badge-success' : (tx.transaction_type === 'OUT' ? 'badge-warning' : 'badge-info');
            return `
                <tr>
                    <td>${formatDate(tx.created_at)}</td>
                    <td><span class="badge ${badgeClass}">${tx.transaction_type}</span></td>
                    <td>${tx.product_name}</td>
                    <td>${tx.quantity}</td>
                    <td>${tx.reference_number || '-'}</td>
                    <td>${tx.creator_name}</td>
                    <td>${tx.notes || '-'}</td>
                </tr>
            `;
        }).join('');
    } catch(e) {}
}

async function loadProductsOptions() {
    try {
        const products = await apiFetch('/products');
        const select = document.getElementById('txProduct');
        if(!select) return;
        select.innerHTML = '<option value="">Select Product...</option>' + 
            products.map(p => `<option value="${p.id}">${p.sku} - ${p.name} (Stock: ${p.quantity_on_hand})</option>`).join('');
    } catch(e) {}
}

function openTransactionModal() {
    document.getElementById('transactionForm').reset();
    openModal('transactionModal');
}
function closeTransactionModal() { closeModal('transactionModal'); }

async function saveTransaction(e) {
    e.preventDefault();
    const payload = {
        transaction_type: document.getElementById('txType').value,
        product_id: parseInt(document.getElementById('txProduct').value),
        quantity: parseInt(document.getElementById('txQuantity').value),
        reference_number: document.getElementById('txReference').value,
        notes: document.getElementById('txNotes').value
    };

    try {
        await apiFetch('/transactions', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Transaction recorded. Stock updated.');
        closeTransactionModal();
        loadTransactions();
        loadProductsOptions(); // refresh stock numbers in dropdown
    } catch(e) {}
}

// --- Reports Logic --- //
let globalReportData = [];

async function loadReportData(search = '') {
    try {
        const products = await apiFetch(`/products${search ? `?search=${encodeURIComponent(search)}` : ''}`);
        globalReportData = products; // store for CSV export
        
        const tbody = document.getElementById('reportTableBody');
        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No data found.</td></tr>';
            document.getElementById('grandTotal').textContent = '₹ 0.00';
            return;
        }

        let totalValue = 0;
        tbody.innerHTML = products.map(p => {
            const itemValue = p.quantity_on_hand * p.unit_price;
            totalValue += itemValue;
            return `
                <tr>
                    <td>${p.sku}</td>
                    <td>${p.name}</td>
                    <td>${p.category_name || '-'}</td>
                    <td>${p.quantity_on_hand}</td>
                    <td>${formatCurrency(p.unit_price)}</td>
                    <td>${formatCurrency(itemValue)}</td>
                </tr>
            `;
        }).join('');
        
        document.getElementById('grandTotal').textContent = formatCurrency(totalValue);
        
    } catch(e) {}
}

function exportToCSV() {
    if(globalReportData.length === 0) {
        showToast("No data to export", "error"); return;
    }
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "SKU,Name,Category,Qty on Hand,Unit Price,Total Value\n";
    
    globalReportData.forEach(p => {
        const value = p.quantity_on_hand * p.unit_price;
        const row = [
            `"${p.sku}"`, `"${p.name}"`, `"${p.category_name || ''}"`,
            p.quantity_on_hand, p.unit_price, value
        ].join(",");
        csvContent += row + "\n";
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `inventory_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
