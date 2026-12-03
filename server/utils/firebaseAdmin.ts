import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { throwApiError } from './httpError'

export interface FirebaseServerConfig {
  firebaseProjectId: string
  firebaseClientEmail: string
  firebasePrivateKey: string
}

export function normalizePrivateKey(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n')
}

export function getFirestoreDb(config: FirebaseServerConfig): Firestore {
  const projectId = config.firebaseProjectId.trim()
  const clientEmail = config.firebaseClientEmail.trim()
  const privateKey = normalizePrivateKey(config.firebasePrivateKey)

  if (!projectId || !clientEmail || !privateKey) {
    throwApiError(503, 'FIREBASE_UNCONFIGURED', 'Chưa cấu hình đầy đủ Firebase Admin SDK trên máy chủ.')
  }

  const app = getApps().length
    ? getApp()
    : initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
      })

  return getFirestore(app)
}
