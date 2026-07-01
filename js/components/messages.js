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
    this.setupScrollToBottom();
  }

  setupForm() {
    const form = getElement('messageForm');
    const attachBtn = getElement('msgAttachBtn');
    const fileInput = getElement('msgFile');
    const contentInput = getElement('messageContent');
    const sendBtn = getElement('sendMsgBtn');

    // Check if elements exist
    if (!form) {
      console.warn('Message form not found');
      return;
    }

    if (!contentInput) {
      console.warn('Message content input not found');
      return;
    }

    // Attach file
    if (attachBtn && fileInput) {
      attachBtn.addEventListener('click', () => fileInput.click());
      
      fileInput.addEventListener('change', (e) => {
        if (e.target.files[0]) {
          this.attachment = e.target.files[0];
          const reader = new FileReader();
          reader.onload = () => {
            const previewBlock = getElement('msgPreviewBlock');
            const previewImg = getElement('msgPreviewImg');
            const previewName = getElement('msgPreviewName');
            if (previewBlock && previewImg && previewName) {
              previewBlock.style.display = 'block';
              previewImg.src = reader.result;
              previewName.textContent = this.attachment.name;
            }
          };
          reader.readAsDataURL(this.attachment);
        }
      });
    }

    // Remove attachment
    const removeBtn = getElement('msgPreviewRemove');
    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        this.attachment = null;
        const previewBlock = getElement('msgPreviewBlock');
        const fileInput = getElement('msgFile');
        if (previewBlock) previewBlock.style.display = 'none';
        if (fileInput) fileInput.value = '';
      });
    }

    // Send message on Enter (Shift+Enter for new line)
    contentInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        form.dispatchEvent(new Event('submit'));
      }
    });

    form.addEventListener('submit', (e) => this.handleSubmit(e));
  }

  setupScrollToBottom() {
    const container = getElement('messageHistoryList');
    if (container) {
      const observer = new MutationObserver(() => {
        container.scrollTop = container.scrollHeight;
      });
      observer.observe(container, { childList: true, subtree: true });
    }
  }

  async handleSubmit(e) {
    e.preventDefault();
    
    const btn = getElement('sendMsgBtn');
    const contentInput = getElement('messageContent');
    
    if (!btn || !contentInput) {
      showToast('Form elements not found. Please refresh the page.', true);
      return;
    }
    
    if (this.isLoading) return;
    
    const content = contentInput.value.trim();
    
    try {
      if (!content || content.length < 2) {
        showToast('Please enter a message (min 2 characters)', true);
        return;
      }
      
      if (this.attachment) {
        validateFile(this.attachment);
      }
      
      this.isLoading = true;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span>';
      
      // Send to Telegram
      const caption = this.generateTelegramCaption(content);
      
      let sendSuccess = false;
      try {
        const sendResult = await sendToAllDestinations(
          this.attachment ? 'photo' : 'text',
          caption,
          this.attachment
        );
        
        if (sendResult.success) {
          sendSuccess = true;
          showToast(`✅ Message sent to ${sendResult.count}/${sendResult.total} destinations`);
        } else {
          showToast('⚠️ Message sent but some destinations failed', true);
        }
      } catch (telegramError) {
        console.warn('Telegram send failed:', telegramError);
        showToast('⚠️ Message saved locally but send failed', true);
      }
      
      // Save to Firestore
      const messageData = {
        subject: 'Chat Message',
        content,
        hasAttachment: !!this.attachment
      };
      
      try {
        await saveMessage(this.userId, this.userData, messageData);
      } catch (saveError) {
        console.warn('Could not save to Firestore:', saveError);
        this.saveLocalMessage(messageData);
      }
      
      // Add message to UI immediately (as OUTGOING - accent color)
      this.addMessageToUI({
        content,
        hasAttachment: !!this.attachment,
        date: new Date().toLocaleString(),
        isLocal: true,
        status: 'sent',
        type: 'outgoing' // Mark as outgoing
      });
      
      // Reset form
      contentInput.value = '';
      this.attachment = null;
      const previewBlock = getElement('msgPreviewBlock');
      if (previewBlock) previewBlock.style.display = 'none';
      const fileInput = getElement('msgFile');
      if (fileInput) fileInput.value = '';
      
      // Scroll to bottom
      const container = getElement('messageHistoryList');
      if (container) {
        setTimeout(() => {
          container.scrollTop = container.scrollHeight;
        }, 100);
      }
      
    } catch (error) {
      handleError(error, 'Sending Message');
    } finally {
      this.isLoading = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-paper-plane"></i>';
      }
    }
  }

  generateTelegramCaption(content) {
    const now = new Date();
    return `📨 JUMJ MEMBER MESSAGE
👤 ${this.userData?.fullName || 'Member'}
📞 ${this.userData?.phone || '-'}
📱 Telegram: ${this.userData?.telegram || '-'}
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
        savedOffline: true,
        status: 'sent',
        type: 'outgoing'
      });
      localStorage.setItem('jumj_messages_offline', JSON.stringify(localMessages.slice(-50)));
    } catch (error) {
      console.warn('Failed to save locally:', error);
    }
  }

  addMessageToUI(message) {
    const container = getElement('messageHistoryList');
    if (!container) return;
    
    const emptyState = container.querySelector('.chat-empty-state');
    if (emptyState) emptyState.remove();
    
    const messageEl = document.createElement('div');
    // Outgoing = user messages (accent color), Incoming = admin replies
    const isOutgoing = message.type === 'outgoing' || message.status === 'sent';
    messageEl.className = `chat-message ${isOutgoing ? 'outgoing' : 'incoming'}`;
    
    messageEl.innerHTML = `
      <div class="message-bubble">
        ${message.content}
        ${message.hasAttachment ? `<div class="message-attachment"><i class="fas fa-paperclip"></i> Attachment</div>` : ''}
        ${message.savedOffline ? `<div style="font-size:0.55rem; opacity:0.6; margin-top:4px;">📱 Saved offline</div>` : ''}
      </div>
      <div class="message-time">${message.date} ${isOutgoing ? '✓' : ''}</div>
    `;
    
    container.appendChild(messageEl);
  }

  async loadHistory() {
    const container = getElement('messageHistoryList');
    if (!container) return;
    
    try {
      let messages = [];
      
      try {
        messages = await getUserMessages(this.userId);
      } catch (error) {
        console.warn('Could not load from Firestore, checking local storage:', error);
        const localMessages = JSON.parse(localStorage.getItem('jumj_messages_offline') || '[]');
        messages = localMessages.map(msg => ({
          ...msg,
          id: 'local-' + Date.now(),
          isLocal: true,
          status: 'sent',
          type: 'outgoing'
        }));
      }
      
      if (messages.length === 0) {
        container.innerHTML = `
          <div class="chat-empty-state">
            <div class="chat-empty-icon">
              <i class="fas fa-comment"></i>
            </div>
            <h3>No messages yet</h3>
            <p>Start a conversation with the admin</p>
          </div>
        `;
        return;
      }
      
      // Sort messages by time (oldest first for proper chat order)
      messages.sort((a, b) => {
        const timeA = a.createdAt?.toDate?.() || new Date(a.date || 0);
        const timeB = b.createdAt?.toDate?.() || new Date(b.date || 0);
        return timeA - timeB;
      });
      
      container.innerHTML = messages.map(msg => {
        const isLocal = msg.isLocal || msg.savedOffline;
        const isOutgoing = msg.status === 'sent' || msg.type === 'outgoing' || msg.isLocal;
        const isReply = msg.status === 'replied';
        
        // For admin replies, they are incoming
        const messageType = isReply ? 'incoming' : (isOutgoing ? 'outgoing' : 'incoming');
        
        return `
          <div class="chat-message ${messageType}">
            <div class="message-bubble">
              ${isReply ? `<div class="reply-label"><i class="fas fa-reply"></i> Admin Reply</div>` : ''}
              ${msg.content}
              ${msg.hasAttachment ? `<div class="message-attachment"><i class="fas fa-paperclip"></i> Attachment</div>` : ''}
              ${isLocal ? `<div style="font-size:0.55rem; opacity:0.6; margin-top:4px;">📱 Saved locally</div>` : ''}
              ${isReply && msg.replyContent ? `<div style="margin-top:6px; padding-top:6px; border-top:1px solid rgba(0,0,0,0.05); font-size:0.85rem;">${msg.replyContent}</div>` : ''}
            </div>
            <div class="message-time">${msg.date || 'Just now'} ${isOutgoing ? '✓' : ''}</div>
          </div>
        `;
      }).join('');
      
      // Scroll to bottom (newest messages)
      setTimeout(() => {
        container.scrollTop = container.scrollHeight;
      }, 100);
      
    } catch (error) {
      console.error('Failed to load message history:', error);
      container.innerHTML = `
        <div class="chat-empty-state">
          <div class="chat-empty-icon" style="background: #FEE2E2; color: #EF4444;">
            <i class="fas fa-exclamation-triangle"></i>
          </div>
          <h3>Could not load messages</h3>
          <p style="font-size: 0.8rem;">Please try again</p>
          <button onclick="window.loadMessages()" style="margin-top: 12px; padding: 8px 24px; background: var(--grad-primary); color: white; border: none; border-radius: 20px; cursor: pointer; font-weight: 600;">
            <i class="fas fa-sync-alt"></i> Retry
          </button>
        </div>
      `;
      
      window.loadMessages = () => this.loadHistory();
    }
  }
}