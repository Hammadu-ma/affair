import { getElement, showToast, setLoading, setLoaded } from '../utils/ui.js';
import { auth, db } from '../config/firebase.js';
import { signOut } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { handleError } from '../utils/errorHandler.js';

export class Profile {
  constructor(userData, userId) {
    console.log('🔧 Profile constructor called');
    console.log('📦 userData:', userData);
    console.log('🆔 userId received:', userId);
    
    // Try to get userId from multiple sources
    this.userId = userId || userData?.uid || auth?.currentUser?.uid || null;
    
    if (!this.userId) {
      console.error('❌ No userId found in constructor!');
      console.log('📝 userData:', userData);
      console.log('📝 auth.currentUser:', auth?.currentUser);
    }
    
    this.userData = userData || {};
    this.originalData = { ...this.userData };
    this.isSaving = false;
    this.isEditing = false;
    this.init();
  }

  init() {
    this.populateDisplay();
    this.populateForm();
    this.setupEventListeners();
  }

  populateDisplay() {
    if (!this.userData) return;
    
    const fields = {
      displayFullName: this.userData.fullName || '-',
      displayEmail: this.userData.email || '-',
      displayPhone: this.userData.phone || '-',
      displayTelegram: this.userData.telegram || '-',
      displayDept: this.userData.department || '-',
      displayBatch: this.userData.batchYear || '-',
      displaySince: new Date(
        this.userData.createdAt?.toDate?.() || Date.now()
      ).toLocaleDateString()
    };

    Object.entries(fields).forEach(([id, value]) => {
      const el = getElement(id);
      if (el) {
        el.textContent = value;
        if (value === '-' || value === '') {
          el.classList.add('empty');
        } else {
          el.classList.remove('empty');
        }
      }
    });
  }

  populateForm() {
    if (!this.userData) return;
    
    const fields = {
      profileFullName: this.userData.fullName || '',
      profileEmail: this.userData.email || '',
      profilePhone: this.userData.phone || '',
      profileTelegram: this.userData.telegram || '',
      profileDept: this.userData.department || '',
      profileBatch: this.userData.batchYear || '',
      profileSince: new Date(
        this.userData.createdAt?.toDate?.() || Date.now()
      ).toLocaleDateString()
    };

    Object.entries(fields).forEach(([id, value]) => {
      const el = getElement(id);
      if (el) el.value = value;
    });
  }

  setupEventListeners() {
    const editBtn = getElement('editToggleBtn');
    const form = getElement('profileForm');
    const saveBtn = getElement('saveProfileBtn');
    const cancelBtn = getElement('cancelEditBtn');
    const logoutBtn = getElement('logoutBtn');

    editBtn?.addEventListener('click', () => this.toggleEdit());

    document.querySelectorAll('.profile-input:not([disabled])').forEach(input => {
      input.addEventListener('focus', () => {
        const group = input.closest('.profile-input-group');
        if (group) group.classList.add('editable');
      });
      
      input.addEventListener('blur', () => {
        const group = input.closest('.profile-input-group');
        if (group) group.classList.remove('editable');
      });

      input.addEventListener('input', () => this.validateField(input));
    });

    form?.addEventListener('submit', (e) => this.handleSave(e));
    cancelBtn?.addEventListener('click', () => this.handleCancel());
    logoutBtn?.addEventListener('click', () => this.handleLogout());
  }

  toggleEdit() {
    this.isEditing = !this.isEditing;
    
    const displayMode = getElement('profileDisplayMode');
    const editMode = getElement('profileEditMode');
    const editBtn = getElement('editToggleBtn');

    if (this.isEditing) {
      displayMode.style.display = 'none';
      editMode.style.display = 'block';
      editBtn.classList.add('editing');
      editBtn.innerHTML = '<i class="fas fa-times"></i> Cancel Edit';
      this.populateForm();
    } else {
      displayMode.style.display = 'block';
      editMode.style.display = 'none';
      editBtn.classList.remove('editing');
      editBtn.innerHTML = '<i class="fas fa-pen"></i> Edit Profile';
      this.populateForm();
    }
  }

  validateField(input) {
    const field = input.id;
    const errorEl = input.closest('.profile-field')?.querySelector('.error-message');
    
    if (!errorEl) return true;

    if (input.disabled) return true;

    errorEl.classList.remove('show');
    errorEl.textContent = '';

    if (field === 'profileFullName' && input.value.trim().length < 2) {
      errorEl.textContent = 'Name must be at least 2 characters';
      errorEl.classList.add('show');
      return false;
    }

    if (field === 'profilePhone' && input.value.trim() && !/^[\+\d\s\-()]{8,20}$/.test(input.value.trim())) {
      errorEl.textContent = 'Please enter a valid phone number';
      errorEl.classList.add('show');
      return false;
    }

    return true;
  }

  getFormData() {
    const data = {
      fullName: getElement('profileFullName')?.value?.trim() || '',
      phone: getElement('profilePhone')?.value?.trim() || '',
      telegram: getElement('profileTelegram')?.value?.trim() || '',
      department: getElement('profileDept')?.value?.trim() || '',
      batchYear: getElement('profileBatch')?.value?.trim() || ''
    };

    let isValid = true;
    document.querySelectorAll('.profile-input:not([disabled])').forEach(input => {
      if (!this.validateField(input)) {
        isValid = false;
      }
    });

    if (!isValid) return null;

    if (data.fullName.length < 2) {
      showToast('Name must be at least 2 characters', true);
      return null;
    }

    return data;
  }

  async handleSave(e) {
    e.preventDefault();
    
    if (this.isSaving) return;
    
    const btn = getElement('saveProfileBtn');
    if (!btn) return;
    
    const originalText = btn.innerHTML;

    const formData = this.getFormData();
    if (!formData) return;

    // Get userId from multiple sources as fallback
    let userId = this.userId || this.userData?.uid || auth?.currentUser?.uid;
    
    // If userId is still undefined, try to get it from the auth object
    if (!userId && auth?.currentUser) {
      userId = auth.currentUser.uid;
      console.log('🆔 Got userId from auth.currentUser:', userId);
    }
    
    // If still no userId, try to get it from the userData
    if (!userId && this.userData) {
      userId = this.userData.uid || this.userData.id;
      console.log('🆔 Got userId from userData:', userId);
    }
    
    if (!userId) {
      console.error('❌ No userId found!');
      console.log('📝 this.userId:', this.userId);
      console.log('📝 this.userData:', this.userData);
      console.log('📝 auth.currentUser:', auth?.currentUser);
      showToast('Error: User ID not found. Please login again.', true);
      return;
    }

    console.log('💾 Saving profile for userId:', userId);
    console.log('📦 Form data:', formData);

    // Check if anything changed
    const hasChanges = Object.keys(formData).some(key => {
      const originalValue = this.originalData[key === 'fullName' ? 'fullName' : 
                              key === 'phone' ? 'phone' :
                              key === 'telegram' ? 'telegram' :
                              key === 'department' ? 'department' :
                              key === 'batchYear' ? 'batchYear' : key];
      return formData[key] !== (originalValue || '');
    });

    if (!hasChanges) {
      showToast('No changes to save');
      return;
    }

    this.isSaving = true;
    
    btn.disabled = true;
    btn.classList.add('loading', 'saving');
    btn.innerHTML = '<span class="spinner"></span> Saving...';

    try {
      if (!db) {
        throw new Error('Firestore database not initialized');
      }
      
      // Clean userId
      const cleanUserId = userId.toString().trim();
      console.log('📄 Clean userId for Firestore:', cleanUserId);
      
      // Create document reference
      const docRef = doc(db, 'members', cleanUserId);
      console.log('📄 Document reference path:', docRef.path);
      
      const updateData = {
        fullName: formData.fullName,
        phone: formData.phone || '-',
        telegram: formData.telegram || '-',
        department: formData.department || '',
        batchYear: formData.batchYear || '',
        updatedAt: new Date()
      };

      console.log('📤 Updating Firestore with:', updateData);

      await updateDoc(docRef, updateData);

      // Update local data
      this.userData = { ...this.userData, ...updateData };
      this.originalData = { ...this.userData };
      
      // Store userId for future use
      this.userId = cleanUserId;

      btn.classList.remove('loading');
      btn.classList.add('saved');
      btn.innerHTML = '<i class="fas fa-check"></i> Saved!';
      
      showToast('✅ Profile updated successfully!');
      
      this.populateDisplay();
      this.updateUI();
      
      setTimeout(() => {
        this.toggleEdit();
      }, 500);

      setTimeout(() => {
        btn.classList.remove('saved', 'saving');
        btn.disabled = false;
        btn.innerHTML = originalText;
      }, 2000);

    } catch (error) {
      console.error('❌ Save error:', error);
      console.error('❌ Error stack:', error.stack);
      handleError(error, 'Saving Profile');
      btn.classList.remove('loading', 'saving');
      btn.disabled = false;
      btn.innerHTML = originalText;
    } finally {
      this.isSaving = false;
    }
  }

  handleCancel() {
    this.populateForm();
    this.toggleEdit();
    showToast('Changes discarded');
  }

  async handleLogout() {
    try {
      await signOut(auth);
      window.location.href = 'register.html';
    } catch (error) {
      handleError(error, 'Logout');
    }
  }

  updateUI() {
    const avatar = getElement('profileAvatar');
    if (avatar && this.userData.fullName) {
      avatar.textContent = this.userData.fullName.charAt(0).toUpperCase();
    }
    
    const welcome = getElement('welcomeText');
    if (welcome && this.userData.fullName) {
      welcome.textContent = `Welcome, ${this.userData.fullName.split(' ')[0]}`;
    }

    const nameInput = getElement('memberName');
    if (nameInput) nameInput.value = this.userData.fullName || '';

    const nameCard = getElement('memberNameCard');
    if (nameCard) nameCard.textContent = this.userData.fullName || 'Member';
  }

  refresh() {
    this.populateDisplay();
    this.populateForm();
    this.updateUI();
  }
}