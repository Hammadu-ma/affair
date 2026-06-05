// nav.js - Unified Navigation for JUMJ Admin Dashboard
// Sidebar appears ONLY on desktop (width > 768px)
// Bottom navigation appears ONLY on mobile (width ≤ 768px)
// INCLUDES: Payments, Members, Unpaid, Reminders pages

// Navigation configuration
const NAV_CONFIG = {
    // Define all pages with their routes
    pages: {
        payments: {
            name: 'Payments',
            icon: 'fa-credit-card',
            path: 'payments.html',
            description: 'Manage member contributions'
        },
        members: {
            name: 'Members',
            icon: 'fa-users',
            path: 'members.html',
            description: 'View and edit members'
        },
        unpaid: {
            name: 'Unpaid',
            icon: 'fa-exclamation-triangle',
            path: 'unpaid.html',
            description: 'Track unpaid members'
        },
        reminders: {
            name: 'Reminders',
            icon: 'fa-bell',
            path: 'reminders.html',
            description: 'Automated payment reminders'
        }
    },
    
    // Current active page (set from window location)
    currentPage: null,
    isMobile: window.innerWidth <= 768,
    
    // Initialize navigation
    init() {
        this.detectCurrentPage();
        this.createSidebar();
        this.createBottomNav();
        this.createMobileMenuToggle();
        this.setupEventListeners();
        this.updatePageTitle();
        this.handleResize();
        this.addGlobalPadding();
        
        // Listen for window resize
        window.addEventListener('resize', () => this.handleResize());
        
        // Listen for modal open/close to adjust z-index
        this.setupModalObservers();
    },
    
    // Add global padding to body to prevent content from hiding under bottom nav
    addGlobalPadding() {
        if (!document.getElementById('bottomNavPaddingStyles')) {
            const styles = document.createElement('style');
            styles.id = 'bottomNavPaddingStyles';
            styles.textContent = `
                /* Global padding for bottom navigation on mobile */
                @media (max-width: 768px) {
                    body {
                        padding-bottom: 80px !important;
                    }
                    
                    /* Make sure modals appear ABOVE bottom navigation */
                    .modal-overlay,
                    .modal-overlay-modern,
                    .success-screen,
                    [class*="modal"],
                    [id*="Modal"] {
                        z-index: 10000 !important;
                    }
                    
                    /* Ensure bottom nav doesn't cover modal content */
                    .bottom-nav-modern {
                        z-index: 999;
                    }
                    
                    /* Add extra padding to scrollable containers */
                    .modal-body,
                    .history-list,
                    .members-grid {
                        padding-bottom: 20px;
                    }
                }
            `;
            document.head.appendChild(styles);
        }
    },
    
    // Setup observers to adjust z-index when modals open/close
    setupModalObservers() {
        // Watch for dynamically added modals
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) {
                        // Check if added node is a modal or contains modal
                        if (node.classList && (
                            node.classList.contains('modal-overlay') ||
                            node.classList.contains('modal-overlay-modern') ||
                            node.classList.contains('success-screen') ||
                            node.id === 'editModal' ||
                            node.id === 'historyModal' ||
                            node.id === 'testModal'
                        )) {
                            // Ensure modal has high z-index
                            node.style.zIndex = '10001';
                            
                            // Also ensure bottom nav is lower
                            const bottomNav = document.getElementById('bottomNavModern');
                            if (bottomNav) bottomNav.style.zIndex = '999';
                        }
                    }
                });
            });
        });
        
        observer.observe(document.body, { childList: true, subtree: true });
    },
    
    handleResize() {
        this.isMobile = window.innerWidth <= 768;
        const sidebar = document.getElementById('modernSidebar');
        const bottomNav = document.getElementById('bottomNavModern');
        const mobileToggle = document.getElementById('mobileMenuToggle');
        
        if (this.isMobile) {
            // Mobile mode: hide sidebar by default, show bottom nav
            if (sidebar) {
                sidebar.classList.add('mobile-mode');
                sidebar.classList.remove('collapsed');
            }
            if (bottomNav) {
                bottomNav.style.display = 'flex';
                bottomNav.style.zIndex = '999';
            }
            if (mobileToggle) mobileToggle.style.display = 'flex';
            document.body.classList.remove('sidebar-collapsed');
            document.body.style.paddingLeft = '0';
            document.body.style.paddingBottom = '80px';
        } else {
            // Desktop mode: show sidebar, hide bottom nav
            if (sidebar) {
                sidebar.classList.remove('mobile-mode');
                sidebar.classList.remove('mobile-open');
            }
            if (bottomNav) bottomNav.style.display = 'none';
            if (mobileToggle) mobileToggle.style.display = 'none';
            document.body.style.paddingBottom = '0';
            
            // Restore sidebar collapsed state from localStorage
            const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
            if (isCollapsed) {
                sidebar?.classList.add('collapsed');
                document.body.classList.add('sidebar-collapsed');
                document.body.style.paddingLeft = '80px';
            } else {
                document.body.style.paddingLeft = '280px';
            }
            
            // Remove overlay
            const overlay = document.getElementById('sidebarOverlay');
            if (overlay) overlay.classList.remove('show');
        }
    },
    
    // Detect which page we're on
    detectCurrentPage() {
        const path = window.location.pathname;
        const fileName = path.split('/').pop();
        
        if (fileName.includes('payments') || fileName === '' || fileName === 'index.html') {
            this.currentPage = 'payments';
        } else if (fileName.includes('members')) {
            this.currentPage = 'members';
        } else if (fileName.includes('unpaid')) {
            this.currentPage = 'unpaid';
        } else if (fileName.includes('reminders')) {
            this.currentPage = 'reminders';
        } else {
            this.currentPage = 'payments';
        }
    },
    
    // Create sidebar navigation (DESKTOP ONLY)
    createSidebar() {
        // Check if sidebar already exists
        if (document.getElementById('modernSidebar')) return;
        
        const sidebar = document.createElement('aside');
        sidebar.id = 'modernSidebar';
        sidebar.innerHTML = `
            <div class="sidebar-header">
                <div class="logo">
                    <div class="logo-icon">
                        <i class="fa fa-crown"></i>
                    </div>
                    <div class="logo-text">
                        <h2>JUMJ</h2>
                        <p>Admin Portal</p>
                    </div>
                </div>
                <button class="sidebar-toggle" id="sidebarToggle">
                    <i class="fa fa-chevron-left"></i>
                </button>
            </div>
            <nav class="sidebar-nav">
                <a href="payments.html" class="nav-link ${this.currentPage === 'payments' ? 'active' : ''}" data-page="payments">
                    <i class="fa fa-credit-card"></i>
                    <span>Payments</span>
                    <span class="nav-badge" id="pendingBadge">0</span>
                </a>
                <a href="members.html" class="nav-link ${this.currentPage === 'members' ? 'active' : ''}" data-page="members">
                    <i class="fa fa-users"></i>
                    <span>Members</span>
                </a>
                <a href="unpaid.html" class="nav-link ${this.currentPage === 'unpaid' ? 'active' : ''}" data-page="unpaid">
                    <i class="fa fa-exclamation-triangle"></i>
                    <span>Unpaid</span>
                    <span class="nav-badge warning" id="unpaidBadge">0</span>
                </a>
                <a href="reminders.html" class="nav-link ${this.currentPage === 'reminders' ? 'active' : ''}" data-page="reminders">
                    <i class="fa fa-bell"></i>
                    <span>Reminders</span>
                </a>
            </nav>
            <div class="sidebar-footer">
                <div class="admin-info" id="adminInfo">
                    <div class="admin-avatar" id="adminAvatar">A</div>
                    <div class="admin-details">
                        <span id="adminName">Admin</span>
                        <small>Administrator</small>
                    </div>
                </div>
                <button class="logout-btn" id="sidebarLogoutBtn">
                    <i class="fa fa-sign-out-alt"></i>
                    <span>Logout</span>
                </button>
            </div>
        `;
        
        // Insert sidebar at the beginning of body
        document.body.insertBefore(sidebar, document.body.firstChild);
        
        // Add sidebar styles
        this.addSidebarStyles();
    },
    
    // Add sidebar CSS
    addSidebarStyles() {
        if (document.getElementById('sidebarStyles')) return;
        
        const styles = document.createElement('style');
        styles.id = 'sidebarStyles';
        styles.textContent = `
            /* Modern Sidebar Styles - DESKTOP ONLY */
            #modernSidebar {
                position: fixed;
                left: 0;
                top: 0;
                bottom: 0;
                width: 280px;
                background: linear-gradient(180deg, #0f172a 0%, #1e293b 100%);
                color: white;
                display: flex;
                flex-direction: column;
                z-index: 1000;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                box-shadow: 4px 0 20px rgba(0,0,0,0.1);
            }
            
            /* Desktop styles */
            @media (min-width: 769px) {
                #modernSidebar {
                    display: flex;
                }
                
                #modernSidebar.collapsed {
                    width: 80px;
                }
                
                #modernSidebar.collapsed .logo-text,
                #modernSidebar.collapsed .nav-link span,
                #modernSidebar.collapsed .admin-details,
                #modernSidebar.collapsed .logout-btn span,
                #modernSidebar.collapsed .nav-badge {
                    display: none;
                }
                
                #modernSidebar.collapsed .nav-link {
                    justify-content: center;
                    padding: 12px;
                }
                
                #modernSidebar.collapsed .nav-link i {
                    margin: 0;
                    font-size: 1.3rem;
                }
                
                #modernSidebar.collapsed .sidebar-header {
                    justify-content: center;
                }
                
                #modernSidebar.collapsed .sidebar-toggle i {
                    transform: rotate(180deg);
                }
                
                body {
                    padding-left: 280px;
                    transition: padding-left 0.3s;
                }
                
                body.sidebar-collapsed {
                    padding-left: 80px;
                }
            }
            
            /* Mobile styles - sidebar hidden by default */
            @media (max-width: 768px) {
                #modernSidebar {
                    transform: translateX(-100%);
                    width: 280px;
                    display: flex;
                    z-index: 1001;
                }
                
                #modernSidebar.mobile-open {
                    transform: translateX(0);
                }
                
                body {
                    padding-left: 0 !important;
                }
            }
            
            .sidebar-header {
                padding: 24px 20px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                border-bottom: 1px solid rgba(255,255,255,0.1);
            }
            
            .logo {
                display: flex;
                align-items: center;
                gap: 12px;
            }
            
            .logo-icon {
                width: 40px;
                height: 40px;
                background: linear-gradient(135deg, #3b82f6, #8b5cf6);
                border-radius: 12px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.2rem;
            }
            
            .logo-text h2 {
                font-size: 1.3rem;
                font-weight: 700;
                margin: 0;
                background: linear-gradient(135deg, #fff, #94a3b8);
                background-clip: text;
                -webkit-background-clip: text;
                color: transparent;
            }
            
            .logo-text p {
                font-size: 0.7rem;
                color: #94a3b8;
                margin: 0;
            }
            
            .sidebar-toggle {
                background: rgba(255,255,255,0.1);
                border: none;
                width: 32px;
                height: 32px;
                border-radius: 8px;
                color: white;
                cursor: pointer;
                transition: all 0.2s;
            }
            
            .sidebar-toggle:hover {
                background: rgba(255,255,255,0.2);
            }
            
            .sidebar-nav {
                flex: 1;
                padding: 20px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            
            .nav-link {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px 16px;
                border-radius: 12px;
                color: #cbd5e1;
                text-decoration: none;
                transition: all 0.2s;
                position: relative;
            }
            
            .nav-link:hover {
                background: rgba(255,255,255,0.08);
                color: white;
            }
            
            .nav-link.active {
                background: linear-gradient(135deg, #3b82f6, #8b5cf6);
                color: white;
                box-shadow: 0 4px 12px rgba(59,130,246,0.3);
            }
            
            .nav-link i {
                width: 24px;
                font-size: 1.1rem;
            }
            
            .nav-link span {
                flex: 1;
                font-size: 0.9rem;
                font-weight: 500;
            }
            
            .nav-badge {
                background: #ef4444;
                color: white;
                padding: 2px 8px;
                border-radius: 20px;
                font-size: 0.7rem;
                font-weight: 600;
            }
            
            .nav-badge.warning {
                background: #f59e0b;
            }
            
            .sidebar-footer {
                padding: 20px;
                border-top: 1px solid rgba(255,255,255,0.1);
            }
            
            .admin-info {
                display: flex;
                align-items: center;
                gap: 12px;
                margin-bottom: 16px;
                padding: 8px;
                border-radius: 12px;
                background: rgba(255,255,255,0.05);
            }
            
            .admin-avatar {
                width: 40px;
                height: 40px;
                background: linear-gradient(135deg, #10b981, #34d399);
                border-radius: 10px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-weight: 700;
                font-size: 1rem;
            }
            
            .admin-details {
                flex: 1;
            }
            
            .admin-details span {
                display: block;
                font-size: 0.85rem;
                font-weight: 600;
            }
            
            .admin-details small {
                font-size: 0.7rem;
                color: #94a3b8;
            }
            
            .logout-btn {
                width: 100%;
                padding: 10px;
                background: rgba(239,68,68,0.15);
                border: 1px solid rgba(239,68,68,0.3);
                border-radius: 10px;
                color: #f87171;
                cursor: pointer;
                transition: all 0.2s;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                font-size: 0.85rem;
                font-weight: 500;
            }
            
            .logout-btn:hover {
                background: rgba(239,68,68,0.25);
                border-color: #ef4444;
            }
            
            /* Bottom Navigation (MOBILE ONLY) - FIXED Z-INDEX */
            .bottom-nav-modern {
                position: fixed;
                bottom: 0;
                left: 0;
                right: 0;
                background: rgba(255,255,255,0.95);
                backdrop-filter: blur(20px);
                justify-content: space-around;
                padding: 12px 16px 20px;
                border-top: 1px solid #e2e8f0;
                z-index: 999;
            }
            
            /* Make sure bottom nav doesn't overlap modals */
            .modal-overlay,
            .modal-overlay-modern,
            .success-screen,
            [id$="Modal"],
            [class*="modal"] {
                z-index: 10000 !important;
            }
            
            @media (min-width: 769px) {
                .bottom-nav-modern {
                    display: none !important;
                }
            }
            
            @media (max-width: 768px) {
                .bottom-nav-modern {
                    display: flex;
                }
            }
            
            .bottom-nav-item {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 4px;
                color: #64748b;
                text-decoration: none;
                font-size: 0.7rem;
                transition: all 0.2s;
                padding: 6px 12px;
                border-radius: 30px;
            }
            
            .bottom-nav-item i {
                font-size: 1.3rem;
            }
            
            .bottom-nav-item.active {
                background: #0f172a;
                color: white;
            }
            
            /* Mobile Menu Toggle Button */
            .mobile-menu-toggle {
                position: fixed;
                top: 16px;
                left: 16px;
                background: white;
                border: none;
                width: 44px;
                height: 44px;
                border-radius: 12px;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                z-index: 1001;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
            
            @media (min-width: 769px) {
                .mobile-menu-toggle {
                    display: none !important;
                }
            }
            
            @media (max-width: 768px) {
                .mobile-menu-toggle {
                    display: flex;
                }
            }
            
            /* Overlay for mobile */
            .sidebar-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0,0,0,0.5);
                z-index: 1000;
                display: none;
            }
            
            .sidebar-overlay.show {
                display: block;
            }
            
            @media (min-width: 769px) {
                .sidebar-overlay {
                    display: none !important;
                }
            }
        `;
        
        document.head.appendChild(styles);
    },
    
    // Create bottom navigation (MOBILE ONLY)
    createBottomNav() {
        if (document.getElementById('bottomNavModern')) return;
        
        const bottomNav = document.createElement('div');
        bottomNav.id = 'bottomNavModern';
        bottomNav.className = 'bottom-nav-modern';
        bottomNav.innerHTML = `
            <a href="payments.html" class="bottom-nav-item ${this.currentPage === 'payments' ? 'active' : ''}" data-page="payments">
                <i class="fa fa-credit-card"></i>
                <span>Payments</span>
            </a>
            <a href="members.html" class="bottom-nav-item ${this.currentPage === 'members' ? 'active' : ''}" data-page="members">
                <i class="fa fa-users"></i>
                <span>Members</span>
            </a>
            <a href="unpaid.html" class="bottom-nav-item ${this.currentPage === 'unpaid' ? 'active' : ''}" data-page="unpaid">
                <i class="fa fa-exclamation-triangle"></i>
                <span>Unpaid</span>
            </a>
            <a href="reminders.html" class="bottom-nav-item ${this.currentPage === 'reminders' ? 'active' : ''}" data-page="reminders">
                <i class="fa fa-bell"></i>
                <span>Remind</span>
            </a>
        `;
        
        document.body.appendChild(bottomNav);
    },
    
    // Create mobile menu toggle button (visible only on mobile)
    createMobileMenuToggle() {
        if (document.getElementById('mobileMenuToggle')) return;
        
        const toggle = document.createElement('button');
        toggle.id = 'mobileMenuToggle';
        toggle.className = 'mobile-menu-toggle';
        toggle.innerHTML = '<i class="fa fa-bars"></i>';
        toggle.onclick = () => this.toggleMobileSidebar();
        
        document.body.appendChild(toggle);
        
        // Create overlay
        const overlay = document.createElement('div');
        overlay.id = 'sidebarOverlay';
        overlay.className = 'sidebar-overlay';
        overlay.onclick = () => this.closeMobileSidebar();
        document.body.appendChild(overlay);
    },
    
    toggleMobileSidebar() {
        const sidebar = document.getElementById('modernSidebar');
        const overlay = document.getElementById('sidebarOverlay');
        sidebar.classList.toggle('mobile-open');
        overlay.classList.toggle('show');
        document.body.style.overflow = sidebar.classList.contains('mobile-open') ? 'hidden' : '';
    },
    
    closeMobileSidebar() {
        const sidebar = document.getElementById('modernSidebar');
        const overlay = document.getElementById('sidebarOverlay');
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('show');
        document.body.style.overflow = '';
    },
    
    // Setup event listeners
    setupEventListeners() {
        // Sidebar toggle (desktop only)
        const toggleBtn = document.getElementById('sidebarToggle');
        if (toggleBtn) {
            toggleBtn.onclick = () => {
                if (window.innerWidth > 768) {
                    const sidebar = document.getElementById('modernSidebar');
                    sidebar.classList.toggle('collapsed');
                    document.body.classList.toggle('sidebar-collapsed');
                    localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
                    
                    if (sidebar.classList.contains('collapsed')) {
                        document.body.style.paddingLeft = '80px';
                    } else {
                        document.body.style.paddingLeft = '280px';
                    }
                }
            };
        }
        
        // Logout button
        const logoutBtn = document.getElementById('sidebarLogoutBtn');
        if (logoutBtn) {
            logoutBtn.onclick = async () => {
                const { getAuth, signOut } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
                const auth = getAuth();
                await signOut(auth);
                window.location.href = 'login.html';
            };
        }
    },
    
    // Update page title with current section
    updatePageTitle() {
        const page = this.pages[this.currentPage];
        if (page && document.title !== `JUMJ | ${page.name}`) {
            document.title = `JUMJ | ${page.name}`;
        }
    },
    
    // Update badges (pending payments, unpaid members)
    async updateBadges() {
        try {
            const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
            const { getFirestore, collection, getDocs, query, where } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
            
            const firebaseConfig = {
                apiKey: "AIzaSyCWquYbzfwt1oEqvXEuQOMUyhIoSS-V4FE",
                authDomain: "schoolhub-ada40.firebaseapp.com",
                projectId: "schoolhub-ada40",
                storageBucket: "schoolhub-ada40.firebasestorage.app",
                messagingSenderId: "1004768478486",
                appId: "1:1004768478486:web:910f3d3ed06885d68dfc37"
            };
            
            const app = initializeApp(firebaseConfig);
            const db = getFirestore(app);
            
            // Get pending payments count
            const paymentsSnap = await getDocs(query(collection(db, "payments"), where("status", "==", "pending")));
            const pendingCount = paymentsSnap.size;
            
            // Get members and payments for unpaid calculation
            const membersSnap = await getDocs(collection(db, "members"));
            const paymentsAllSnap = await getDocs(collection(db, "payments"));
            
            const allMembers = membersSnap.docs.map(d => ({ id: d.id }));
            const allPayments = paymentsAllSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            
            const currentMonth = new Date().toLocaleString('default', { month: 'short' });
            const approvedPayments = allPayments.filter(p => p.status === "approved");
            const paidMemberIds = new Set();
            
            approvedPayments.forEach(p => {
                if (p.monthsPaid && Array.isArray(p.monthsPaid)) {
                    if (p.monthsPaid.some(m => m.includes(currentMonth))) {
                        paidMemberIds.add(p.memberId || p.uid);
                    }
                }
            });
            
            const unpaidCount = allMembers.filter(m => !paidMemberIds.has(m.id)).length;
            
            const pendingBadge = document.querySelector('#pendingBadge');
            const unpaidBadge = document.querySelector('#unpaidBadge');
            
            if (pendingBadge) pendingBadge.textContent = pendingCount;
            if (unpaidBadge) unpaidBadge.textContent = unpaidCount;
            
        } catch (error) {
            console.error('Error updating badges:', error);
        }
    },
    
    // Load admin info from Firebase
    async loadAdminInfo() {
        try {
            const { getAuth, onAuthStateChanged } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');
            const { getFirestore, doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
            
            const firebaseConfig = {
                apiKey: "AIzaSyCWquYbzfwt1oEqvXEuQOMUyhIoSS-V4FE",
                authDomain: "schoolhub-ada40.firebaseapp.com",
                projectId: "schoolhub-ada40",
                storageBucket: "schoolhub-ada40.firebasestorage.app",
                messagingSenderId: "1004768478486",
                appId: "1:1004768478486:web:910f3d3ed06885d68dfc37"
            };
            
            const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
            const app = initializeApp(firebaseConfig);
            const auth = getAuth(app);
            const db = getFirestore(app);
            
            onAuthStateChanged(auth, async (user) => {
                if (user) {
                    const adminDoc = await getDoc(doc(db, "members", user.uid));
                    if (adminDoc.exists()) {
                        const adminData = adminDoc.data();
                        const adminNameSpan = document.getElementById('adminName');
                        const adminAvatar = document.getElementById('adminAvatar');
                        
                        if (adminNameSpan) adminNameSpan.textContent = adminData.fullName || 'Admin';
                        if (adminAvatar) adminAvatar.textContent = (adminData.fullName?.charAt(0) || 'A').toUpperCase();
                    }
                }
            });
        } catch (error) {
            console.error('Error loading admin info:', error);
        }
    }
};

// Initialize navigation when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    NAV_CONFIG.init();
    NAV_CONFIG.loadAdminInfo();
    NAV_CONFIG.updateBadges();
    
    // Update badges every 30 seconds
    setInterval(() => NAV_CONFIG.updateBadges(), 30000);
});

// Export for use in other scripts if needed
window.NAV_CONFIG = NAV_CONFIG;
