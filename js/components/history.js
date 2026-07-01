import { getElement } from '../utils/ui.js';
import { getUserPayments } from '../services/payment.js';
import { handleError } from '../utils/errorHandler.js';

export class History {
  constructor(userId) {
    this.userId = userId;
    this.currentPage = 0;
    this.hasMore = true;
    this.lastDoc = null;
    this.isLoading = false;
    this.init();
  }

  init() {
    this.loadMore();
    this.setupScrollListener();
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
      }
      
      if (result.payments.length === 0) {
        listDiv.innerHTML = '<div class="empty-state"><i class="fas fa-receipt"></i><p>No payment history</p></div>';
        this.hasMore = false;
        return;
      }
      
      result.payments.forEach((payment) => {
        const monthsShow = payment.monthsPaid?.join(', ') || `${payment.paymentMonthCount} month(s)`;
        const statCls = payment.status === 'approved' 
          ? 'badge-approved' 
          : (payment.status === 'pending' ? 'badge-pending' : 'badge-rejected');
        const statTxt = payment.status === 'approved' 
          ? 'Approved' 
          : (payment.status === 'pending' ? 'Pending' : 'Rejected');
        
        const html = `
          <div class="history-item">
            <div class="history-header">
              <strong>${payment.amount} ETB</strong>
              <span class="badge-pill ${statCls}">${statTxt}</span>
            </div>
            <div style="font-size:0.75rem; color:#475569;">📆 ${monthsShow}</div>
            <div style="font-size:0.7rem; margin-top:8px;">
              🕒 ${payment.submittedAt?.toDate?.()?.toLocaleDateString() || 'pending'}
            </div>
          </div>
        `;
        listDiv.innerHTML += html;
      });
      
      this.hasMore = result.hasMore;
      this.lastDoc = result.lastDoc;
      this.currentPage++;
      
    } catch (error) {
      handleError(error, 'Loading History');
    } finally {
      this.isLoading = false;
    }
  }

  setupScrollListener() {
    const listDiv = getElement('historyList');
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
    getElement('historyList').innerHTML = '<div class="skeleton"></div>';
    this.loadMore();
  }
}