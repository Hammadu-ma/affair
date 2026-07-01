import { getElement, showToast, setLoading, setLoaded, showSuccessModal } from '../utils/ui.js';
import { validateAmount, validateMonths, validateFile, calculateMonthsFromAmount, getExtraAmount } from '../utils/validation.js';
import { submitPayment, generateMonths, getPaidMonths, getRecentUploadedFileHash } from '../services/payment.js';
import { sendToAllDestinations } from '../services/telegram.js';
import { handleError } from '../utils/errorHandler.js';
import { generateFileHash } from '../utils/hash.js';

export class Dashboard {
  constructor(userId, userData) {
    this.userId = userId;
    this.userData = userData;
    this.selectedMonths = [];
    this.receiptFile = null;
    this.monthPills = [];
    this.currentAmount = 0;
    this.maxMonthsAvailable = 0;
    this.paidMonthsData = null;
    this.availableMonths = [];
    this.fileHash = null;
    this.uploadCheckComplete = false;
    this.isDuplicateFile = false;
    this.init();
  }

  async init() {
  await this.loadPaidMonths();
  this.setupForm();
  this.setupMonthSelection();
  this.updateUI(); // This now only updates existing elements
}

  async loadPaidMonths() {
    try {
      this.paidMonthsData = await getPaidMonths(this.userId);
      console.log('📊 Paid months data loaded:', this.paidMonthsData);
    } catch (error) {
      console.warn('Failed to load paid months:', error);
      this.paidMonthsData = {
        paidMonths: [],
        pendingMonths: [],
        uploadedFiles: new Map(),
        isMonthPaid: () => false,
        isMonthPending: () => false,
        isMonthAvailable: () => true,
        getMonthStatus: () => 'available',
        isFileRecentlyUploaded: () => false,
        getFileUploadInfo: () => null
      };
    }
  }

  setupForm() {
    const form = getElement('paymentForm');
    const uploadArea = getElement('uploadArea');
    const receiptInput = getElement('receiptInput');
    const amountInput = getElement('amount');

    if (uploadArea && receiptInput) {
      uploadArea.addEventListener('click', () => receiptInput.click());
      
      receiptInput.addEventListener('change', async (e) => {
        if (e.target.files[0]) {
          const file = e.target.files[0];
          
          try {
            // Validate file first
            validateFile(file);
            
            // Generate file hash for deduplication
            this.fileHash = await generateFileHash(file);
            this.uploadCheckComplete = false;
            this.isDuplicateFile = false;
            
            // Check if this file was uploaded recently (within 7 days)
            const existingUpload = await getRecentUploadedFileHash(
              this.userId, 
              this.fileHash, 
              7
            );
            
            if (existingUpload) {
              // File was uploaded recently - BLOCK IT
              this.isDuplicateFile = true;
              this.receiptFile = null;
              this.fileHash = null;
              receiptInput.value = '';
              
              const daysAgo = existingUpload.daysAgo;
              const status = existingUpload.status;
              const months = existingUpload.months.join(', ');
              
              let timeText = '';
              if (daysAgo === 0) {
                timeText = 'today';
              } else if (daysAgo === 1) {
                timeText = 'yesterday';
              } else {
                timeText = `${daysAgo} days ago`;
              }
              
              const statusEmojis = {
                approved: '✅',
                pending: '⏳',
                rejected: '❌'
              };
              
              // Show error message
              const errorMsg = `
                <strong>⚠️  EXPIRED PAYMENT </strong><br>
                This Payment was already received ${timeText}<br>
                Status: ${statusEmojis[status] || '📌'} ${status.toUpperCase()}<br>
                Months: ${months}<br><br>
                <span style="font-size: 0.85rem; color: var(--text-muted);">
                  Please upload a different screenshot for this payment.
                </span>
              `;
              
              // Show error toast with more details
              showToast(`❌ THIS PAYMENT IS ALREADY RECEIVED! Uploaded ${timeText} (${status})`, true);
              
              // Show detailed error modal
              this.showDuplicateFileError(existingUpload, errorMsg);
              
              this.uploadCheckComplete = true;
              return;
            }
            
            // File is unique - proceed with preview
            this.isDuplicateFile = false;
            this.receiptFile = file;
            const reader = new FileReader();
            reader.onload = () => {
              const previewBlock = getElement('previewBlock');
              const previewImg = getElement('previewImg');
              if (previewBlock && previewImg) {
                previewBlock.style.display = 'block';
                previewImg.src = reader.result;
              }
            };
            reader.readAsDataURL(file);
            
            console.log(`📎 New file accepted. Hash: ${this.fileHash}`);
            this.uploadCheckComplete = true;
            
          } catch (error) {
            handleError(error, 'File Upload');
            receiptInput.value = '';
            this.receiptFile = null;
            this.fileHash = null;
            this.isDuplicateFile = false;
            this.uploadCheckComplete = true;
          }
        }
      });
    }

    if (amountInput) {
      amountInput.addEventListener('input', () => this.handleAmountChange());
    }

    if (form) {
      form.addEventListener('submit', (e) => this.handleSubmit(e));
    }
  }

  showDuplicateFileError(existingUpload, errorMsg) {
    const modal = document.createElement('div');
    modal.className = 'duplicate-error-overlay';
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(8px);
      z-index: 300;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: fadeSlideUp 0.3s ease;
    `;
    
    const statusEmojis = {
      approved: '✅',
      pending: '⏳',
      rejected: '❌'
    };
    
    const statusColors = {
      approved: '#10B981',
      pending: '#F59E0B',
      rejected: '#EF4444'
    };
    
    modal.innerHTML = `
      <div class="duplicate-error-modal" style="
        background: white;
        border-radius: 24px;
        padding: 32px 24px;
        max-width: 420px;
        width: 100%;
        box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
        animation: scaleIn 0.3s ease;
      ">
        <div style="text-align: center;">
          <div style="
            width: 64px;
            height: 64px;
            background: #FEE2E2;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 16px;
            font-size: 32px;
          ">
            <i class="fas fa-ban" style="color: #EF4444;"></i>
          </div>
          <h2 style="margin-bottom: 4px; font-size: 1.3rem; color: #DC2626;"> Already Received </h2>
          <p style="color: var(--text-muted); font-size: 0.9rem;">This Payment is already Used.</p>
        </div>
        
        <div style="margin: 20px 0; padding: 16px; background: #FEF2F2; border-radius: 16px; border-left: 4px solid #EF4444;">
          <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.9rem;">
            <span style="color: var(--text-muted);">Uploaded:</span>
            <strong>${existingUpload.daysAgo === 0 ? 'Today' : existingUpload.daysAgo + ' days ago'}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.9rem;">
            <span style="color: var(--text-muted);">Status:</span>
            <strong style="color: ${statusColors[existingUpload.status] || 'var(--text-dark)'};">
              ${statusEmojis[existingUpload.status] || '📌'} ${existingUpload.status.toUpperCase()}
            </strong>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.9rem;">
            <span style="color: var(--text-muted);">Months:</span>
            <strong>${existingUpload.months.join(', ') || 'N/A'}</strong>
          </div>
        </div>
        
        <div style="
          background: #FFF7ED;
          border-radius: 12px;
          padding: 12px 16px;
          margin-bottom: 20px;
          font-size: 0.85rem;
        ">
          <i class="fas fa-info-circle" style="color: #F59E0B; margin-right: 8px;"></i>
          <span style="color: #78350F;">
            if this is a mistake, please contact support.
          </span>
        </div>
        
        <button onclick="this.closest('.duplicate-error-overlay').remove();" style="
          width: 100%;
          padding: 14px;
          border: none;
          background: var(--grad-primary);
          color: white;
          border-radius: 16px;
          font-weight: 600;
          font-size: 0.95rem;
          cursor: pointer;
          transition: 0.2s;
          box-shadow: var(--shadow-glow);
        ">
          <i class="fas fa-check"></i> I Understand
        </button>
        
        <button onclick="
          this.closest('.duplicate-error-overlay').remove();
          // Clear the file input
          const input = document.getElementById('receiptInput');
          if (input) {
            input.value = '';
          }
        " style="
          width: 100%;
          margin-top: 10px;
          padding: 10px;
          border: 1.5px solid #E2E8F0;
          background: white;
          color: var(--text-soft);
          border-radius: 12px;
          font-size: 0.85rem;
          cursor: pointer;
          transition: 0.2s;
        ">
          <i class="fas fa-sync-alt"></i> Try Different File
        </button>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.remove();
        // Clear the file input
        const input = document.getElementById('receiptInput');
        if (input) {
          input.value = '';
        }
      }
    });
  }

  setupMonthSelection() {
    // Month selection will be dynamically generated
  }

  handleAmountChange() {
    const amountInput = getElement('amount');
    const errDiv = getElement('amountError');
    if (!amountInput || !errDiv) return;
    
    const value = Number(amountInput.value || 0);
    this.currentAmount = value;
    
    try {
      validateAmount(value);
      errDiv.style.display = 'none';
      errDiv.classList.remove('show');
      
      const maxMonths = calculateMonthsFromAmount(value);
      this.maxMonthsAvailable = maxMonths;
      
      if (maxMonths > 0) {
        this.updateMonthSelector(value, maxMonths);
      } else {
        const selector = getElement('monthSelector');
        if (selector) {
          selector.style.display = 'none';
          const info = getElement('monthInfo');
          if (info) info.textContent = 'Amount must be at least 50 ETB to cover a month';
        }
      }
    } catch (error) {
      errDiv.style.display = 'block';
      errDiv.classList.add('show');
      errDiv.textContent = error.message;
      const selector = getElement('monthSelector');
      if (selector) selector.style.display = 'none';
    }
  }

  updateMonthSelector(amount, maxMonths) {
  const selector = getElement('monthSelector');
  const grid = getElement('monthGrid');
  const info = getElement('monthInfo');
  
  if (!selector || !grid || !info) return;
  
  if (maxMonths < 1) {
    selector.style.display = 'none';
    return;
  }

  selector.style.display = 'block';
  
  const extraAmount = getExtraAmount(amount);
  const monthsText = maxMonths === 1 ? 'month' : 'months';
  
  this.availableMonths = this.getAvailableFutureMonths(maxMonths);
  const availableCount = this.availableMonths.length;
  
  // Build beautiful info HTML
  let infoHTML = `
    <div class="month-info-container">
      <div class="month-info-left">
        <div class="month-info-icon">
          <i class="fas fa-calendar-alt"></i>
        </div>
        <div>
          <div class="month-info-text">
            <span class="amount-highlight">${amount} ETB</span> = 
            <span class="amount-highlight">${maxMonths}</span> ${monthsText}
            ${extraAmount > 0 ? `<span class="extra-highlight"> + ${extraAmount} ETB extra</span>` : ''}
          </div>
          <div class="month-info-sub">
            <i class="fas fa-info-circle"></i>
            <span>${availableCount >= maxMonths ? 'Select up to' : 'Only'} ${maxMonths} month${maxMonths > 1 ? 's' : ''} available</span>
          </div>
        </div>
      </div>
      <div class="month-info-badge">
        <i class="fas fa-hand-pointer"></i> Click to select
      </div>
    </div>
  `;
  
  info.innerHTML = infoHTML;
  
  // Clear the grid
  grid.innerHTML = '';
  
  this.selectedMonths = [];
  this.monthPills = [];
  
  this.availableMonths.forEach((month) => {
    const pill = document.createElement('div');
    pill.className = 'month-pill';
    pill.dataset.month = month;
    
    const status = this.paidMonthsData?.getMonthStatus(month) || 'available';
    
    if (status === 'paid') {
      pill.classList.add('disabled', 'paid');
      pill.innerHTML = `
        ${month}
        <span class="pill-status paid-text">✅ Paid</span>
      `;
    } else if (status === 'pending') {
      pill.classList.add('disabled', 'pending');
      pill.innerHTML = `
        ${month}
        <span class="pill-status pending-text">⏳ Pending</span>
      `;
    } else {
      pill.classList.add('available');
      pill.textContent = month;
      pill.addEventListener('click', () => this.toggleMonth(pill, maxMonths));
    }
    
    grid.appendChild(pill);
    this.monthPills.push(pill);
  });
  
  if (this.availableMonths.length === 0) {
    grid.innerHTML = `
      <div class="month-empty-state">
        <i class="fas fa-check-circle"></i>
        <p>All future months are already paid or pending!</p>
        <small>You're all caught up 🎉</small>
      </div>
    `;
  }
}

  getAvailableFutureMonths(maxMonths) {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const available = [];
    let monthOffset = 0;
    let checked = 0;
    const maxCheck = 36;
    
    while (available.length < maxMonths && checked < maxCheck) {
      const future = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
      const month = `${monthNames[future.getMonth()]} ${future.getFullYear()}`;
      
      const status = this.paidMonthsData?.getMonthStatus(month) || 'available';
      
      if (status === 'available') {
        available.push(month);
        console.log(`✅ Available month found: ${month} (${available.length}/${maxMonths})`);
      } else {
        console.log(`⏭️ Skipping ${month}: ${status}`);
      }
      
      monthOffset++;
      checked++;
    }
    
    console.log(`📊 Found ${available.length} available months out of ${checked} checked`);
    return available;
  }

  toggleMonth(pill, maxMonths) {
  const month = pill.dataset.month;
  const isActive = pill.classList.contains('active');
  
  if (pill.classList.contains('disabled')) {
    const status = this.paidMonthsData?.getMonthStatus(month) || 'available';
    if (status === 'paid') {
      showToast(`❌ ${month} is already paid`, true);
    } else if (status === 'pending') {
      showToast(`⏳ ${month} has a pending payment waiting for approval`, true);
    }
    return;
  }
  
  if (isActive) {
    pill.classList.remove('active');
    this.selectedMonths = this.selectedMonths.filter(m => m !== month);
  } else {
    if (this.selectedMonths.length >= maxMonths) {
      showToast(`You can select up to ${maxMonths} month(s)`, true);
      return;
    }
    
    if (this.selectedMonths.includes(month)) {
      showToast('This month is already selected', true);
      return;
    }
    
    pill.classList.add('active');
    this.selectedMonths.push(month);
  }
  
  // Sort selected months chronologically
  this.selectedMonths.sort((a, b) => {
    const dateA = new Date(a);
    const dateB = new Date(b);
    return dateA - dateB;
  });
}

  async handleSubmit(e) {
    e.preventDefault();
    const btn = getElement('submitBtn');
    const originalText = btn ? btn.innerHTML : '';
    
    if (!btn) return;
    
    try {
      const nameInput = getElement('memberName');
      const amountInput = getElement('amount');
      
      if (!nameInput || !amountInput) {
        throw new Error('Form elements not found');
      }
      
      const name = nameInput.value.trim();
      const amount = validateAmount(amountInput.value);
      const maxPossibleMonths = calculateMonthsFromAmount(amount);
      const extraAmount = getExtraAmount(amount);
      
      if (!name) {
        throw new Error('Please enter your full name');
      }
      
      // Check if file is duplicate before proceeding
      if (this.isDuplicateFile) {
        throw new Error('❌ This screenshot is a duplicate. Please upload a different image.');
      }
      
      if (!this.receiptFile) {
        throw new Error('Please upload a receipt image');
      }
      
      // Determine months to cover
      let monthsToCover = [];
      
      if (amount >= 50 && this.selectedMonths.length > 0) {
        monthsToCover = this.selectedMonths;
        
        if (monthsToCover.length > maxPossibleMonths) {
          throw new Error(`You can only select up to ${maxPossibleMonths} month(s) with ${amount} ETB`);
        }
        
        const alreadyPaid = [];
        const alreadyPending = [];
        
        monthsToCover.forEach(month => {
          const status = this.paidMonthsData?.getMonthStatus(month) || 'available';
          if (status === 'paid') {
            alreadyPaid.push(month);
          } else if (status === 'pending') {
            alreadyPending.push(month);
          }
        });
        
        if (alreadyPaid.length > 0) {
          throw new Error(`❌ These months are already paid: ${alreadyPaid.join(', ')}`);
        }
        
        if (alreadyPending.length > 0) {
          throw new Error(`⏳ These months have pending payments: ${alreadyPending.join(', ')}. Wait for approval.`);
        }
        
        if (monthsToCover.length < maxPossibleMonths) {
          const confirmResult = await this.showConfirmationModal(
            amount,
            monthsToCover.length,
            maxPossibleMonths,
            extraAmount
          );
          
          if (!confirmResult) {
            return;
          }
        }
      } else if (amount >= 50) {
        const availableMonths = this.getAvailableFutureMonths(maxPossibleMonths);
        
        if (availableMonths.length === 0) {
          throw new Error('No available future months to pay for. All months are already paid or pending.');
        }
        
        monthsToCover = availableMonths.slice(0, Math.min(maxPossibleMonths, availableMonths.length));
      } else {
        throw new Error('Amount must be at least 50 ETB to cover a month');
      }
      
      if (monthsToCover.length === 0) {
        throw new Error('Please select at least one available month');
      }
      
      validateFile(this.receiptFile);
      
      // Ensure we have a file hash
      if (!this.fileHash) {
        this.fileHash = await generateFileHash(this.receiptFile);
      }
      
      setLoading(btn, 'Processing...');
      
      // Submit to Firebase
      const paymentData = {
        name,
        amount,
        monthCount: monthsToCover.length,
        months: monthsToCover,
        maxPossibleMonths: maxPossibleMonths,
        amountPerMonth: 50,
        extraAmount: extraAmount,
        fileHash: this.fileHash,
        originalFileName: this.receiptFile.name
      };
      
      const result = await submitPayment(this.userId, paymentData);
      
      // Send to Telegram
      const caption = this.generateTelegramCaption(name, amount, monthsToCover, maxPossibleMonths, extraAmount);
      const sendResult = await sendToAllDestinations('photo', caption, this.receiptFile);
      
      // Show success modal
      showSuccessModal({
        name,
        amount,
        months: monthsToCover,
        transactionId: result.id,
        date: new Date().toLocaleString(),
        maxPossibleMonths,
        extraAmount
      });
      
      // Reset form and reload paid months
      this.resetForm();
      await this.loadPaidMonths();
      
      const sendMsg = sendResult.success 
        ? `sent to ${sendResult.count}/${sendResult.total} destinations`
        : 'saved (Telegram send failed)';
      
      showToast(`✅ Payment submitted & ${sendMsg}`);
      
    } catch (error) {
      handleError(error, 'Payment Submission');
    } finally {
      if (originalText) {
        setLoaded(btn, originalText);
      }
    }
  }

  generateTelegramCaption(name, amount, months, maxPossibleMonths, extraAmount) {
    let extraText = '';
    if (extraAmount > 0) {
      extraText = ` (${extraAmount} ETB extra)`;
    }
    
    const isUsingFull = months.length === maxPossibleMonths;
    const statusText = isUsingFull ? '✅ Full months covered' : '⚠️ Partial months selected';
    
    return `💰 JUMJ Payment
👤 Member: ${name}
💵 Amount: ${amount} ETB
📆 Months Covered: ${months.join(', ')}
📊 Selected: ${months.length} month(s)
💡 Could Cover: ${maxPossibleMonths} month(s)${extraText}
${statusText}
🕐 ${new Date().toLocaleString()}`;
  }

  showConfirmationModal(amount, selectedMonths, maxPossibleMonths, extraAmount) {
    return new Promise((resolve) => {
      const modal = document.createElement('div');
      modal.className = 'confirmation-overlay';
      modal.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.5);
        backdrop-filter: blur(8px);
        z-index: 300;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        animation: fadeSlideUp 0.3s ease;
      `;
      
      const missingMonths = maxPossibleMonths - selectedMonths;
      const couldGetMore = missingMonths > 0;
      const amountPerMonth = 50;
      const totalPossible = maxPossibleMonths * amountPerMonth;
      
      const availableFutureMonths = this.getAvailableFutureMonths(maxPossibleMonths);
      const hasMoreAvailable = availableFutureMonths.length > selectedMonths;
      
      modal.innerHTML = `
        <div class="confirmation-modal" style="
          background: white;
          border-radius: 24px;
          padding: 32px 24px;
          max-width: 420px;
          width: 100%;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
          animation: scaleIn 0.3s ease;
        ">
          <div style="text-align: center;">
            <div style="
              width: 64px;
              height: 64px;
              background: #FEF3C7;
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              margin: 0 auto 16px;
              font-size: 32px;
            ">
              <i class="fas fa-exclamation-triangle" style="color: #F59E0B;"></i>
            </div>
            <h2 style="margin-bottom: 4px; font-size: 1.3rem;">⚠️ Payment Confirmation</h2>
            <p style="color: var(--text-muted); font-size: 0.85rem;">You're paying ${amount} ETB</p>
          </div>
          
          <div style="margin: 20px 0; padding: 16px; background: #F8FAFE; border-radius: 16px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
              <span style="color: var(--text-muted);">Amount Paid</span>
              <strong>${amount} ETB</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
              <span style="color: var(--text-muted);">Selected Months</span>
              <strong>${selectedMonths} month(s)</strong>
            </div>
            ${extraAmount > 0 ? `
              <div style="display: flex; justify-content: space-between; padding: 8px 0; border-top: 1px solid #E2E8F0;">
                <span style="color: var(--text-muted);">Extra Amount</span>
                <strong style="color: var(--warning);">${extraAmount} ETB</strong>
              </div>
            ` : ''}
            <div style="display: flex; justify-content: space-between; padding-top: 10px; border-top: 1px solid #E2E8F0;">
              <span style="color: var(--text-muted);">Could Cover</span>
              <strong style="color: var(--primary);">${maxPossibleMonths} month(s) (${totalPossible} ETB)</strong>
            </div>
            ${!hasMoreAvailable && couldGetMore ? `
              <div style="display: flex; justify-content: space-between; padding-top: 6px; font-size: 0.8rem; color: var(--text-muted);">
                <span>Available future months</span>
                <span style="color: var(--warning);">${availableFutureMonths.length} month(s) remaining</span>
              </div>
            ` : ''}
          </div>
          
          ${couldGetMore ? `
            <div style="
              background: #FFF7ED;
              border-left: 4px solid #F59E0B;
              padding: 12px 16px;
              border-radius: 12px;
              margin-bottom: 20px;
            ">
              <div style="display: flex; align-items: start; gap: 8px;">
                <i class="fas fa-info-circle" style="color: #F59E0B; margin-top: 2px;"></i>
                <div>
                  <strong style="color: #B45309;">You could cover ${missingMonths} more month(s)</strong>
                  <p style="color: #78350F; font-size: 0.85rem; margin-top: 4px;">
                    Your ${amount} ETB can pay for ${maxPossibleMonths} month(s). 
                    You're currently paying for only ${selectedMonths} month(s).
                    ${extraAmount > 0 ? ` (${extraAmount} ETB will be extra)` : ''}
                    ${!hasMoreAvailable ? ' (No more future months available to pay)' : ''}
                  </p>
                </div>
              </div>
            </div>
          ` : `
            <div style="
              background: #D1FAE5;
              border-left: 4px solid #10B981;
              padding: 12px 16px;
              border-radius: 12px;
              margin-bottom: 20px;
            ">
              <div style="display: flex; align-items: start; gap: 8px;">
                <i class="fas fa-check-circle" style="color: #10B981; margin-top: 2px;"></i>
                <div>
                  <strong style="color: #047857;">You're using your full payment</strong>
                  <p style="color: #065F46; font-size: 0.85rem; margin-top: 4px;">
                    ${amount} ETB covers ${maxPossibleMonths} month(s)${extraAmount > 0 ? ` (${extraAmount} ETB extra)` : ''}.
                  </p>
                </div>
              </div>
            </div>
          `}
          
          <div style="display: flex; gap: 12px;">
            <button onclick="this.closest('.confirmation-overlay').remove(); window.__confirmResult = false;" style="
              flex: 1;
              padding: 12px;
              border: 1.5px solid #E2E8F0;
              background: white;
              border-radius: 16px;
              font-weight: 600;
              cursor: pointer;
              transition: 0.2s;
            ">
              Cancel
            </button>
            <button onclick="this.closest('.confirmation-overlay').remove(); window.__confirmResult = true;" style="
              flex: 1;
              padding: 12px;
              border: none;
              background: var(--grad-primary);
              color: white;
              border-radius: 16px;
              font-weight: 600;
              cursor: pointer;
              transition: 0.2s;
              box-shadow: var(--shadow-glow);
            ">
              <i class="fas fa-check"></i> Confirm
            </button>
          </div>
          
          ${couldGetMore && hasMoreAvailable ? `
            <button onclick="
              this.closest('.confirmation-overlay').remove(); 
              window.__confirmResult = 'select_more';
              const pills = document.querySelectorAll('.month-pill:not(.active):not(.disabled)');
              let count = 0;
              const maxSelect = ${Math.min(maxPossibleMonths, availableFutureMonths.length)};
              pills.forEach(p => {
                if (count < maxSelect) {
                  p.click();
                  count++;
                }
              });
            " style="
              width: 100%;
              margin-top: 10px;
              padding: 10px;
              border: none;
              background: #F1F5F9;
              color: var(--text-soft);
              border-radius: 12px;
              font-size: 0.85rem;
              cursor: pointer;
              transition: 0.2s;
            ">
              <i class="fas fa-plus-circle"></i> Select All ${Math.min(maxPossibleMonths, availableFutureMonths.length)} Available Months
            </button>
          ` : ''}
        </div>
      `;
      
      document.body.appendChild(modal);
      
      const checkResult = () => {
        if (!document.body.contains(modal)) {
          const result = window.__confirmResult;
          delete window.__confirmResult;
          resolve(result === true);
        } else {
          setTimeout(checkResult, 100);
        }
      };
      
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.remove();
          window.__confirmResult = false;
          resolve(false);
        }
      });
      
      setTimeout(checkResult, 200);
    });
  }

  resetForm() {
    const form = getElement('paymentForm');
    if (form) form.reset();
    
    const previewBlock = getElement('previewBlock');
    if (previewBlock) previewBlock.style.display = 'none';
    
    const selector = getElement('monthSelector');
    if (selector) selector.style.display = 'none';
    
    const grid = getElement('monthGrid');
    if (grid) grid.innerHTML = '';
    
    this.selectedMonths = [];
    this.receiptFile = null;
    this.monthPills = [];
    this.currentAmount = 0;
    this.maxMonthsAvailable = 0;
    this.availableMonths = [];
    this.fileHash = null;
    this.uploadCheckComplete = false;
    this.isDuplicateFile = false;
  }

  updateUI() {
  if (this.userData) {
    const nameInput = getElement('memberName');
    const avatar = getElement('profileAvatar');
    const welcome = getElement('welcomeText');
    const chip = getElement('currentMonthChip');
    
    // Only update elements that still exist
    if (nameInput) nameInput.value = this.userData.fullName || '';
    if (avatar) avatar.textContent = (this.userData.fullName?.charAt(0) || 'M').toUpperCase();
    if (welcome) welcome.textContent = `Welcome, ${this.userData.fullName?.split(' ')[0] || 'Member'}`;
    if (chip) chip.textContent = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });
  }
}

  updatePaymentStatus(payments) {
  if (!payments) return;
  
  const approved = payments.filter(p => p.status === 'approved');
  const pending = payments.filter(p => p.status === 'pending');
  const totalAmt = approved.reduce((s, p) => s + (p.amount || 0), 0);
  const totalMonths = approved.reduce((s, p) => s + (p.paymentMonthCount || 0), 0);
  
  const totalEl = getElement('totalContribution');
  const coveredEl = getElement('coveredMonths');
  const percentEl = getElement('progressPercent');
  const ringEl = getElement('progressRing');
  const statusEl = getElement('statusText');
  
  if (totalEl) totalEl.textContent = `${totalAmt} ETB`;
  if (coveredEl) coveredEl.textContent = `${totalMonths} Months`;
  
  const percent = totalMonths > 0 ? Math.min(100, Math.floor((totalMonths / 12) * 100)) : 0;
  if (percentEl) percentEl.textContent = `${percent}%`;
  if (ringEl) {
    ringEl.style.background = `conic-gradient(var(--success) 0deg ${percent * 3.6}deg, #E2E8F0 ${percent * 3.6}deg)`;
  }
  
  const now = new Date();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const currentMonth = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  
  const isPaid = approved.some(p => p.monthsPaid?.includes(currentMonth));
  const isPending = pending.some(p => p.monthsPaid?.includes(currentMonth));
  
  if (statusEl) {
    if (isPaid) {
      statusEl.innerHTML = `
        <span class="status-display">
          <span class="status-dot paid"></span>
          <span class="status-text paid">Paid ✓</span>
        </span>
      `;
    } else if (isPending) {
      statusEl.innerHTML = `
        <span class="status-display">
          <span class="status-dot pending"></span>
          <span class="status-text pending">Pending</span>
        </span>
      `;
    } else {
      statusEl.innerHTML = `
        <span class="status-display">
          <span class="status-dot unpaid"></span>
          <span class="status-text unpaid">Unpaid</span>
        </span>
      `;
    }
  }
}
}