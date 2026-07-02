import { auth, db } from './config/firebase.js';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, onSnapshot, collection, query, where, orderBy } from 'firebase/firestore';
import { Dashboard } from './components/dashboard.js';
import { History } from './components/history.js';
import { Messages } from './components/messages.js';
import { Profile } from './components/profile.js';
import { showToast, getElement, closeSuccess } from './utils/ui.js';
import { handleError } from './utils/errorHandler.js';

// App state
let currentUser = null;
let userData = null;
let dashboard = null;
let history = null;
let messages = null;
let profile = null;
let unsubPayments = null;

// Navigation setup
function setupNavigation() {
  const navBtns = document.querySelectorAll('.nav-btn:not(.admin-only):not(.user-only)');
  
  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const screen = btn.dataset.screen;
      
      // Hide all screens
      document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
      
      // Show selected screen
      const screenEl = document.getElementById(`${screen}Screen`);
      if (screenEl) screenEl.classList.add('active');
      
      // Update nav buttons
      document.querySelectorAll('.nav-btn').forEach(n => n.classList.remove('active'));
      btn.classList.add('active');
      
      // Refresh data when switching screens
      if (screen === 'history' && history) {
        history.reset();
      } else if (screen === 'messages' && messages) {
        messages.loadHistory();
      } else if (screen === 'profile' && profile) {
        profile.refresh();
      }
    });
  });
}

// Update navigation based on user role
function updateNavigation(role) {
  const messagesNav = document.getElementById('messagesNav');
  const adminNav = document.getElementById('adminNav');
  
  if (role === 'admin') {
    // Show Admin button, hide Messages button
    if (messagesNav) messagesNav.style.display = 'none';
    if (adminNav) adminNav.style.display = 'flex';
    console.log('👑 Admin navigation enabled');
  } else {
    // Show Messages button, hide Admin button
    if (messagesNav) messagesNav.style.display = 'flex';
    if (adminNav) adminNav.style.display = 'none';
    console.log('👤 User navigation enabled');
  }
}

// Load member data and setup real-time listeners
async function loadMember(uid) {
  try {
    console.log('📥 Loading member data for uid:', uid);
    
    const ref = doc(db, 'members', uid);
    const snap = await getDoc(ref);
    
    if (snap.exists()) {
      userData = snap.data();
      // Add email from auth if not in Firestore
      userData.email = userData.email || currentUser?.email || '';
      userData.uid = uid;
      
      console.log('✅ Member data loaded:', userData);
      console.log('👤 User role:', userData.role || 'member');
      
      // Update navigation based on role
      updateNavigation(userData.role || 'member');
      
      // Initialize components with proper data
      dashboard = new Dashboard(uid, userData);
      history = new History(uid);
      messages = new Messages(uid, userData);
      profile = new Profile(userData, uid);
      
      // Setup real-time payment listener
      if (unsubPayments) unsubPayments();
      
      const q = query(
        collection(db, 'payments'),
        where('uid', '==', uid),
        orderBy('submittedAt', 'desc')
      );
      
      unsubPayments = onSnapshot(q, (snap) => {
        const payments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (dashboard) {
          dashboard.updatePaymentStatus(payments);
        }
      }, (error) => {
        console.warn('Payment listener error:', error);
      });
      
      return true;
    } else {
      console.warn('⚠️ No member data found for uid:', uid);
      // Create default member data if not exists
      const defaultData = {
        fullName: currentUser?.displayName || 'Member',
        email: currentUser?.email || '',
        phone: '-',
        telegram: '-',
        department: '',
        batchYear: '',
        role: 'member',
        createdAt: new Date(),
        uid: uid
      };
      
      userData = defaultData;
      
      // Update navigation (default to member)
      updateNavigation('member');
      
      // Still initialize components with default data
      dashboard = new Dashboard(uid, userData);
      history = new History(uid);
      messages = new Messages(uid, userData);
      profile = new Profile(userData, uid);
      
      return true;
    }
  } catch (error) {
    console.error('❌ Error loading member data:', error);
    handleError(error, 'Loading Member Data');
    return false;
  }
}

// Main app initialization
function initApp() {
  console.log('🚀 Initializing JUMJ Social App...');
  setupNavigation();
  
  // Close success modal on outside click
  const successScreen = getElement('successScreen');
  if (successScreen) {
    successScreen.addEventListener('click', (e) => {
      if (e.target === successScreen) {
        closeSuccess();
      }
    });
  }
  
  // Handle offline/online status
  window.addEventListener('online', () => {
    showToast('🌐 Back online!');
  });
  
  window.addEventListener('offline', () => {
    showToast('📡 You are offline. Some features may not work.', true);
  });
}

// Auth state listener
onAuthStateChanged(auth, async (user) => {
  console.log('🔐 Auth state changed:', user ? 'User logged in' : 'No user');
  
  if (!user) {
    console.log('🔄 Redirecting to login page...');
    try {
      const response = await fetch('/register.html');
      if (response.ok) {
        window.location.href = 'register.html';
      } else {
        window.location.href = '?login=required';
      }
    } catch (error) {
      console.warn('Could not redirect to register page:', error);
      window.location.href = '#login';
      showToast('Please login to continue', true);
    }
    return;
  }
  
  currentUser = user;
  console.log('✅ User authenticated:', user.uid);
  
  initApp();
  await loadMember(user.uid);
});

// Service Worker registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('✅ SW registered with scope:', registration.scope);
      
      let refreshing = false;
      
      if (registration.waiting) {
        showUpdateNotification(registration.waiting);
      }
      
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('🔄 New version available');
            showUpdateNotification(newWorker);
          }
        });
      });
      
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        console.log('🔄 New SW activated, reloading...');
        window.location.reload();
      });
      
      function showUpdateNotification(worker) {
        if (document.querySelector('.update-notification')) return;
        
        const updateBar = document.createElement('div');
        updateBar.className = 'update-notification';
        updateBar.style.cssText = `
          position: fixed;
          bottom: 80px;
          left: 50%;
          transform: translateX(-50%);
          background: #f97316;
          color: white;
          padding: 12px 24px;
          border-radius: 12px;
          font-size: 14px;
          font-weight: 600;
          z-index: 10000;
          display: flex;
          align-items: center;
          gap: 12px;
          box-shadow: 0 4px 15px rgba(0,0,0,0.2);
          cursor: pointer;
          animation: slideUp 0.3s ease;
          max-width: 90%;
        `;
        updateBar.innerHTML = `
          <i class="fas fa-sync-alt"></i>
          <span>New version available! Click to update</span>
        `;
        
        updateBar.addEventListener('click', () => {
          console.log('📦 Update clicked, sending SKIP_WAITING');
          worker.postMessage({ type: 'SKIP_WAITING' });
          updateBar.remove();
        });
        
        document.body.appendChild(updateBar);
        
        setTimeout(() => {
          if (updateBar.parentNode) {
            updateBar.style.opacity = '0';
            setTimeout(() => {
              if (updateBar.parentNode) updateBar.remove();
            }, 300);
          }
        }, 10000);
      }
      
      if (!document.querySelector('#sw-animation-style')) {
        const style = document.createElement('style');
        style.id = 'sw-animation-style';
        style.textContent = `
          @keyframes slideUp {
            from { transform: translateX(-50%) translateY(100px); opacity: 0; }
            to { transform: translateX(-50%) translateY(0); opacity: 1; }
          }
        `;
        document.head.appendChild(style);
      }
      
    } catch (error) {
      console.error('❌ SW registration failed:', error);
    }
  });
}

// Export for debugging
window.__app = {
  currentUser,
  userData,
  dashboard,
  history,
  messages,
  profile,
  refresh: () => {
    if (currentUser) {
      loadMember(currentUser.uid);
    }
  }
};

console.log('🚀 JUMJ Social App initialized successfully');
console.log('📱 Debug: window.__app contains app state');
