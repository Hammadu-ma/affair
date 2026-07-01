import { db } from '../config/firebase.js';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  getDocs, 
  serverTimestamp, 
  limit as firestoreLimit,
  getCountFromServer,
  deleteDoc,
  doc
} from 'firebase/firestore';
import { AppError } from '../utils/errorHandler.js';

export async function submitPayment(userId, paymentData) {
  try {
    const docRef = await addDoc(collection(db, 'payments'), {
      uid: userId,
      memberName: paymentData.name,
      amount: paymentData.amount,
      paymentMonthCount: paymentData.monthCount,
      monthsPaid: paymentData.months,
      status: 'pending',
      submittedAt: serverTimestamp(),
      fileHash: paymentData.fileHash || null,
      originalFileName: paymentData.originalFileName || null
    });
    
    return {
      id: docRef.id,
      ...paymentData
    };
  } catch (error) {
    throw new AppError(
      'Failed to submit payment to database',
      'FIREBASE_ERROR',
      { originalError: error }
    );
  }
}

export async function getUserPayments(userId, limit = 20, lastDoc = null) {
  try {
    let q = query(
      collection(db, 'payments'),
      where('uid', '==', userId),
      orderBy('submittedAt', 'desc'),
      firestoreLimit(limit)
    );
    
    const snapshot = await getDocs(q);
    const payments = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    return {
      payments,
      hasMore: payments.length === limit,
      lastDoc: snapshot.docs[snapshot.docs.length - 1] || null
    };
  } catch (error) {
    throw new AppError(
      'Failed to fetch payment history',
      'FIREBASE_ERROR',
      { originalError: error }
    );
  }
}

export async function getPaidMonths(userId) {
  try {
    const q = query(
      collection(db, 'payments'),
      where('uid', '==', userId)
    );
    
    const snapshot = await getDocs(q);
    const paidMonths = new Set();
    const pendingMonths = new Set();
    const uploadedFiles = new Map(); // Store fileHash -> { timestamp, months }
    
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      const months = data.monthsPaid || [];
      const fileHash = data.fileHash || null;
      const submittedAt = data.submittedAt?.toDate?.() || new Date();
      
      if (data.status === 'approved') {
        months.forEach(month => paidMonths.add(month));
      } else if (data.status === 'pending') {
        months.forEach(month => pendingMonths.add(month));
      }
      
      // Track uploaded files for deduplication
      if (fileHash) {
        if (!uploadedFiles.has(fileHash)) {
          uploadedFiles.set(fileHash, {
            timestamp: submittedAt,
            months: months,
            status: data.status,
            docId: doc.id
          });
        }
      }
    });
    
    return {
      paidMonths: Array.from(paidMonths),
      pendingMonths: Array.from(pendingMonths),
      uploadedFiles: uploadedFiles,
      isMonthPaid: (month) => paidMonths.has(month),
      isMonthPending: (month) => pendingMonths.has(month),
      isMonthAvailable: (month) => !paidMonths.has(month) && !pendingMonths.has(month),
      getMonthStatus: (month) => {
        if (paidMonths.has(month)) return 'paid';
        if (pendingMonths.has(month)) return 'pending';
        return 'available';
      },
      isFileRecentlyUploaded: (fileHash, days = 7) => {
        if (!uploadedFiles.has(fileHash)) return false;
        const uploadTime = uploadedFiles.get(fileHash).timestamp;
        const now = new Date();
        const diffTime = Math.abs(now - uploadTime);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays <= days;
      },
      getFileUploadInfo: (fileHash) => {
        return uploadedFiles.get(fileHash) || null;
      }
    };
  } catch (error) {
    console.error('Failed to get paid months:', error);
    return {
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

export async function getRecentUploadedFileHash(userId, fileHash, days = 7) {
  try {
    const q = query(
      collection(db, 'payments'),
      where('uid', '==', userId),
      where('fileHash', '==', fileHash)
    );
    
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    
    const docData = snapshot.docs[0].data();
    const submittedAt = docData.submittedAt?.toDate?.() || new Date();
    const now = new Date();
    const diffTime = Math.abs(now - submittedAt);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays <= days) {
      return {
        docId: snapshot.docs[0].id,
        submittedAt: submittedAt,
        daysAgo: diffDays,
        status: docData.status,
        months: docData.monthsPaid || []
      };
    }
    
    return null;
  } catch (error) {
    console.error('Failed to check recent file upload:', error);
    return null;
  }
}

export function generateMonths(count) {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  const months = [];
  
  for (let i = 0; i < count; i++) {
    const future = new Date(now.getFullYear(), now.getMonth() + i, 1);
    months.push(`${monthNames[future.getMonth()]} ${future.getFullYear()}`);
  }
  
  return months;
}