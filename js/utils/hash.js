/**
 * Generate a simple hash from a file
 * Uses SHA-256 for reliable file identification
 */
export async function generateFileHash(file) {
  try {
    // Read file as ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();
    
    // Use crypto API to generate SHA-256 hash
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    
    // Convert to hex string
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Take first 16 characters for shorter ID (still unique enough)
    return hashHex.substring(0, 16);
  } catch (error) {
    console.error('Failed to generate file hash:', error);
    // Fallback: use file name + size + last modified
    return `${file.name}_${file.size}_${file.lastModified}`.substring(0, 20);
  }
}

/**
 * Generate a simpler hash for quick checking
 */
export function generateSimpleFileHash(file) {
  return `${file.name}_${file.size}_${file.lastModified}`;
}