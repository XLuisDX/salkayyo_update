import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import { Category, CategoryCreateData } from '@/types'
import { mapCategoryData } from '@/lib/catalog-data'
import { refreshStoreCatalog } from '@/services/catalog-cache'

/**
 * Direct Firestore access for the admin panel. The public store reads
 * categories through the server instead (see services/catalog.api.ts).
 */

const COLLECTION_NAME = 'categories'

export class CategoriesService {
  static async getAll(): Promise<Category[]> {
    const q = query(collection(db, COLLECTION_NAME), orderBy('name', 'asc'))
    const snapshot = await getDocs(q)

    return snapshot.docs.map((docSnap) => mapCategoryData(docSnap.id, docSnap.data()))
  }

  static async create(data: CategoryCreateData, id?: string): Promise<Category> {
    const docRef = id ? doc(db, COLLECTION_NAME, id) : doc(collection(db, COLLECTION_NAME))
    await setDoc(docRef, {
      ...data,
      createdAt: serverTimestamp(),
    })
    await refreshStoreCatalog()

    return {
      id: docRef.id,
      ...data,
      createdAt: new Date(),
    }
  }

  static async update(id: string, data: Partial<CategoryCreateData>): Promise<void> {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      ...data,
      updatedAt: serverTimestamp(),
    })
    await refreshStoreCatalog()
  }

  static async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, COLLECTION_NAME, id))
    await refreshStoreCatalog()
  }
}
