import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

/* Se mancano le variabili VITE_FIREBASE_* (es. un deploy senza env),
   getAuth() lancia "auth/invalid-api-key" all'import e la pagina resta
   vuota. Meglio partire con una config segnaposto: il cartellone si
   vede lo stesso, solo locandine Firestore e admin non funzionano. */
const configured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
if (!configured) {
  console.warn('Firebase non configurato: mancano le variabili VITE_FIREBASE_*.')
}

export const firebaseApp: FirebaseApp = initializeApp(
  configured
    ? firebaseConfig
    : {
        apiKey: 'AIzaSyPlaceholderKeyForMissingEnv0000',
        authDomain: 'placeholder.firebaseapp.com',
        projectId: 'placeholder',
        storageBucket: 'placeholder.firebasestorage.app',
        messagingSenderId: '000000000000',
        appId: '1:000000000000:web:placeholder',
      },
)
export const auth: Auth = getAuth(firebaseApp)
export const db: Firestore = getFirestore(firebaseApp)
