import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore'
import type { Bookmark } from '../../domain/bookmark'
import type { BookmarkRepository } from '../BookmarkRepository'

export class FirestoreBookmarkRepository implements BookmarkRepository {
  private readonly db: Firestore

  constructor(db: Firestore) {
    this.db = db
  }

  private col(uid: string) {
    return collection(this.db, 'users', uid, 'bookmarks')
  }

  async list(uid: string): Promise<Bookmark[]> {
    const snap = await getDocs(this.col(uid))
    return snap.docs.map((d) => {
      const data = d.data() as { memo?: string; createdAt?: Timestamp }
      return { confId: d.id, memo: data.memo ?? '', createdAt: data.createdAt?.toDate() ?? null }
    })
  }

  async add(uid: string, confId: string): Promise<Bookmark> {
    await setDoc(doc(this.col(uid), confId), { memo: '', createdAt: serverTimestamp() })
    return { confId, memo: '', createdAt: new Date() }
  }

  async remove(uid: string, confId: string): Promise<void> {
    await deleteDoc(doc(this.col(uid), confId))
  }

  async updateMemo(uid: string, confId: string, memo: string): Promise<void> {
    await updateDoc(doc(this.col(uid), confId), { memo })
  }
}
