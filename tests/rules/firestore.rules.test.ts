/**
 * Firestore 보안 규칙 검증 (firestore.rules)
 *
 * 에뮬레이터에 실제 규칙을 적용하고, 같은 요청을
 *   - 비로그인 사용자
 *   - 본인(alice)
 *   - 다른 사용자(bob)
 * 로 각각 보내 허용(assertSucceeds)·거절(assertFails)을 확인한다.
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  collection,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'

let env: RulesTestEnvironment

const anon = () => env.unauthenticatedContext().firestore()
const alice = () => env.authenticatedContext('alice').firestore()
const bob = () => env.authenticatedContext('bob').firestore()

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-conftrack',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})

afterAll(async () => {
  await env?.cleanup()
})

beforeEach(async () => {
  await env.clearFirestore()
  // 규칙을 우회해 기본 데이터를 넣는다 (동기화 스크립트·기존 사용자 데이터 역할)
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'conferences/rss27'), { title: 'RSS', year: 2027, active: true })
    await setDoc(doc(db, 'users/alice'), { displayName: 'Alice' })
    await setDoc(doc(db, 'users/alice/bookmarks/rss27'), { memo: 'grasping', createdAt: Timestamp.now() })
  })
})

describe('conferences: 로그인 사용자 읽기 전용', () => {
  it('비로그인 사용자는 읽을 수 없다', async () => {
    await assertFails(getDoc(doc(anon(), 'conferences/rss27')))
    await assertFails(getDocs(collection(anon(), 'conferences')))
  })

  it('로그인 사용자는 읽을 수 있다', async () => {
    await assertSucceeds(getDoc(doc(alice(), 'conferences/rss27')))
    await assertSucceeds(getDocs(collection(bob(), 'conferences')))
  })

  it('로그인 사용자도 쓸 수 없다 (생성·수정·삭제)', async () => {
    await assertFails(setDoc(doc(alice(), 'conferences/fake27'), { title: 'Fake' }))
    await assertFails(updateDoc(doc(alice(), 'conferences/rss27'), { title: 'Hacked' }))
    await assertFails(deleteDoc(doc(alice(), 'conferences/rss27')))
  })
})

describe('users/{uid}: 본인만', () => {
  it('본인은 읽고 쓸 수 있다', async () => {
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')))
    await assertSucceeds(setDoc(doc(alice(), 'users/alice'), { displayName: 'Alice K' }))
  })

  it('다른 사용자는 읽을 수도, 쓸 수도 없다', async () => {
    await assertFails(getDoc(doc(bob(), 'users/alice')))
    await assertFails(setDoc(doc(bob(), 'users/alice'), { displayName: 'Bob was here' }))
  })

  it('비로그인 사용자는 접근할 수 없다', async () => {
    await assertFails(getDoc(doc(anon(), 'users/alice')))
  })
})

describe('users/{uid}/bookmarks: 본인만 + 데이터 규칙', () => {
  const newBookmark = { memo: '', createdAt: serverTimestamp() }

  it('본인은 존재하는 학회를 즐겨찾기할 수 있다', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'conferences/icml27'), { title: 'ICML' }))
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/bookmarks/icml27'), newBookmark))
  })

  it('존재하지 않는 학회는 즐겨찾기할 수 없다', async () => {
    await assertFails(setDoc(doc(alice(), 'users/alice/bookmarks/nope99'), newBookmark))
  })

  it('정해진 필드(memo, createdAt) 외에는 쓸 수 없다', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'conferences/icml27'), { title: 'ICML' }))
    await assertFails(setDoc(doc(alice(), 'users/alice/bookmarks/icml27'), { ...newBookmark, admin: true }))
  })

  it('생성 시각은 서버 시각이어야 한다 (임의 시각 거절)', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'conferences/icml27'), { title: 'ICML' }))
    await assertFails(
      setDoc(doc(alice(), 'users/alice/bookmarks/icml27'), { memo: '', createdAt: Timestamp.fromDate(new Date('2020-01-01')) }),
    )
  })

  it('본인은 메모를 수정할 수 있다 (200자까지)', async () => {
    await assertSucceeds(updateDoc(doc(alice(), 'users/alice/bookmarks/rss27'), { memo: 'a'.repeat(200) }))
  })

  it('메모가 200자를 넘거나 문자열이 아니면 거절', async () => {
    await assertFails(updateDoc(doc(alice(), 'users/alice/bookmarks/rss27'), { memo: 'a'.repeat(201) }))
    await assertFails(updateDoc(doc(alice(), 'users/alice/bookmarks/rss27'), { memo: 42 }))
  })

  it('수정할 때 생성 시각은 바꿀 수 없다', async () => {
    await assertFails(updateDoc(doc(alice(), 'users/alice/bookmarks/rss27'), { createdAt: serverTimestamp() }))
  })

  it('본인은 즐겨찾기를 삭제할 수 있다', async () => {
    await assertSucceeds(deleteDoc(doc(alice(), 'users/alice/bookmarks/rss27')))
  })

  it('다른 사용자(bob)는 alice 의 즐겨찾기를 읽기·수정·삭제·추가할 수 없다 → 기존 데이터 유지', async () => {
    await assertFails(getDoc(doc(bob(), 'users/alice/bookmarks/rss27')))
    await assertFails(getDocs(collection(bob(), 'users/alice/bookmarks')))
    await assertFails(updateDoc(doc(bob(), 'users/alice/bookmarks/rss27'), { memo: 'hacked' }))
    await assertFails(deleteDoc(doc(bob(), 'users/alice/bookmarks/rss27')))
    await assertFails(setDoc(doc(bob(), 'users/alice/bookmarks/rss27'), newBookmark))

    // 거절된 뒤에도 alice 의 원래 메모가 그대로인지 확인
    await env.withSecurityRulesDisabled(async (ctx) => {
      const snap = await getDoc(doc(ctx.firestore(), 'users/alice/bookmarks/rss27'))
      if (snap.data()?.memo !== 'grasping') throw new Error('alice 의 데이터가 바뀌었음')
    })
  })

  it('비로그인 사용자는 읽기·쓰기 모두 거절', async () => {
    await assertFails(getDoc(doc(anon(), 'users/alice/bookmarks/rss27')))
    await assertFails(setDoc(doc(anon(), 'users/alice/bookmarks/rss27'), newBookmark))
  })
})

describe('규칙에 없는 경로: 기본 거절', () => {
  it('정의되지 않은 컬렉션은 로그인해도 읽기·쓰기 불가', async () => {
    await assertFails(getDoc(doc(alice(), 'submissions/x')))
    await assertFails(setDoc(doc(alice(), 'anything/x'), { a: 1 }))
  })
})
