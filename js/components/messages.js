import { getElement, showToast, setLoading, setLoaded } from '../utils/ui.js';
import { validateMessage, validateFile } from '../utils/validation.js';
import { saveMessage, getUserMessages } from '../services/message.js';
import { sendToAllDestinations, testBotConnection } from '../services/telegram.js';
import { handleError } from '../utils/errorHandler.js';

export class Messages {
  constructor(userId, userData) {
    this.userId = userId;
    this.userData = userData;
    this.attachment = null;
    this.isLoading = false;
    this.init();
  }

  init() {
    this.setupForm();
    this.loadHistory();
  }

  setupForm() {
    const form = getElement('messageForm');
    const uploadZone = getElement('msgUploadZone');
    const fileInput = getElement('msgFile');

    if (uploadZone && fileInput) {
      uploadZone.addEventListener('click', () => fileInput.click());
      
      fileInput.addEventListener('change', (e) => {
        if (e.target.files[0]) {
          this.attachment = e.target.files[0];
          const reader = new FileReader();
          reader.onload = () => {
            const previewBlock = getElement('msgPreviewBlock');
            const previewImg = getElement('msgPreviewImg');
            if (previewBlock && previewImg) {
              previewBlock.style.display = 'block';
              previewImg.src = reader.result;
            }
          };
          reader.readAsDataURL(this.attachment);
        }
      });
    }

    if (form) {
      form.addEventListener('submit', (e) => this.handleSubmit(e));
    }
  }

  async handleSubmit(e) {
    e.preventDefault();
    const btn = getElement('sendMsgBtn');
    const originalText = btn ? btn.innerHTML : '';
    
    if (!btn) return;
    if (this.isLoading) return;
    
    try {
      const subjectInput = getElement('messageSubject');
      const contentInput = getElement('messageContent');
      
      if (!subjectInput || !contentInput) {
        throw new Error('Form elements not found');
      }
      
      const subject = subjectInput.value.trim();
      const content = contentInput.value.trim();
      
      validateMessage(subject, content);
      
      if (this.attachment) {
        validateFile(this.attachment);
      }
      
      this.isLoading = true;
      setLoading(btn, 'Sending...');
      
      // Test bot connection first
      const botTest = await testBotConnection();
      if (!botTest.success) {
        showToast('⚠️ Telegram bot is not responding. Message will be saved locally.', true);
        // Continue anyway to save locally
      }
      
      // Save to Firestore
      const messageData = {
        subject,
        content,
        hasAttachment: !!this.attachment
      };
      
      try {
        await saveMessage(this.userId, this.userData, messageData);
      } catch (saveError) {
        console.warn('Could not save to Firestore, saving locally:', saveError);
        // Save to localStorage as fallback
        this.saveLocalMessage(messageData);
      }
      
      // Send to Telegram (with better error handling)
      const caption = this.generateTelegramCaption(subject, content);
      
      try {
        const sendResult = await sendToAllDestinations(
          this.attachment ? 'photo' : 'text',
          caption,
          this.attachment
        );
        
        if (sendResult.success) {
          showToast(`✅ Message sent to ${sendResult.count}/${sendResult.total} destinations`);
        } else {
          const errorMsg = sendResult.errors?.map(e => e.error).join(', ') || 'Unknown error';
          showToast(`⚠️ Message saved but not sent: ${errorMsg}`, true);
          // Still success because message was saved
        }
      } catch (telegramError) {
        console.warn('Telegram send failed:', telegramError);
        showToast('⚠️ Message saved but Telegram send failed', true);
      }
      
      // Reset form
      this.resetForm();
      
      // Reload history
      await this.loadHistory();
      
    } catch (error) {
      handleError(error, 'Sending Message');
    } finally {
      this.isLoading = false;
      if (originalText) {
        setLoaded(btn, originalText);
      }
    }
  }

  generateTelegramCaption(subject, content) {
    const now = new Date();
    return `📨 JUMJ MEMBER MESSAGE
👤 ${this.userData?.fullName || 'Member'}
📞 ${this.userData?.phone || '-'}
📱 Telegram: ${this.userData?.telegram || '-'}
✏️ Subject: ${subject}
━━━━━━━━━
${content}
🕐 ${now.toLocaleString()}`;
  }

  saveLocalMessage(messageData) {
    try {
      const localMessages = JSON.parse(localStorage.getItem('jumj_messages_offline') || '[]');
      localMessages.push({
        ...messageData,
        date: new Date().toLocaleString(),
        savedOffline: true
      });
      localStorage.setItem('jumj_messages_offline', JSON.stringify(localMessages.slice(-50)));
      showToast('💾 Message saved locally (offline mode)');
    } catch (error) {
      console.warn('Failed to save locally:', error);
    }
  }

  async loadHistory() {
    const container = getElement('messageHistoryList');
    if (!container) return;
    
    try {
      container.innerHTML = '<div class="skeleton"></div>';
      
      let messages = [];
      
      // Try loading from Firestore first
      try {
        messages = await getUserMessages(this.userId);
      } catch (error) {
        console.warn('Could not load from Firestore, checking local storage:', error);
        // Fallback to localStorage
        const localMessages = JSON.parse(localStorage.getItem('jumj_messages_offline') || '[]');
        messages = localMessages.map(msg => ({
          ...msg,
          id: 'local-' + Date.now(),
          isLocal: true
        }));
      }
      
      if (messages.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <i class="fas fa-inbox" style="font-size: 48px; opacity: 0.5;"></i>
            <p style="margin-top: 12px;">No messages yet</p>
            <p style="font-size: 0.8rem; color: var(--text-muted);">Send your first message to admins</p>
          </div>
        `;
        return;
      }
      
      container.innerHTML = messages.map(msg => {
        const isLocal = msg.isLocal || msg.savedOffline;
        return `
          <div class="message-card-modern ${msg.status === 'replied' ? 'replied' : ''}">
            <div class="message-meta">
              <span><i class="fas fa-tag"></i> ${msg.subject || 'No subject'}</span>
              <span>${msg.date || 'Just now'} ${isLocal ? '📱' : ''}</span>
            </div>
            <div class="message-text">${msg.content || 'No content'}</div>
            ${msg.hasAttachment ? '<i class="fas fa-paperclip" style="font-size:0.7rem; margin-top:6px; display:inline-block; color: var(--primary);"></i> <span style="font-size:0.7rem; color: var(--text-muted);">Attachment sent</span>' : ''}
            ${isLocal ? '<div style="margin-top:6px; font-size:0.7rem; color: var(--warning);"><i class="fas fa-save"></i> Saved offline</div>' : ''}
            ${msg.status === 'replied' ? `
              <div class="message-reply">
                <strong><i class="fas fa-reply"></i> Admin Reply:</strong>
                ${msg.replyContent || 'No reply content'}
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
      
    } catch (error) {
      console.error('Failed to load message history:', error);
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: var(--warning);"></i>
          <p style="margin-top: 12px;">Could not load messages</p>
          <button onclick="window.loadMessages()" class="btn-submit" style="margin-top: 12px; max-width: 200px; display: inline-block;">
            <i class="fas fa-sync-alt"></i> Retry
          </button>
        </div>
      `;
      
      // Add retry function
      window.loadMessages = () => this.loadHistory();
    }
  }

  resetForm() {
    const subjectInput = getElement('messageSubject');
    const contentInput = getElement('messageContent');
    const previewBlock = getElement('msgPreviewBlock');
    const fileInput = getElement('msgFile');
    
    if (subjectInput) subjectInput.value = '';
    if (contentInput) contentInput.value = '';
    if (previewBlock) previewBlock.style.display = 'none';
    if (fileInput) fileInput.value = '';
    
    this.attachment = null;
  }
}