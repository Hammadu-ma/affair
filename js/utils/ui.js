// UI Utilities
export function showToast(message, isError = false) {
  const container = document.getElementById('toastContainer');
  if (!container) {
    console.warn('Toast container not found');
    return;
  }
  
  const toast = document.createElement('div');
  toast.className = `toast ${isError ? 'error' : ''}`;
  const icon = isError ? 'fa-exclamation-triangle' : 'fa-check-circle';
  toast.innerHTML = `<i class="fa ${icon}" style="margin-right:8px;"></i>${message}`;
  
  if (isError) {
    toast.style.borderLeftColor = '#EF4444';
  }
  
  container.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100px)';
      setTimeout(() => {
        if (toast.parentNode) toast.remove();
      }, 300);
    }
  }, 4000);
}

export function setLoading(button, loadingText = 'Processing...') {
  if (!button) return;
  button.disabled = true;
  button.classList.add('loading');
  button.innerHTML = `<span class="spinner"></span> ${loadingText}`;
}

export function setLoaded(button, originalText) {
  if (!button) return;
  button.disabled = false;
  button.classList.remove('loading');
  if (originalText) {
    button.innerHTML = originalText;
  }
}

export function getElement(id) {
  const el = document.getElementById(id);
  if (!el) {
    console.warn(`Element with id "${id}" not found`);
  }
  return el;
}

export function showSuccessModal(receiptData) {
  const modal = document.getElementById('successScreen');
  if (!modal) return;
  
  const nameEl = document.getElementById('receiptName');
  const amountEl = document.getElementById('receiptAmount');
  const monthsEl = document.getElementById('receiptMonths');
  const idEl = document.getElementById('receiptId');
  const dateEl = document.getElementById('receiptDate');
  
  if (nameEl) nameEl.textContent = receiptData.name || 'Member';
  if (amountEl) amountEl.textContent = `${receiptData.amount || 0} ETB`;
  if (monthsEl) monthsEl.textContent = (receiptData.months || []).join(', ') || 'Current month';
  if (idEl) idEl.textContent = (receiptData.transactionId || 'TXN').slice(0, 8);
  if (dateEl) dateEl.textContent = receiptData.date || new Date().toLocaleString();
  
  modal.style.display = 'flex';
  modal.classList.add('show');
}

export function closeSuccess() {
  const modal = document.getElementById('successScreen');
  if (modal) {
    modal.style.display = 'none';
    modal.classList.remove('show');
  }
}

// Global close function
window.closeSuccess = closeSuccess;