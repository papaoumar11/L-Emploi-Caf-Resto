import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ref as rtdbRef,
  set as rtdbSet,
  update as rtdbUpdate,
  onValue,
  onDisconnect,
  serverTimestamp as rtdbServerTimestamp,
} from 'firebase/database';
import { db, rtdb, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  NotificationRecord,
  MessageRecord,
  JobAlertRecord,
  timestampToMillis,
} from './sharedTypes';

// --- NOTIFICATIONS (Firestore + Realtime Database live pings) ---
export async function listUserNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as NotificationRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function createNotification(params: {
  userId: string;
  senderId: string;
  title: string;
  message: string;
  type: 'application' | 'message' | 'alert' | 'system';
  link: string;
}): Promise<void> {
  try {
    const docRef = await addDoc(collection(db, 'notifications'), {
      userId: params.userId,
      senderId: params.senderId,
      title: params.title.slice(0, 180),
      message: params.message.slice(0, 2000),
      type: params.type,
      read: false,
      link: params.link.slice(0, 300),
      createdAt: serverTimestamp(),
    });

    if (rtdb) {
      await rtdbSet(rtdbRef(rtdb, `liveNotifications/${params.userId}/${docRef.id}`), {
        senderId: params.senderId,
        title: params.title.slice(0, 180),
        type: params.type,
        read: false,
        createdAt: Date.now(),
      }).catch(() => undefined);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string, userId?: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
    if (rtdb && userId) {
      await rtdbUpdate(rtdbRef(rtdb, `liveNotifications/${userId}/${notificationId}`), {
        read: true,
      }).catch(() => undefined);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export function subscribeToLiveNotifications(
  uid: string,
  onNotifications: (notifications: NotificationRecord[], unreadCount: number) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(50));
  const unsubFirestore = onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as NotificationRecord))
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
      const unread = items.filter((n) => !n.read).length;
      onNotifications(items, unread);
    },
    (err) => {
      if (onError) onError(err);
    }
  );

  let unsubRtdb: (() => void) | null = null;
  if (rtdb) {
    const liveRef = rtdbRef(rtdb, `liveNotifications/${uid}`);
    unsubRtdb = onValue(
      liveRef,
      () => {
        // Le canal RTDB accélère le réveil temps réel quand VITE_FIREBASE_DATABASE_URL est configuré
      },
      () => undefined
    );
  }

  return () => {
    unsubFirestore();
    if (unsubRtdb) unsubRtdb();
  };
}

// --- PRÉSENCE TEMPS RÉEL (Firebase Realtime Database uniquement si activée) ---
export function syncUserPresence(uid: string): () => void {
  if (!rtdb) {
    return () => undefined;
  }

  const database = rtdb;
  const userPresenceRef = rtdbRef(database, `presence/${uid}`);
  const connectedRef = rtdbRef(database, '.info/connected');

  const unsub = onValue(
    connectedRef,
    (snap) => {
      if (snap.val() !== true) return;
      onDisconnect(userPresenceRef)
        .set({ online: false, lastSeen: rtdbServerTimestamp() })
        .then(() =>
          rtdbSet(userPresenceRef, {
            online: true,
            lastSeen: rtdbServerTimestamp(),
          })
        )
        .catch(() => undefined);
    },
    () => undefined
  );

  return () => {
    unsub();
    rtdbSet(userPresenceRef, {
      online: false,
      lastSeen: Date.now(),
    }).catch(() => undefined);
  };
}

// --- MESSAGES DIRECTS ---
export async function sendMessageToUser(params: {
  senderId: string;
  recipientId: string;
  senderName: string;
  recipientName: string;
  jobId?: string;
  body: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'messages'), {
      senderId: params.senderId,
      recipientId: params.recipientId,
      senderName: params.senderName.slice(0, 120),
      recipientName: params.recipientName.slice(0, 120),
      jobId: params.jobId || '',
      body: params.body.trim().slice(0, 4000),
      read: false,
      createdAt: serverTimestamp(),
    });

    await createNotification({
      userId: params.recipientId,
      senderId: params.senderId,
      title: `Nouveau message de ${params.senderName}`,
      message: params.body.trim().slice(0, 180),
      type: 'message',
      link: '/candidates',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'messages');
  }
}

export async function listReceivedMessages(uid: string): Promise<MessageRecord[]> {
  try {
    const q = query(collection(db, 'messages'), where('recipientId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as MessageRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }
}

// --- ALERTES EMPLOI ---
export async function listUserAlerts(uid: string): Promise<JobAlertRecord[]> {
  try {
    const q = query(collection(db, 'alerts'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as JobAlertRecord))
      .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'alerts');
  }
}

export async function createJobAlert(params: {
  userId: string;
  email: string;
  keyword: string;
  city: string;
  country?: string;
  frequency: 'Immédiate' | 'Quotidienne' | 'Hebdomadaire';
}): Promise<{ id: string; unsubscribeToken: string }> {
  const unsubscribeToken =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    const ref = await addDoc(collection(db, 'alerts'), {
      userId: params.userId,
      email: params.email.trim().slice(0, 200),
      keyword: (params.keyword || 'Tous les postes').trim().slice(0, 160),
      city: (params.city || 'Toutes les villes').trim().slice(0, 100),
      country: (params.country || 'Maroc').trim().slice(0, 100),
      frequency: params.frequency,
      active: true,
      unsubscribeToken,
      lastSentAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, unsubscribeToken };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'alerts');
  }
}

export async function toggleAlertActive(alert: JobAlertRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'alerts', alert.id), {
      userId: alert.userId,
      email: alert.email,
      keyword: alert.keyword,
      city: alert.city,
      country: alert.country,
      frequency: alert.frequency,
      active: !alert.active,
      unsubscribeToken: alert.unsubscribeToken,
      lastSentAt: alert.lastSentAt || '',
      createdAt: alert.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `alerts/${alert.id}`);
  }
}

export async function deleteJobAlert(alertId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'alerts', alertId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `alerts/${alertId}`);
  }
}
