
// State Management
let notices = [];
let favorites = [];
let loggedInUser = null;
let currentPage = 1;
const noticesPerPage = 6;

// APIFarmer Configuration
const APIFARMER_KEY = 'YOUR_API_KEY'; // Replace with your actual API key
const WEATHER_API_URL = 'https://api.apifarmer.com/v1/weather/current';
const COMMODITY_API_URL = 'https://api.apifarmer.com/v1/commodities/prices';
const DEFAULT_LOCATION = { lat: 25.28307, lon: 83.11968 }; // Default: New York

// Mock Data Stores
let marketplacePosts = [];
let landRecords = [];
let transportPosts = [];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    showView('dashboard');
});

// Event Listeners
function setupEventListeners() {
    // Navigation buttons
    document.querySelectorAll('[data-view]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const view = e.target.dataset.view || e.target.closest('[data-view]').dataset.view;
            showView(view);
        });
    });

    // Auth button
    document.getElementById('auth-btn').addEventListener('click', () => {
        if (loggedInUser) {
            logout();
        } else {
            showLoginModal();
        }
    });

    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    // Search and filters
    document.getElementById('search-input').addEventListener('input', () => {
        currentPage = 1;
        displayNotices();
    });

    document.getElementById('category-filter').addEventListener('change', () => {
        currentPage = 1;
        displayNotices();
    });

    document.getElementById('priority-filter').addEventListener('change', () => {
        currentPage = 1;
        displayNotices();
    });

    document.getElementById('sort-filter').addEventListener('change', () => {
        currentPage = 1;
        displayNotices();
    });

    document.getElementById('clear-filters').addEventListener('click', () => {
        document.getElementById('search-input').value = '';
        document.getElementById('category-filter').value = '';
        document.getElementById('priority-filter').value = '';
        document.getElementById('sort-filter').value = 'date-desc';
        currentPage = 1;
        displayNotices();
    });

    document.getElementById('filter-toggle').addEventListener('click', () => {
        document.getElementById('filters').classList.toggle('active');
    });

    // Form submissions
    document.getElementById('notice-form').addEventListener('submit', handleSubmit);
    document.getElementById('marketplace-form').addEventListener('submit', handleMarketplaceSubmit);
    document.getElementById('land-form').addEventListener('submit', handleLandSubmit);
    document.getElementById('transport-form').addEventListener('submit', handleTransportSubmit);
    document.getElementById('crop-guidance-selector').addEventListener('change', loadGuidance);

    // Load more
    document.getElementById('load-more-btn').addEventListener('click', () => {
        currentPage++;
        displayNotices();
    });

    // Modal close
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('login-modal-close').addEventListener('click', closeModal);

    // Form inputs
    document.getElementById('title').addEventListener('input', updateTitleCount);
    document.getElementById('image-upload').addEventListener('change', handleImageUpload);
    document.getElementById('cancel-btn').addEventListener('click', () => showView('home'));

    // Rich text editor
    document.querySelectorAll('.editor-toolbar button').forEach(btn => {
        btn.addEventListener('click', () => {
            const command = btn.dataset.command;
            if (command === 'createLink') {
                const url = prompt('Enter the URL:');
                if (url) document.execCommand(command, false, url);
            } else {
                document.execCommand(command, false, null);
            }
        });
    });
}

// View Management
function showView(viewName) {
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    const targetBtn = document.querySelector(`[data-view="${viewName}"]`);
    if (targetBtn) {
        targetBtn.classList.add('active');
    } else if (viewName === 'my-notices' && document.getElementById('my-notices-nav')) {
        document.getElementById('my-notices-nav').classList.add('active');
    }

    document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
    document.getElementById(`${viewName}-view`).classList.add('active');

    if (viewName === 'dashboard') {
        updateDashboard();
    } else if (viewName === 'home') {
        currentPage = 1;
        displayNotices();
        updateStatistics();
    } else if (viewName === 'create') {
        resetForm();
    } else if (viewName === 'favorites') {
        loadFavorites();
    } else if (viewName === 'my-notices') {
        loadMyNotices();
    } else if (viewName === 'market') {
        loadMarketData();
    } else if (viewName === 'weather') {
        loadWeatherData();
    } else if (viewName === 'marketplace') {
        loadMarketplace();
    } else if (viewName === 'land') {
        loadLandRecords();
    } else if (viewName === 'guidance') {
        loadGuidance();
    } else if (viewName === 'transport') {
        loadTransport();
    } else if (viewName === 'schemes') {
        loadSchemes();
    }

    closeModal();
}

// Helper: Retry API Call
async function fetchWithRetry(url, options, retries = 3, delay = 1000) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            return await response.json();
        } catch (error) {
            if (i < retries - 1) {
                console.warn(`Retrying (${i + 1}/${retries})... Error: ${error.message}`);
                await new Promise(resolve => setTimeout(resolve, delay));
                continue;
            }
            throw error;
        }
    }
}

// Helper: Get User Location
function getUserLocation() {
    return new Promise((resolve) => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => resolve({ lat: position.coords.latitude, lon: position.coords.longitude }),
                () => resolve(DEFAULT_LOCATION),
                { timeout: 5000 }
            );
        } else {
            resolve(DEFAULT_LOCATION);
        }
    });
}

// Real-Time Data Fetching
async function fetchRealTimeData() {
    const weatherDataElement = document.getElementById('temperature');
    const cropPricesList = document.getElementById('crop-prices-list');

    // Get user location or use default
    const location = await getUserLocation();

    try {
        // Fetch weather data
        const weatherUrl = `${WEATHER_API_URL}?lat=${location.lat}&lon=${location.lon}&key=${APIFARMER_KEY}`;
        const weatherData = await fetchWithRetry(weatherUrl);
        const temperature = weatherData.current?.temperature_2m ?? 'N/A';
        weatherDataElement.textContent = temperature !== 'N/A' ? `${temperature}°C` : 'N/A';
    } catch (error) {
        console.error('Failed to fetch weather data:', error.message);
        weatherDataElement.textContent = 'Weather data unavailable';
        // Mock fallback
        weatherDataElement.textContent = '25°C (mock data)';
    }

    try {
        // Fetch crop prices
        const commoditiesUrl = `${COMMODITY_API_URL}?key=${APIFARMER_KEY}&crops=wheat,corn,rice`;
        const commoditiesData = await fetchWithRetry(commoditiesUrl);
        const crops = ['wheat', 'corn', 'rice'];
        cropPricesList.innerHTML = crops.map(crop => {
            const price = commoditiesData[crop]?.price ?? 'N/A';
            return `<li>${crop.charAt(0).toUpperCase() + crop.slice(1)}: $${price}/unit</li>`;
        }).join('');
    } catch (error) {
        console.error('Failed to fetch crop prices:', error.message);
        cropPricesList.innerHTML = '<li>Crop prices unavailable</li>';
        // Mock fallback
        cropPricesList.innerHTML = `
            <li>Wheat: $5.50/unit (mock data)</li>
            <li>Corn: $4.20/unit (mock data)</li>
            <li>Rice: $6.00/unit (mock data)</li>
        `;
    }
}

// My Notices
function loadMyNotices() {
    const myFilteredNotices = getFilteredNotices(true);
    const grid = document.getElementById('my-notices-grid');
    const emptyState = document.getElementById('empty-my-notices');

    // Fetch and display real-time data
    fetchRealTimeData();

    if (!loggedInUser) {
        grid.innerHTML = '';
        emptyState.innerHTML = `
            <div class="empty-icon"><i class="fas fa-lock"></i></div>
            <h3>Log in to see your notices!</h3>
            <p>You need to be logged in to view notices you've created.</p>
            <button class="btn" id="login-from-my-notices"><i class="fas fa-sign-in-alt"></i> Log In</button>
        `;
        emptyState.style.display = 'block';
        const loginBtn = document.getElementById('login-from-my-notices');
        if (loginBtn) {
            loginBtn.addEventListener('click', showLoginModal);
        }
        return;
    }

    if (myFilteredNotices.length === 0) {
        grid.innerHTML = '';
        emptyState.innerHTML = `
            <div class="empty-icon"><i class="fas fa-file-alt"></i></div>
            <h3>You haven't created any notices yet.</h3>
            <p>Start sharing with your community!</p>
            <button class="btn" id="create-notice-btn"><i class="fas fa-plus-circle"></i> Create New Notice</button>
        `;
        emptyState.style.display = 'block';

        // Attach event listener to the "Create New Notice" button
        const createNoticeBtn = document.getElementById('create-notice-btn');
        if (createNoticeBtn) {
            createNoticeBtn.addEventListener('click', () => showView('create'));
        }
        return;
    }

    emptyState.style.display = 'none';
    grid.innerHTML = myFilteredNotices.map(notice => createNoticeCard(notice)).join('');
    attachNoticeEventListeners(grid);
}

// Notice Filtering
function getFilteredNotices(isMyNotices = false) {
    let filteredNotices = notices;

    if (isMyNotices && loggedInUser) {
        filteredNotices = filteredNotices.filter(notice => notice.user === loggedInUser);
    }

    const searchTerm = document.getElementById('search-input').value.toLowerCase();
    const category = document.getElementById('category-filter').value;
    const priority = document.getElementById('priority-filter').value;
    const sort = document.getElementById('sort-filter').value;

    if (searchTerm) {
        filteredNotices = filteredNotices.filter(notice =>
            notice.title.toLowerCase().includes(searchTerm) ||
            notice.content.toLowerCase().includes(searchTerm)
        );
    }

    if (category) {
        filteredNotices = filteredNotices.filter(notice => notice.category === category);
    }

    if (priority) {
        filteredNotices = filteredNotices.filter(notice => notice.priority === priority);
    }

    if (sort === 'date-desc') {
        filteredNotices.sort((a, b) => new Date(b.date) - new Date(a.date));
    } else if (sort === 'date-asc') {
        filteredNotices.sort((a, b) => new Date(a.date) - new Date(b.date));
    } else if (sort === 'priority') {
        const priorityOrder = { urgent: 1, normal: 2, low: 3 };
        filteredNotices.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    } else if (sort === 'views') {
        filteredNotices.sort((a, b) => (b.views || 0) - (a.views || 0));
    }

    return filteredNotices;
}

// Create Notice Card
function createNoticeCard(notice) {
    const isFavorite = favorites.includes(notice.id);
    return `
        <div class="notice-card ${notice.priority}" data-id="${notice.id}">
            <div class="notice-header">
                <h3 class="notice-title">${notice.title}</h3>
                <span class="notice-category">${notice.category}</span>
            </div>
            ${notice.image ? `<img src="${notice.image}" alt="${notice.title}">` : ''}
            <div class="notice-content">${notice.content}</div>
            <div class="notice-meta">
                <span><i class="fas fa-user"></i> ${notice.contactName || 'Anonymous'}</span>
                <span><i class="fas fa-map-marker-alt"></i> ${notice.location || 'N/A'}</span>
                <span><i class="fas fa-clock"></i> ${new Date(notice.date).toLocaleDateString()}</span>
            </div>
            <div class="notice-actions">
                <div class="notice-stats">
                    <span><i class="fas fa-eye"></i> ${notice.views || 0}</span>
                    <span><i class="fas fa-comment"></i> ${notice.comments || 0}</span>
                </div>
                <div class="notice-buttons">
                    <button class="action-btn favorite ${isFavorite ? 'active' : ''}" data-id="${notice.id}">
                        <i class="fas fa-heart"></i>
                    </button>
                    <button class="action-btn share" data-id="${notice.id}">
                        <i class="fas fa-share-alt"></i>
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Attach Notice Event Listeners
function attachNoticeEventListeners(grid) {
    grid.querySelectorAll('.notice-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (!e.target.closest('.action-btn')) {
                const noticeId = card.dataset.id;
                showNoticeModal(noticeId);
            }
        });
    });

    grid.querySelectorAll('.favorite').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const noticeId = e.target.closest('.action-btn').dataset.id;
            toggleFavorite(noticeId);
        });
    });

    grid.querySelectorAll('.share').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const noticeId = e.target.closest('.action-btn').dataset.id;
            shareNotice(noticeId);
        });
    });
}

// Authentication
function showLoginModal() {
    document.getElementById('login-modal').style.display = 'flex';
    document.getElementById('login-form').addEventListener('submit', handleLogin);
}

function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    // Mock authentication
    if (username && password) {
        loggedInUser = username;
        document.getElementById('auth-btn').textContent = 'Log Out';
        document.getElementById('user-welcome').textContent = `Welcome, ${username}!`;
        closeModal();
        showView('dashboard');
        showToast('Logged in successfully!', 'success');
    } else {
        showToast('Invalid credentials', 'error');
    }
}

function logout() {
    loggedInUser = null;
    document.getElementById('auth-btn').textContent = 'Log In';
    document.getElementById('user-welcome').textContent = '';
    showView('home');
    showToast('Logged out successfully!', 'success');
}

// Notice Form Handling
function handleSubmit(e) {
    e.preventDefault();
    const title = document.getElementById('title').value;
    const category = document.getElementById('category').value;
    const content = document.getElementById('content').innerHTML;
    const contactName = document.getElementById('contact-name').value;
    const contactEmail = document.getElementById('contact-email').value;
    const contactPhone = document.getElementById('contact-phone').value;
    const location = document.getElementById('location').value;
    const priority = document.getElementById('priority').value;
    const expiryDate = document.getElementById('expiry-date').value;

    if (!loggedInUser) {
        showToast('Please log in to create a notice', 'error');
        showLoginModal();
        return;
    }

    const notice = {
        id: Date.now().toString(),
        title,
        category,
        content,
        contactName,
        contactEmail,
        contactPhone,
        location,
        priority,
        expiryDate,
        user: loggedInUser,
        date: new Date(),
        views: 0,
        comments: 0,
        image: document.getElementById('image-preview-container').dataset.image || ''
    };

    notices.push(notice);
    showToast('Notice created successfully!', 'success');
    resetForm();
    showView('my-notices');
}

function resetForm() {
    document.getElementById('notice-form').reset();
    document.getElementById('content').innerHTML = '';
    document.getElementById('image-preview-container').innerHTML = '';
    document.getElementById('image-preview-container').dataset.image = '';
    document.getElementById('title-count').textContent = '0';
    document.getElementById('form-title').textContent = 'Create Notice';
    document.getElementById('submit-btn').innerHTML = '<i class="fas fa-paper-plane"></i> Publish Notice';
    document.getElementById('notice-form').onsubmit = handleSubmit;
}

function updateTitleCount() {
    const title = document.getElementById('title').value;
    document.getElementById('title-count').textContent = title.length;
}

function handleImageUpload(e) {
    const file = e.target.files[0];
    if (file) {
        if (file.size > 2 * 1024 * 1024) {
            showToast('Image size exceeds 2MB', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const img = document.createElement('img');
            img.src = reader.result;
            const preview = document.createElement('div');
            preview.className = 'image-preview';
            preview.appendChild(img);
            const removeBtn = document.createElement('button');
            removeBtn.className = 'remove-image';
            removeBtn.innerHTML = '×';
            removeBtn.addEventListener('click', () => {
                preview.remove();
                document.getElementById('image-preview-container').dataset.image = '';
            });
            preview.appendChild(removeBtn);
            document.getElementById('image-preview-container').innerHTML = '';
            document.getElementById('image-preview-container').appendChild(preview);
            document.getElementById('image-preview-container').dataset.image = reader.result;
        };
        reader.readAsDataURL(file);
    }
}

// Display Notices
function displayNotices() {
    const filteredNotices = getFilteredNotices(false);
    const grid = document.getElementById('notices-grid');
    const emptyState = document.getElementById('empty-state');
    const loadMoreBtn = document.getElementById('load-more-btn');

    if (filteredNotices.length === 0) {
        grid.innerHTML = '';
        emptyState.style.display = 'block';
        loadMoreBtn.style.display = 'none';
        return;
    }

    emptyState.style.display = 'none';
    const start = (currentPage - 1) * noticesPerPage;
    const end = start + noticesPerPage;
    const paginatedNotices = filteredNotices.slice(0, end);
    grid.innerHTML = paginatedNotices.map(notice => createNoticeCard(notice)).join('');
    loadMoreBtn.style.display = end < filteredNotices.length ? 'block' : 'none';
    attachNoticeEventListeners(grid);
}

// Statistics
function updateStatistics() {
    const totalNotices = notices.length;
    const weekNotices = notices.filter(n => new Date(n.date) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length;
    const urgentNotices = notices.filter(n => n.priority === 'urgent').length;

    document.getElementById('total-notices').textContent = totalNotices;
    document.getElementById('week-notices').textContent = weekNotices;
    document.getElementById('urgent-notices').textContent = urgentNotices;
    document.getElementById('dashboard-total-notices').textContent = totalNotices;
}

// Favorites
function loadFavorites() {
    const grid = document.getElementById('favorites-grid');
    const emptyState = document.getElementById('empty-favorites');
    const favoriteNotices = notices.filter(notice => favorites.includes(notice.id));

    if (favoriteNotices.length === 0) {
        grid.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';
    grid.innerHTML = favoriteNotices.map(notice => createNoticeCard(notice)).join('');
    attachNoticeEventListeners(grid);
}

function toggleFavorite(noticeId) {
    const index = favorites.indexOf(noticeId);
    if (index === -1) {
        favorites.push(noticeId);
        showToast('Added to favorites', 'success');
    } else {
        favorites.splice(index, 1);
        showToast('Removed from favorites', 'success');
    }
    if (document.getElementById('favorites-view').classList.contains('active')) {
        loadFavorites();
    }
    if (document.getElementById('home-view').classList.contains('active')) {
        displayNotices();
    }
    if (document.getElementById('my-notices-view').classList.contains('active')) {
        loadMyNotices();
    }
}

// Sharing
function shareNotice(noticeId) {
    const notice = notices.find(n => n.id === noticeId);
    if (!notice) return;

    const shareData = {
        title: notice.title,
        text: notice.content,
        url: window.location.href
    };

    if (navigator.share) {
        navigator.share(shareData).catch(err => console.error('Share failed:', err));
    } else {
        // Fallback: Copy link to clipboard
        navigator.clipboard.writeText(window.location.href).then(() => {
            showToast('Link copied to clipboard', 'success');
        }).catch(() => {
            showToast('Failed to copy link', 'error');
        });
    }
}

// Notice Modal
function showNoticeModal(noticeId) {
    const notice = notices.find(n => n.id === noticeId);
    if (!notice) return;

    notice.views = (notice.views || 0) + 1;
    document.getElementById('modal-title').textContent = notice.title;
    document.getElementById('modal-body').innerHTML = `
        ${notice.image ? `<img src="${notice.image}" alt="${notice.title}" style="max-width: 100%; border-radius: var(--radius);">` : ''}
        <p><strong>Category:</strong> ${notice.category}</p>
        <p>${notice.content}</p>
        <p><strong>Contact:</strong> ${notice.contactName || 'Anonymous'}</p>
        ${notice.contactEmail ? `<p><strong>Email:</strong> ${notice.contactEmail}</p>` : ''}
        ${notice.contactPhone ? `<p><strong>Phone:</strong> ${notice.contactPhone}</p>` : ''}
        ${notice.location ? `<p><strong>Location:</strong> ${notice.location}</p>` : ''}
        <p><strong>Posted:</strong> ${new Date(notice.date).toLocaleDateString()}</p>
        <p><strong>Priority:</strong> ${notice.priority}</p>
        ${notice.expiryDate ? `<p><strong>Expires:</strong> ${new Date(notice.expiryDate).toLocaleDateString()}</p>` : ''}
    `;

    const favoriteBtn = document.getElementById('favorite-btn');
    const favoriteIcon = document.getElementById('favorite-icon');
    const favoriteText = document.getElementById('favorite-text');
    const isFavorite = favorites.includes(noticeId);
    favoriteIcon.className = isFavorite ? 'fas fa-heart' : 'far fa-heart';
    favoriteText.textContent = isFavorite ? 'Remove from Favorites' : 'Add to Favorites';
    favoriteBtn.onclick = () => {
        toggleFavorite(noticeId);
        showNoticeModal(noticeId);
    };

    document.getElementById('edit-btn').style.display = notice.user === loggedInUser ? 'inline-flex' : 'none';
    document.getElementById('delete-btn').style.display = notice.user === loggedInUser ? 'inline-flex' : 'none';
    document.getElementById('edit-btn').onclick = () => editNotice(noticeId);
    document.getElementById('delete-btn').onclick = () => deleteNotice(noticeId);
    document.getElementById('share-btn').onclick = () => shareNotice(noticeId);

    document.getElementById('notice-modal').style.display = 'flex';
}

// Edit and Delete Notices
function editNotice(noticeId) {
    const notice = notices.find(n => n.id === noticeId);
    if (!notice || notice.user !== loggedInUser) {
        showToast('Unauthorized to edit this notice', 'error');
        return;
    }

    document.getElementById('form-title').textContent = 'Edit Notice';
    document.getElementById('title').value = notice.title;
    document.getElementById('category').value = notice.category;
    document.getElementById('content').innerHTML = notice.content;
    document.getElementById('contact-name').value = notice.contactName || '';
    document.getElementById('contact-email').value = notice.contactEmail || '';
    document.getElementById('contact-phone').value = notice.contactPhone || '';
    document.getElementById('location').value = notice.location || '';
    document.getElementById('priority').value = notice.priority;
    document.getElementById('expiry-date').value = notice.expiryDate || '';
    if (notice.image) {
        const preview = document.createElement('div');
        preview.className = 'image-preview';
        const img = document.createElement('img');
        img.src = notice.image;
        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-image';
        removeBtn.innerHTML = '×';
        removeBtn.addEventListener('click', () => {
            preview.remove();
            document.getElementById('image-preview-container').dataset.image = '';
        });
        preview.appendChild(img);
        preview.appendChild(removeBtn);
        document.getElementById('image-preview-container').innerHTML = '';
        document.getElementById('image-preview-container').appendChild(preview);
        document.getElementById('image-preview-container').dataset.image = notice.image;
    }

    document.getElementById('submit-btn').innerHTML = '<i class="fas fa-save"></i> Save Changes';
    document.getElementById('notice-form').onsubmit = (e) => {
        e.preventDefault();
        const updatedNotice = {
            id: noticeId,
            title: document.getElementById('title').value,
            category: document.getElementById('category').value,
            content: document.getElementById('content').innerHTML,
            contactName: document.getElementById('contact-name').value,
            contactEmail: document.getElementById('contact-email').value,
            contactPhone: document.getElementById('contact-phone').value,
            location: document.getElementById('location').value,
            priority: document.getElementById('priority').value,
            expiryDate: document.getElementById('expiry-date').value,
            user: notice.user,
            date: notice.date,
            views: notice.views,
            comments: notice.comments,
            image: document.getElementById('image-preview-container').dataset.image || ''
        };

        notices = notices.map(n => n.id === noticeId ? updatedNotice : n);
        showToast('Notice updated successfully!', 'success');
        resetForm();
        showView('my-notices');
    };

    showView('create');
}

function deleteNotice(noticeId) {
    if (!loggedInUser) {
        showToast('Please log in to delete a notice', 'error');
        return;
    }

    const notice = notices.find(n => n.id === noticeId);
    if (notice.user !== loggedInUser) {
        showToast('Unauthorized to delete this notice', 'error');
        return;
    }

    notices = notices.filter(n => n.id !== noticeId);
    favorites = favorites.filter(id => id !== noticeId);
    showToast('Notice deleted successfully!', 'success');
    closeModal();
    if (document.getElementById('my-notices-view').classList.contains('active')) {
        loadMyNotices();
    } else if (document.getElementById('favorites-view').classList.contains('active')) {
        loadFavorites();
    } else {
        displayNotices();
    }
}

// Dashboard
function updateDashboard() {
    updateStatistics();
    document.getElementById('marketplace-posts').textContent = marketplacePosts.length;
    document.getElementById('land-records').textContent = landRecords.length;
    document.getElementById('transport-posts').textContent = transportPosts.length;

    // Populate recent sections
    document.getElementById('recent-notices').innerHTML = `
        <h3>Recent Notices</h3>
        ${notices.slice(0, 3).map(notice => createNoticeCard(notice)).join('')}
    `;
    attachNoticeEventListeners(document.getElementById('recent-notices'));

    document.getElementById('recent-marketplace').innerHTML = `
        <h3>Recent Marketplace Posts</h3>
        ${marketplacePosts.slice(0, 3).map(post => createMarketplaceCard(post)).join('')}
    `;
    document.getElementById('recent-land').innerHTML = `
        <h3>Recent Land Records</h3>
        ${landRecords.slice(0, 3).map(record => createLandCard(record)).join('')}
    `;
    document.getElementById('recent-transport').innerHTML = `
        <h3>Recent Transport Posts</h3>
        ${transportPosts.slice(0, 3).map(post => createTransportCard(post)).join('')}
    `;

    // Fetch dashboard data
    fetchRealTimeData().then(() => {
        const temp = document.getElementById('temperature').textContent;
        document.getElementById('dashboard-temperature').textContent = temp.includes('mock') ? '25°C' : temp;
        const cropPrice = document.getElementById('crop-prices-list').querySelector('li')?.textContent.match(/Wheat: \$([\d.]+)/)?.[1] || '5.50';
        document.getElementById('dashboard-crop-price').textContent = `₹${cropPrice}`;
    });
}

// Market and Weather Data
function loadMarketData() {
    fetchRealTimeData().then(() => {
        const cropPrice = document.getElementById('crop-prices-list').querySelector('li')?.textContent.match(/Wheat: \$([\d.]+)/)?.[1] || '5.50';
        document.getElementById('crop-market-price').textContent = `₹${cropPrice}`;
    });
}

function loadWeatherData() {
    fetchRealTimeData().then(() => {
        const temp = document.getElementById('temperature').textContent;
        document.getElementById('weather-today').textContent = temp.includes('mock') ? '25°C' : temp;
        document.getElementById('weather-details').textContent = 'Updated just now';
    });
}

// Marketplace
function handleMarketplaceSubmit(e) {
    e.preventDefault();
    if (!loggedInUser) {
        showToast('Please log in to post to the marketplace', 'error');
        showLoginModal();
        return;
    }

    const post = {
        id: Date.now().toString(),
        type: document.getElementById('marketplace-type').value,
        item: document.getElementById('marketplace-item').value,
        price: document.getElementById('marketplace-price').value,
        contact: document.getElementById('marketplace-contact').value,
        user: loggedInUser,
        date: new Date()
    };

    marketplacePosts.push(post);
    document.getElementById('marketplace-form').reset();
    showToast('Marketplace post created successfully!', 'success');
    loadMarketplace();
}

function createMarketplaceCard(post) {
    return `
        <div class="stat-card">
            <span class="stat-icon">🏷️</span>
            <div class="stat-info">
                <h3>${post.item} (${post.type.replace('-', ' ')})</h3>
                <p>Price: ₹${post.price}</p>
                <p>Contact: ${post.contact}</p>
                <p>Posted: ${new Date(post.date).toLocaleDateString()}</p>
            </div>
        </div>
    `;
}

function loadMarketplace() {
    const list = document.getElementById('marketplace-list');
    list.innerHTML = marketplacePosts.map(post => createMarketplaceCard(post)).join('');
}

// Land Records
function handleLandSubmit(e) {
    e.preventDefault();
    if (!loggedInUser) {
        showToast('Please log in to save land records', 'error');
        showLoginModal();
        return;
    }

    const record = {
        id: Date.now().toString(),
        khata: document.getElementById('land-khata').value,
        area: document.getElementById('land-area').value,
        crop: document.getElementById('land-crop').value,
        user: loggedInUser,
        date: new Date()
    };

    landRecords.push(record);
    document.getElementById('land-form').reset();
    showToast('Land record saved successfully!', 'success');
    loadLandRecords();
}

function createLandCard(record) {
    return `
        <div class="stat-card">
            <span class="stat-icon">🚜</span>
            <div class="stat-info">
                <h3>Khata: ${record.khata}</h3>
                <p>Area: ${record.area} acres</p>
                <p>Crop: ${record.crop}</p>
                <p>Added: ${new Date(record.date).toLocaleDateString()}</p>
            </div>
        </div>
    `;
}

function loadLandRecords() {
    const list = document.getElementById('land-list');
    list.innerHTML = landRecords.map(record => createLandCard(record)).join('');
}

// Guidance
function loadGuidance() {
    const crop = document.getElementById('crop-guidance-selector').value;
    const tips = document.getElementById('guidance-tips');
    const guidanceData = {
        wheat: 'Water 3-5 times during the season. Use NPK fertilizers. Harvest in 120-150 days.',
        rice: 'Maintain flooded fields initially. Apply urea in split doses. Harvest in 100-130 days.',
        cotton: 'Ensure well-drained soil. Apply pesticides for bollworms. Harvest in 150-180 days.',
        sugarcane: 'Irrigate every 10-15 days. Use organic manure. Harvest in 12-18 months.'
    };

    tips.innerHTML = crop ? `<p><strong>${crop.charAt(0).toUpperCase() + crop.slice(1)} Tips:</strong> ${guidanceData[crop]}</p>` : '<p>Select a crop to view guidance.</p>';
}

// Transport
function handleTransportSubmit(e) {
    e.preventDefault();
    if (!loggedInUser) {
        showToast('Please log in to post transport details', 'error');
        showLoginModal();
        return;
    }

    const post = {
        id: Date.now().toString(),
        from: document.getElementById('from-village').value,
        to: document.getElementById('to-market').value,
        date: document.getElementById('transport-date').value,
        vehicle: document.getElementById('vehicle-details').value,
        user: loggedInUser,
        posted: new Date()
    };

    transportPosts.push(post);
    document.getElementById('transport-form').reset();
    showToast('Transport post created successfully!', 'success');
    loadTransport();
}

function createTransportCard(post) {
    return `
        <div class="stat-card">
            <span class="stat-icon">🚚</span>
            <div class="stat-info">
                <h3>From ${post.from} to ${post.to}</h3>
                <p>Date: ${new Date(post.date).toLocaleDateString()}</p>
                <p>Vehicle: ${post.vehicle}</p>
                <p>Posted: ${new Date(post.posted).toLocaleDateString()}</p>
            </div>
        </div>
    `;
}

function loadTransport() {
    const list = document.getElementById('transport-list');
    list.innerHTML = transportPosts.map(post => createTransportCard(post)).join('');
}

// Schemes
function loadSchemes() {
    // Static content already in HTML, no dynamic updates needed
}

// Theme Toggle
function toggleTheme() {
    const isDark = document.body.dataset.theme === 'dark';
    document.body.dataset.theme = isDark ? 'light' : 'dark';
    document.getElementById('theme-toggle').innerHTML = isDark ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
}

// Toast Notifications
function showToast(message, type) {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${type === 'success' ? '✅' : '❌'}</span>
        <p>${message}</p>
    `;
    document.getElementById('toast-container').appendChild(toast);
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// Modal Control
function closeModal() {
    document.getElementById('notice-modal').style.display = 'none';
    document.getElementById('login-modal').style.display = 'none';
}
