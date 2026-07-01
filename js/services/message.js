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
  getCountFromServer
} from 'firebase/firestore';
import { AppError } from '../utils/errorHandler.js';

export async function saveMessage(userId, userData, messageData) {
  try {
    const docRef = await addDoc(collection(db, 'messages'), {
      uid: userId,
      userName: userData.fullName || 'Member',
      userPhone: userData.phone || '-',
      subject: messageData.subject,
      content: messageData.content,
      hasAttachment: !!messageData.hasAttachment,
      status: 'sent',
      createdAt: serverTimestamp()
    });
    
    console.log('✅ Message saved to Firestore with ID:', docRef.id);
    
    return {
      id: docRef.id,
      ...messageData
    };
  } catch (error) {
    console.error('❌ Failed to save message:', error);
    throw new AppError(
      'Failed to save message to database. Please try again.',
      'FIREBASE_ERROR',
      { originalError: error }
    );
  }
}

export async function getUserMessages(userId, limit = 20) {
  try {
    // Check if messages collection exists first
    const messagesCollection = collection(db, 'messages');
    const countQuery = query(messagesCollection, where('uid', '==', userId));
    const countSnapshot = await getCountFromServer(countQuery);
    
    if (countSnapshot.data().count === 0) {
      return []; // Return empty array if no messages
    }
    
    const q = query(
      messagesCollection,
      where('uid', '==', userId),
      orderBy('createdAt', 'desc'),
      firestoreLimit(limit)
    );
    
    const snapshot = await getDocs(q);
    const messages = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        date: data.createdAt?.toDate?.()?.toLocaleString() || new Date().toLocaleString(),
        content: data.content || 'No content',
        subject: data.subject || 'No subject'
      };
    });
    
    return messages;
  } catch (error) {
    // Check if error is because collection doesn't exist
    if (error.code === 'permission-denied' || error.message?.includes('collection')) {
      console.warn('Messages collection may not exist yet:', error);
      return []; // Return empty array gracefully
    }
    
    console.error('❌ Failed to fetch messages:', error);
    throw new AppError(
      'Failed to fetch messages. Please try again later.',
      'FIREBASE_ERROR',
      { originalError: error }
    );
  }
}

export async function getMessageCount(userId) {
  try {
    const q = query(collection(db, 'messages'), where('uid', '==', userId));
    const snapshot = await getCountFromServer(q);
    return snapshot.data().count;
  } catch (error) {
    console.warn('Failed to get message count:', error);
    return 0;
  }
}