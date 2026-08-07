import { getElement, showToast } from '../utils/ui.js';
import { getUserPayments, getPaidMonths } from '../services/payment.js';
import { handleError } from '../utils/errorHandler.js';

export class History {
  constructor(userId) {
    this.userId = userId;
    this.currentPage = 0;
    this.hasMore = true;
    this.lastDoc = null;
    this.isLoading = false;
    this.activeFilter = 'all'; // 'all', 'approved', 'pending', 'rejected'
    this.allPayments = []; // Store all payments for filtering
    this.paidMonthsData = null;
    this.init();
  }

  async init() {
    try {
      await this.loadPaidMonths();
      this.setupFilters();
      this.renderMonthStatus();
      this.loadMore();
      this.setupScrollListener();
    } catch (error) {
      console.error('Error initializing history:', error);
      handleError(error, 'Initializing History');
    }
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
        getMonthStatus: () => 'available'
      };
    }
  }

  setupFilters() {
    const filterButtons = document.querySelectorAll('.history-filter-btn');
    filterButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        filterButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeFilter = btn.dataset.filter;
        this.reset();
      });
    });
  }

  renderMonthStatus() {
    const container = getElement('monthStatusGrid');
    if (!container) return;

    if (!this.paidMonthsData) {
      container.innerHTML = '<p class="empty-state">Loading month data...</p>';
      return;
    }

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Generate last 12 months from today
    let html = '<div class="month-grid">';
    
    for (let i = 11; i >= 0; i--) {
      const date = new Date(currentYear, currentMonth - i, 1);
      const monthKey = `${monthNames[date.getMonth()]} ${date.getFullYear()}`;
      const status = this.paidMonthsData.getMonthStatus(monthKey);
      
      let statusClass = 'available';
      let statusIcon = '◯';
      let statusLabel = 'Unpaid';
      
      if (status === 'paid') {
        statusClass = 'paid';
        statusIcon = '✓';
        statusLabel = 'Paid';
      } else if (status === 'pending') {
        statusClass = 'pending';
        statusIcon = '⏳';
        statusLabel = 'Pending';
      }
      
      html += `
        <div class="month-pill ${statusClass}" title="${statusLabel}">
          <div class="month-icon">${statusIcon}</div>
          <div class="month-name">${monthNames[date.getMonth()]}</div>
          <div class="month-year">${date.getFullYear()}</div>
        </div>
      `;
    }
    
    html += '</div>';
    container.innerHTML = html;
  }

  filterPayments(payments) {
    if (this.activeFilter === 'all') {
      return payments;
    }
    return payments.filter(p => p.status === this.activeFilter);
  }

  async loadMore() {
    if (this.isLoading || !this.hasMore) return;
    
    this.isLoading = true;
    const listDiv = getElement('historyList');
    
    try {
      // Show skeleton only on first load
      if (this.currentPage === 0) {
        listDiv.innerHTML = '<div class="skeleton"></div>';
      }
      
      const result = await getUserPayments(this.userId, 20, this.lastDoc);
      
      if (this.currentPage === 0) {
        listDiv.innerHTML = '';
        this.allPayments = [];
      }
      
      if (result.payments.length === 0) {
        if (this.currentPage === 0) {
          listDiv.innerHTML = `
            <div class="empty-state">
              <i class="fas fa-receipt"></i>
              <p>No payment history</p>
            </div>
          `;
        }
        this.hasMore = false;
        return;
      }

      // Add to all payments
      this.allPayments = [...this.allPayments, ...result.payments];
      
      // Filter and render
      this.renderPayments(result.payments);
      
      this.hasMore = result.hasMore;
      this.lastDoc = result.lastDoc;
      this.currentPage++;
      
    } catch (error) {
      handleError(error, 'Loading History');
    } finally {
      this.isLoading = false;
    }
  }

  renderPayments(payments) {
    const listDiv = getElement('historyList');
    const filteredPayments = this.filterPayments(payments);

    filteredPayments.forEach((payment) => {
      const monthsShow = payment.monthsPaid?.join(', ') || `${payment.paymentMonthCount} month(s)`;
      const statCls = payment.status === 'approved' 
        ? 'badge-approved' 
        : (payment.status === 'pending' ? 'badge-pending' : 'badge-rejected');
      const statTxt = payment.status === 'approved' 
        ? '✓ Approved' 
        : (payment.status === 'pending' ? '⏳ Pending' : '✗ Rejected');
      
      const statusDot = payment.status === 'approved' 
        ? '🟢' 
        : (payment.status === 'pending' ? '🟡' : '🔴');

      const submittedDate = payment.submittedAt?.toDate?.()?.toLocaleDateString() || 'pending';
      const submittedTime = payment.submittedAt?.toDate?.()?.toLocaleTimeString() || '';

      const html = `
        <div class="history-item" data-status="${payment.status}">
          <div class="history-header">
            <div class="history-amount-section">
              <strong class="history-amount">${payment.amount} ETB</strong>
              <span class="history-months">${payment.monthsPaid?.length || payment.paymentMonthCount} month(s)</span>
            </div>
            <span class="badge-pill ${statCls}">${statusDot} ${statTxt}</span>
          </div>
          <div class="history-details">
            <div class="history-months-list">
              <i class="fas fa-calendar-check"></i>
              <span>${monthsShow}</span>
            </div>
            <div class="history-date">
              <i class="fas fa-clock"></i>
              <span>${submittedDate}${submittedTime ? ' ' + submittedTime : ''}</span>
            </div>
          </div>
        </div>
      `;
      listDiv.innerHTML += html;
    });
  }

  setupScrollListener() {
    const listDiv = getElement('historyList');
    if (!listDiv) return;
    
    listDiv.addEventListener('scroll', () => {
      if (listDiv.scrollTop + listDiv.clientHeight >= listDiv.scrollHeight - 100) {
        this.loadMore();
      }
    });
  }

  reset() {
    this.currentPage = 0;
    this.hasMore = true;
    this.lastDoc = null;
    this.isLoading = false;
    this.allPayments = [];
    getElement('historyList').innerHTML = '<div class="skeleton"></div>';
    this.loadMore();
  }

  refresh() {
    this.loadPaidMonths();
    this.renderMonthStatus();
    this.reset();
  }
}
