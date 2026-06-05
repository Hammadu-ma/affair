// nav.js - Modern Sidebar Only (No Bottom Navigation)
// Works on both mobile and desktop with hamburger menu and X button
// INCLUDES: Payments, Members, Unpaid, Reminders pages
// MATCHES THE COLOR SCHEME OF OTHER PAGES (White/Light Theme)

const NAV_CONFIG = {
    pages: {
        payments: {
            name: 'Payments',
            icon: 'fa-credit-card',
            path: 'admin.html',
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
    
    currentPage: null,
    isMobile: window.innerWidth <= 768,
    
    init() {
        this.detectCurrentPage();
        this.createSidebar();
        this.createMobileMenuToggle();
        this.setupEventListeners();
        this.updatePageTitle();
        this.handleResize();
        this.addGlobalStyles();
        
        window.addEventListener('resize', () => this.handleResize());
    },
    
    addGlobalStyles() {
        if (document.getElementById('navGlobalStyles')) return;
        
        const styles = document.createElement('style');
        styles.id = 'navGlobalStyles';
        styles.textContent = `
            /* Reset body padding and margins */
            body {
                margin: 0;
                padding: 0 !important;
                transition: padding-left 0.3s ease;
                min-height: 100vh;
                background: linear-gradient(135deg, #f0f4f8 0%, #e2e8f0 100%);
            }
            
            /* Adjust main content for sidebar on desktop */
            @media (min-width: 769px) {
                body {
                    padding-left: 280px !important;
                }
                body.sidebar-collapsed {
                    padding-left: 80px !important;
                }
            }
            
            @media (max-width: 768px) {
                body {
                    padding-left: 0 !important;
                }
            }
            
            /* Make sure modals appear above sidebar */
            .modal-overlay,
            .modal-overlay-modern,
            .success-screen,
            [id*="Modal"],
            [class*="modal"] {
                z-index: 10000 !important;
            }
            
            /* Toast notifications should be above sidebar */
            .toast, .toast-container {
                z-index: 10001 !important;
            }
        `;
        document.head.appendChild(styles);
    },
    
    detectCurrentPage() {
        const path = window.location.pathname;
        const fileName = path.split('/').pop();
        
        if (fileName.includes('admin') || fileName.includes('payments') || fileName === '' || fileName === 'index.html') {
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
    
    handleResize() {
        this.isMobile = window.innerWidth <= 768;
        const sidebar = document.getElementById('modernSidebar');
        
        if (!this.isMobile) {
            // Desktop: auto-show sidebar, close mobile overlay if open
            if (sidebar) {
                sidebar.classList.remove('mobile-open');
                sidebar.style.transform = '';
            }
            const overlay = document.getElementById('sidebarOverlay');
            if (overlay) overlay.classList.remove('show');
            document.body.style.overflow = '';
            
            // Restore collapsed state from localStorage (desktop only)
            const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
            if (isCollapsed) {
                sidebar?.classList.add('collapsed');
                document.body.classList.add('sidebar-collapsed');
            } else {
                sidebar?.classList.remove('collapsed');
                document.body.classList.remove('sidebar-collapsed');
            }
        } else {
            // Mobile: ensure sidebar starts hidden
            if (sidebar) {
                sidebar.classList.remove('mobile-open');
                sidebar.classList.remove('collapsed');
            }
        }
    },
    
    createSidebar() {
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
                <div class="sidebar-buttons">
                    <button class="sidebar-toggle" id="sidebarToggle" title="Collapse/Expand">
                        <i class="fa fa-chevron-left"></i>
                    </button>
                    <button class="sidebar-close" id="sidebarCloseBtn" title="Close Menu">
                        <i class="fa fa-times"></i>
                    </button>
                </div>
            </div>
            <nav class="sidebar-nav">
                <a href="admin.html" class="nav-link ${this.currentPage === 'payments' ? 'active' : ''}" data-page="payments">
                    <i class="fa fa-credit-card"></i>
                    <span>Payments</span>
                </a>
                <a href="members.html" class="nav-link ${this.currentPage === 'members' ? 'active' : ''}" data-page="members">
                    <i class="fa fa-users"></i>
                    <span>Members</span>
                </a>
                <a href="unpaid.html" class="nav-link ${this.currentPage === 'unpaid' ? 'active' : ''}" data-page="unpaid">
                    <i class="fa fa-exclamation-triangle"></i>
                    <span>Unpaid</span>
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
        
        document.body.insertBefore(sidebar, document.body.firstChild);
        this.addSidebarStyles();
    },
    
    addSidebarStyles() {
        if (document.getElementById('sidebarStyles')) return;
        
        const styles = document.createElement('style');
        styles.id = 'sidebarStyles';
        styles.textContent = `
            /* Modern Sidebar - Light theme matching other pages */
            #modernSidebar {
                position: fixed;
                left: 0;
                top: 0;
                bottom: 0;
                width: 280px;
                background: white;
                color: #1e293b;
                display: flex;
                flex-direction: column;
                z-index: 1000;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                box-shadow: 2px 0 12px rgba(0,0,0,0.05);
                border-right: 1px solid #eef2f8;
            }
            
            /* Desktop styles */
            @media (min-width: 769px) {
                #modernSidebar {
                    transform: translateX(0) !important;
                }
                
                #modernSidebar.collapsed {
                    width: 80px;
                }
                
                #modernSidebar.collapsed .logo-text,
                #modernSidebar.collapsed .nav-link span,
                #modernSidebar.collapsed .admin-details,
                #modernSidebar.collapsed .logout-btn span,
                #modernSidebar.collapsed .sidebar-close {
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
                
                #modernSidebar.collapsed .sidebar-toggle {
                    display: flex;
                }
            }
            
            /* Mobile styles - sidebar hidden by default, opens as drawer OVER the hamburger */
            @media (max-width: 768px) {
                #modernSidebar {
                    transform: translateX(-100%);
                    width: 280px;
                    z-index: 1002;
                    box-shadow: none;
                }
                
                #modernSidebar.mobile-open {
                    transform: translateX(0);
                    box-shadow: 2px 0 20px rgba(0,0,0,0.1);
                }
                
                #modernSidebar .sidebar-toggle {
                    display: none;
                }
                
                #modernSidebar .sidebar-close {
                    display: flex;
                }
            }
            
            /* Desktop: show toggle, hide close */
            @media (min-width: 769px) {
                #modernSidebar .sidebar-toggle {
                    display: flex;
                }
                #modernSidebar .sidebar-close {
                    display: none;
                }
            }
            
            .sidebar-header {
                padding: 24px 20px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                border-bottom: 1px solid #eef2f8;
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
                color: white;
            }
            
            .logo-text h2 {
                font-size: 1.3rem;
                font-weight: 700;
                margin: 0;
                background: linear-gradient(135deg, #0f172a, #3b82f6);
                background-clip: text;
                -webkit-background-clip: text;
                color: transparent;
            }
            
            .logo-text p {
                font-size: 0.7rem;
                color: #64748b;
                margin: 0;
            }
            
            .sidebar-buttons {
                display: flex;
                gap: 8px;
            }
            
            .sidebar-toggle,
            .sidebar-close {
                background: #f1f5f9;
                border: none;
                width: 32px;
                height: 32px;
                border-radius: 8px;
                color: #64748b;
                cursor: pointer;
                transition: all 0.2s;
                align-items: center;
                justify-content: center;
            }
            
            .sidebar-toggle:hover,
            .sidebar-close:hover {
                background: #e2e8f0;
                transform: scale(1.05);
            }
            
            .sidebar-close {
                background: #fee2e2;
                color: #ef4444;
            }
            
            .sidebar-close:hover {
                background: #fecaca;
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
                color: #64748b;
                text-decoration: none;
                transition: all 0.2s;
                position: relative;
            }
            
            .nav-link:hover {
                background: #f1f5f9;
                color: #1e293b;
            }
            
            .nav-link.active {
                background: linear-gradient(135deg, #e0e7ff, #ede9fe);
                color: #3b82f6;
            }
            
            .nav-link.active i {
                color: #3b82f6;
            }
            
            .nav-link i {
                width: 24px;
                font-size: 1.1rem;
                color: #94a3b8;
            }
            
            .nav-link span {
                flex: 1;
                font-size: 0.9rem;
                font-weight: 500;
            }
            
            .sidebar-footer {
                padding: 20px;
                border-top: 1px solid #eef2f8;
            }
            
            .admin-info {
                display: flex;
                align-items: center;
                gap: 12px;
                margin-bottom: 16px;
                padding: 8px;
                border-radius: 12px;
                background: #f8fafc;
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
                color: white;
            }
            
            .admin-details {
                flex: 1;
            }
            
            .admin-details span {
                display: block;
                font-size: 0.85rem;
                font-weight: 600;
                color: #1e293b;
            }
            
            .admin-details small {
                font-size: 0.7rem;
                color: #64748b;
            }
            
            .logout-btn {
                width: 100%;
                padding: 10px;
                background: #fef2f2;
                border: 1px solid #fee2e2;
                border-radius: 10px;
                color: #ef4444;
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
                background: #fee2e2;
                border-color: #fecaca;
            }
            
            /* Mobile Menu Toggle Button (Hamburger) - White native style */
            .mobile-menu-toggle {
                position: fixed;
                top: 16px;
                left: 16px;
                background: white;
                border: none;
                width: 48px;
                height: 48px;
                border-radius: 14px;
                display: none;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                z-index: 1001;
                box-shadow: 0 2px 10px rgba(0,0,0,0.08);
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                color: #1e293b;
            }
            
            .mobile-menu-toggle i {
                font-size: 1.4rem;
            }
            
            .mobile-menu-toggle:hover {
                transform: scale(1.02);
                box-shadow: 0 4px 15px rgba(0,0,0,0.12);
            }
            
            /* When sidebar is open, hamburger gets hidden behind overlay */
            .mobile-menu-toggle.hidden {
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
            }
            
            @media (max-width: 768px) {
                .mobile-menu-toggle {
                    display: flex;
                }
            }
            
            /* Overlay for mobile (darkens background when sidebar is open) */
            .sidebar-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0,0,0,0.5);
                z-index: 1001;
                display: none;
                backdrop-filter: blur(3px);
                transition: all 0.3s ease;
            }
            
            .sidebar-overlay.show {
                display: block;
                animation: fadeIn 0.3s ease;
            }
            
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            
            @media (min-width: 769px) {
                .sidebar-overlay {
                    display: none !important;
                }
            }
            
            /* When sidebar is open, hamburger is hidden by overlay */
            body.sidebar-open .mobile-menu-toggle {
                opacity: 0;
                visibility: hidden;
                pointer-events: none;
            }
            
            /* Additional mobile adjustments */
            @media (max-width: 768px) {
                .app-container, .container, main, .main-content {
                    padding-top: 70px;
                }
            }
        `;
        
        document.head.appendChild(styles);
    },
    
    createMobileMenuToggle() {
        if (document.getElementById('mobileMenuToggle')) return;
        
        const toggle = document.createElement('button');
        toggle.id = 'mobileMenuToggle';
        toggle.className = 'mobile-menu-toggle';
        toggle.innerHTML = '<i class="fa fa-bars"></i>';
        toggle.onclick = () => this.openMobileSidebar();
        
        document.body.appendChild(toggle);
        
        // Create overlay
        const overlay = document.createElement('div');
        overlay.id = 'sidebarOverlay';
        overlay.className = 'sidebar-overlay';
        overlay.onclick = () => this.closeMobileSidebar();
        document.body.appendChild(overlay);
    },
    
    openMobileSidebar() {
        const sidebar = document.getElementById('modernSidebar');
        const overlay = document.getElementById('sidebarOverlay');
        const hamburger = document.getElementById('mobileMenuToggle');
        
        sidebar.classList.add('mobile-open');
        overlay.classList.add('show');
        
        // Add class to body for additional styling
        document.body.classList.add('sidebar-open');
        
        // Hide hamburger behind overlay
        if (hamburger) {
            hamburger.style.opacity = '0';
            hamburger.style.visibility = 'hidden';
            hamburger.style.pointerEvents = 'none';
        }
        
        document.body.style.overflow = 'hidden';
    },
    
    closeMobileSidebar() {
        const sidebar = document.getElementById('modernSidebar');
        const overlay = document.getElementById('sidebarOverlay');
        const hamburger = document.getElementById('mobileMenuToggle');
        
        sidebar.classList.remove('mobile-open');
        overlay.classList.remove('show');
        
        // Remove body class
        document.body.classList.remove('sidebar-open');
        
        // Show hamburger again
        if (hamburger) {
            hamburger.style.opacity = '1';
            hamburger.style.visibility = 'visible';
            hamburger.style.pointerEvents = 'auto';
        }
        
        document.body.style.overflow = '';
    },
    
    setupEventListeners() {
        // Sidebar toggle (collapse/expand on desktop)
        const toggleBtn = document.getElementById('sidebarToggle');
        if (toggleBtn) {
            toggleBtn.onclick = () => {
                if (window.innerWidth > 768) {
                    const sidebar = document.getElementById('modernSidebar');
                    sidebar.classList.toggle('collapsed');
                    document.body.classList.toggle('sidebar-collapsed');
                    localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
                }
            };
        }
        
        // Sidebar close button (X button on mobile)
        const closeBtn = document.getElementById('sidebarCloseBtn');
        if (closeBtn) {
            closeBtn.onclick = () => this.closeMobileSidebar();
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
    
    updatePageTitle() {
        const page = this.pages[this.currentPage];
        if (page && document.title !== `JUMJ | ${page.name}`) {
            document.title = `JUMJ | ${page.name}`;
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
});

// Export for use in other scripts if needed
window.NAV_CONFIG = NAV_CONFIG;
