import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { initializeApp, deleteApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, doc, setDoc, updateDoc, getDoc, collection, query, where, getDocs, orderBy, limit, getCountFromServer } from 'firebase/firestore'
import { getStorage, connectStorageEmulator, ref, uploadBytes, deleteObject } from 'firebase/storage'
import { initializeApp as initializeAdmin, deleteApp as deleteAdmin } from 'firebase-admin/app'
import { getAuth as getAdminAuth } from 'firebase-admin/auth'
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore'

test('profile roles, order fulfillment, and catalog images obey Firebase rules', async t => {
  const projectId = process.env.GCLOUD_PROJECT
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST
  const storageHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? process.env.STORAGE_EMULATOR_HOST?.replace(/^https?:\/\//, '')
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST
  assert.ok(projectId?.startsWith('demo-') && firestoreHost && authHost && storageHost,
    'Run with the Auth, Firestore and Storage emulators and a demo project')

  const app = initializeAdmin({ projectId })
  const adminDb = getAdminFirestore(app)
  const adminAuth = getAdminAuth(app)
  const suffix = randomUUID()
  const apps = []
  t.after(async () => {
    await Promise.all(apps.map(deleteApp))
    await deleteAdmin(app)
  })

  const [firestoreAddress, firestorePort] = firestoreHost.split(':')
  const [storageAddress, storagePort] = storageHost.split(':')
  const password = 'fixture-password'
  async function client(label) {
    const email = label + '-' + suffix + '@example.test'
    const account = await adminAuth.createUser({ email, password, emailVerified: true })
    const clientApp = initializeApp({ projectId, apiKey: 'fake-key', storageBucket: projectId + '.appspot.com' }, label)
    apps.push(clientApp)
    const auth = getAuth(clientApp)
    const db = getFirestore(clientApp)
    const storage = getStorage(clientApp)
    connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true })
    connectFirestoreEmulator(db, firestoreAddress, Number(firestorePort))
    connectStorageEmulator(storage, storageAddress, Number(storagePort))
    await signInWithEmailAndPassword(auth, email, password)
    return { db, storage, uid: account.uid }
  }

  const buyer = await client('buyer')
  const staff = await client('staff')
  await adminDb.collection('users').doc(staff.uid).set({ role: 'admin' })
  const profile = doc(buyer.db, 'users', buyer.uid)
  await assert.rejects(setDoc(profile, { role: 'admin' }), { code: 'permission-denied' })
  await setDoc(profile, { role: 'user' })
  await updateDoc(profile, { name: 'Buyer' })
  await assert.rejects(updateDoc(profile, { role: 'admin' }), { code: 'permission-denied' })

  const orderId = 'order-' + suffix
  const buyerOrder = doc(buyer.db, 'orders', orderId)
  const staffOrder = doc(staff.db, 'orders', orderId)
  await assert.rejects(setDoc(buyerOrder, { userId: buyer.uid, status: 'pending' }), { code: 'permission-denied' })
  await adminDb.collection('orders').doc(orderId).set({ userId: buyer.uid, status: 'pending', total: 42, paymentMethod: 'whatsapp' })
  assert.equal((await getDoc(buyerOrder)).exists(), true)
  await assert.rejects(updateDoc(buyerOrder, { status: 'paid' }), { code: 'permission-denied' })
  await assert.rejects(updateDoc(staffOrder, { status: 'shipped' }), { code: 'permission-denied' })
  await assert.rejects(updateDoc(staffOrder, { status: 'paid', total: 1 }), { code: 'permission-denied' })
  await updateDoc(staffOrder, { status: 'paid' })
  await assert.rejects(updateDoc(staffOrder, { status: 'cancelled' }), { code: 'permission-denied' })
  await assert.rejects(updateDoc(staffOrder, { status: 'shipped', total: 1 }), { code: 'permission-denied' })
  await updateDoc(staffOrder, { status: 'shipped' })
  await updateDoc(staffOrder, { status: 'delivered' })

  // Reviews: public when visible, hidden ones only for admins, never written by clients.
  const productId = 'product-' + suffix
  const visible = { productId, userId: buyer.uid, authorName: 'B.', rating: 5, comment: '', hidden: false, createdAt: new Date() }
  await adminDb.collection('reviews').doc(productId + '_visible').set(visible)
  await adminDb.collection('reviews').doc(productId + '_hidden').set({ ...visible, hidden: true })
  assert.equal((await getDoc(doc(buyer.db, 'reviews', productId + '_visible'))).exists(), true)
  await assert.rejects(getDoc(doc(buyer.db, 'reviews', productId + '_hidden')), { code: 'permission-denied' })
  assert.equal((await getDoc(doc(staff.db, 'reviews', productId + '_hidden'))).exists(), true)
  const listed = await getDocs(query(collection(buyer.db, 'reviews'),
    where('productId', '==', productId), where('hidden', '==', false)))
  assert.equal(listed.size, 1)
  // The star breakdown on the product page: count queries filtered by rating.
  const fives = await getCountFromServer(query(collection(buyer.db, 'reviews'),
    where('productId', '==', productId), where('hidden', '==', false), where('rating', '==', 5)))
  assert.equal(fives.data().count, 1)
  // The admin page lists every review, hidden ones included; customers cannot.
  const everything = await getDocs(query(collection(staff.db, 'reviews'), orderBy('createdAt', 'desc'), limit(50)))
  assert.ok(everything.size >= 2)
  await assert.rejects(getDocs(query(collection(buyer.db, 'reviews'), limit(50))), { code: 'permission-denied' })
  // Signed-out visitors read visible reviews too.
  const visitorApp = initializeApp({ projectId, apiKey: 'fake-key' }, 'visitor')
  apps.push(visitorApp)
  const visitorDb = getFirestore(visitorApp)
  connectFirestoreEmulator(visitorDb, firestoreAddress, Number(firestorePort))
  const publicList = await getDocs(query(collection(visitorDb, 'reviews'),
    where('productId', '==', productId), where('hidden', '==', false)))
  assert.equal(publicList.size, 1)
  await assert.rejects(getDoc(doc(visitorDb, 'reviews', productId + '_hidden')), { code: 'permission-denied' })

  // Delivery prices: anyone reads them (the checkout needs them), nobody writes them from the browser.
  await adminDb.collection('settings').doc('delivery').set({ municipalities: { palmira: { enabled: true, priceCents: 500 } } })
  await adminDb.collection('settings').doc('homeContent').set({ texts: {} })
  assert.equal((await getDoc(doc(visitorDb, 'settings', 'delivery'))).data().municipalities.palmira.priceCents, 500)
  await assert.rejects(getDoc(doc(visitorDb, 'settings', 'homeContent')), { code: 'permission-denied' })
  await assert.rejects(setDoc(doc(buyer.db, 'settings', 'delivery'), { municipalities: {} }), { code: 'permission-denied' })
  await assert.rejects(setDoc(doc(staff.db, 'settings', 'delivery'), { municipalities: {} }), { code: 'permission-denied' })
  await assert.rejects(setDoc(doc(buyer.db, 'reviews', productId + '_' + buyer.uid), visible), { code: 'permission-denied' })
  await assert.rejects(updateDoc(doc(staff.db, 'reviews', productId + '_visible'), { hidden: true }), { code: 'permission-denied' })

  const path = 'products/' + suffix + '/test.png'
  const metadata = { contentType: 'image/png' }
  const bytes = new Uint8Array([137, 80, 78, 71])
  await assert.rejects(uploadBytes(ref(buyer.storage, path), bytes, metadata), { code: 'storage/unauthorized' })
  await uploadBytes(ref(staff.storage, path), bytes, metadata)
  await deleteObject(ref(staff.storage, path))
})
