import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getSignupProblem, readSignupEvent } from '../../src/utils/whatsappSignup.ts'

const META = 'https://www.facebook.com'
const finish = (event: string, data: object) => readSignupEvent(META, JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event, data }))

test('a Coexistence signup is complete without a phone number ID', () => {
  const event = finish('FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING', { waba_id: '100000000000001' })
  assert.deepEqual(event, { kind: 'finished', result: { businessAccountId: '100000000000001', phoneNumberId: undefined, coexistence: true } })
  assert.ok(event?.kind === 'finished')
  assert.equal(getSignupProblem(event.result, true), null)
})

test('an ordinary signup needs both IDs, and is not mistaken for Coexistence', () => {
  const full = finish('FINISH', { waba_id: '100000000000001', phone_number_id: '200000000000001' })
  assert.ok(full?.kind === 'finished')
  assert.equal(getSignupProblem(full.result, false), null)
  assert.match(getSignupProblem(full.result, true)!, /did not link/)
  const noNumber = finish('FINISH_ONLY_WABA', { waba_id: '100000000000001' })
  assert.ok(noNumber?.kind === 'finished')
  assert.match(getSignupProblem(noNumber.result, false)!, /which number/)
  assert.match(getSignupProblem(null, true)!, /which number/)
})

test('messages of other sites and other messages are ignored', () => {
  const data = { type: 'WA_EMBEDDED_SIGNUP', event: 'FINISH', data: {} }
  for (const origin of ['https://evilfacebook.com', 'https://facebook.com.evil.test', 'http://www.facebook.com', 'null']) assert.equal(readSignupEvent(origin, data), null)
  assert.equal(readSignupEvent(META, 'not json'), null)
  assert.equal(readSignupEvent(META, { type: 'other' }), null)
  assert.deepEqual(readSignupEvent(META, { type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL' }), { kind: 'cancelled' })
})
