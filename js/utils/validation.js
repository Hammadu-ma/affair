import { AppError } from './errorHandler.js';

export function validateAmount(amount) {
  const num = Number(amount);
  if (isNaN(num) || num < 50) {
    throw new AppError('Amount must be at least 50 ETB', 'VALIDATION_ERROR');
  }
  // Remove the multiple of 50 check - allow any amount
  return num;
}

export function validateMonths(selectedMonths, requiredCount) {
  if (!selectedMonths || selectedMonths.length === 0) {
    throw new AppError(
      'Please select at least one month',
      'VALIDATION_ERROR'
    );
  }
  
  // Check if user selected more months than they can afford
  if (selectedMonths.length > requiredCount) {
    throw new AppError(
      `You can only select up to ${requiredCount} month(s) with ${requiredCount * 50} ETB`,
      'VALIDATION_ERROR'
    );
  }
  
  // Check for duplicates
  const uniqueMonths = new Set(selectedMonths);
  if (uniqueMonths.size !== selectedMonths.length) {
    throw new AppError(
      'Duplicate months detected. Please select unique months.',
      'VALIDATION_ERROR'
    );
  }
  
  return true;
}

export function validateMessage(subject, content) {
  if (!subject || subject.trim().length < 2) {
    throw new AppError('Subject must be at least 2 characters', 'VALIDATION_ERROR');
  }
  if (!content || content.trim().length < 5) {
    throw new AppError('Message must be at least 5 characters', 'VALIDATION_ERROR');
  }
  return true;
}

export function validateFile(file, maxSizeMB = 5) {
  if (!file) {
    throw new AppError('Please select a file', 'VALIDATION_ERROR');
  }
  
  const maxSize = maxSizeMB * 1024 * 1024;
  if (file.size > maxSize) {
    throw new AppError(
      `File size must be less than ${maxSizeMB}MB`,
      'VALIDATION_ERROR'
    );
  }
  
  const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new AppError(
      'Only JPEG, PNG, JPG, and WEBP images are allowed',
      'VALIDATION_ERROR'
    );
  }
  
  return true;
}

// New helper function to calculate months based on amount
export function calculateMonthsFromAmount(amount) {
  const num = Number(amount);
  if (isNaN(num) || num < 50) return 0;
  return Math.floor(num / 50);
}

// New helper function to get extra amount
export function getExtraAmount(amount) {
  const num = Number(amount);
  if (isNaN(num) || num < 50) return 0;
  return num % 50;
}