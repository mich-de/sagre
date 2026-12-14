import { getAuth, type Auth } from 'firebase/auth'
import { firebaseApp } from './firebase'

/* Solo Admin: importare questo modulo carica Firebase Auth (iframe
   identitytoolkit). Le pagine pubbliche non devono importarlo. */
export const auth: Auth = getAuth(firebaseApp)
