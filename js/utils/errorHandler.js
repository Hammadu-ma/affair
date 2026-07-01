export class AppError extends Error {
  constructor(message, code = 'UNKNOWN_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

export function handleError(error, context = '') {
  console.error(`Error in ${context}:`, error);
  
  let userMessage = 'An unexpected error occurred. Please try again.';
  
  if (error instanceof AppError) {
    switch (error.code) {
      case 'NETWORK_ERROR':
        userMessage = 'Network error. Please check your connection.';
        break;
      case 'AUTH_ERROR':
        userMessage = 'Authentication failed. Please login again.';
        break;
      case 'VALIDATION_ERROR':
        userMessage = error.message;
        break;
      case 'TELEGRAM_ERROR':
        userMessage = 'Failed to send message via Telegram. Message saved locally.';
        break;
      case 'FIREBASE_ERROR':
        // Check if it's a collection not found error
        if (error.details?.originalError?.code === 'permission-denied') {
          userMessage = 'Database access issue. Your data will be saved locally.';
        } else {
          userMessage = 'Database error. Please try again later.';
        }
        break;
      default:
        userMessage = error.message || userMessage;
    }
  } else if (error.code === 'permission-denied') {
    userMessage = 'You don\'t have permission to perform this action.';
  } else if (error.code === 'unavailable') {
    userMessage = 'Service is temporarily unavailable. Please try again.';
  }
  
  // Import showToast dynamically to avoid circular dependency
  import('./ui.js').then(({ showToast }) => {
    showToast(userMessage, true);
  }).catch(() => {
    // Fallback if ui.js can't be loaded
    console.error('Toast error:', userMessage);
    // Use browser alert as last resort
    alert(userMessage);
  });
  
  return userMessage;
}

export function handleTelegramError(response) {
  // Don't throw error for telegram issues, just log them
  console.warn('Telegram API warning:', response.status, response.statusText);
  return {
    success: false,
    error: `Telegram API error: ${response.status} ${response.statusText}`
  };
}