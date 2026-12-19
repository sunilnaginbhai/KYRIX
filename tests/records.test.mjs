import test from 'node:test'
import assert from 'node:assert/strict'
import { RecordStream } from '../backend/src/records.js'

test('every chunk boundary preserves nested objects, escapes and quoted braces', () => {
  const items = [{ title: 'Read "BFS" and }', meta: { path: 'a\\b' } }, { done: true }]
  for (const input of [JSON.stringify(items), items.map(item => JSON.stringify(item)).join('\n')]) {
    for (let split = 0; split <= input.length; split++) {
      const stream = new RecordStream()
      const records = [...stream.read(input.slice(0, split)), ...stream.read(input.slice(split))]
      stream.finish()
      assert.deepEqual(records, items, 'split at ' + split)
    }
  }
})

test('an incomplete last item is never emitted', () => {
  const stream = new RecordStream()
  assert.deepEqual([...stream.read('{"ok":true}{"partial":"')], [{ ok: true }])
  assert.throws(() => stream.finish(), /Incomplete generated record/)
})
