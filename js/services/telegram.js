import { BOT_TOKEN, ADMIN_IDS, CHANNEL_ID } from '../config/telegram.js';
import { AppError } from '../utils/errorHandler.js';

export async function sendToAllDestinations(type, caption, file = null) {
  const destinations = [];
  
  // Add personal admins
  for (const adminId of ADMIN_IDS) {
    if (adminId && adminId.trim() !== '') {
      destinations.push({ id: adminId, type: 'admin' });
    }
  }
  
  // Add channel/group
  if (CHANNEL_ID && CHANNEL_ID.trim() !== '') {
    destinations.push({ id: CHANNEL_ID, type: 'channel' });
  }
  
  if (destinations.length === 0) {
    console.warn('No Telegram destinations configured');
    return { 
      success: false, 
      count: 0, 
      total: 0, 
      errors: ['No destinations configured'] 
    };
  }
  
  let successCount = 0;
  const errors = [];
  const successfulDestinations = [];
  
  for (const dest of destinations) {
    try {
      let response;
      
      if (type === 'photo' && file) {
        const fd = new FormData();
        fd.append('chat_id', dest.id);
        fd.append('photo', file);
        fd.append('caption', caption);
        response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
          method: 'POST',
          body: fd
        });
      } else {
        response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: dest.id, text: caption })
        });
      }
      
      const result = await response.json();
      
      if (response.ok && result.ok) {
        successCount++;
        successfulDestinations.push(dest.id);
        console.log(`✅ Message sent to ${dest.id} (${dest.type})`);
      } else {
        let errorMsg = result.description || 'Unknown error';
        
        // Handle specific error codes
        if (result.error_code === 403) {
          errorMsg = 'Bot was blocked by this user or cannot send messages to this chat';
        } else if (result.error_code === 400) {
          errorMsg = 'Invalid chat ID or the bot cannot send messages to this chat';
        } else if (result.error_code === 404) {
          errorMsg = 'Chat not found. Please check the chat ID';
        }
        
        errors.push({ 
          dest: dest.id, 
          type: dest.type, 
          error: errorMsg,
          errorCode: result.error_code
        });
        console.error(`❌ Failed to send to ${dest.id} (${dest.type}):`, errorMsg);
      }
    } catch (err) {
      errors.push({ 
        dest: dest.id, 
        type: dest.type, 
        error: err.message 
      });
      console.error(`❌ Error sending to ${dest.id}:`, err);
    }
  }
  
  // Log summary
  console.log(`📊 Telegram send summary: ${successCount}/${destinations.length} successful`);
  if (errors.length > 0) {
    console.warn('⚠️ Errors:', errors);
  }
  
  return { 
    success: successCount > 0, 
    count: successCount, 
    total: destinations.length,
    successfulDestinations,
    errors: errors.length > 0 ? errors : null
  };
}

// Helper function to test if bot is working
export async function testBotConnection() {
  try {
    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`);
    const result = await response.json();
    if (result.ok) {
      console.log('✅ Telegram bot is active:', result.result.username);
      return { success: true, bot: result.result };
    } else {
      throw new Error('Bot API returned error');
    }
  } catch (error) {
    console.error('❌ Telegram bot test failed:', error);
    return { success: false, error: error.message };
  }
}