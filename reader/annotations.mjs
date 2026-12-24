// Keeps this device's copy of the annotations document in IndexedDB and syncs
// it with every other device that holds the key. Edits are made to the local
// copy first, so they work offline and reach the others on reconnecting.
import { Repo, initializeWasm } from '@automerge/automerge-repo/slim'
import { BroadcastChannelNetworkAdapter } from '@automerge/automerge-repo-network-broadcastchannel'
import { IndexedDBStorageAdapter } from '@automerge/automerge-repo-storage-indexeddb'
import { ServerConnection } from './connection.mjs'
import { plainMarks, put } from './document.mjs'

const NAME = 'ratzinger-annotations'

/**
 * Opens the annotations once this device has them, from its own storage or
 * from the server. `onChange` runs after every edit, made here or elsewhere.
 * `onStatus` says how the server stands: online, offline, or refused when it
 * does not know this device's key.
 */
export async function open({ document, server, key, onChange, onStatus }) {
  await initializeWasm(new URL('automerge.wasm', import.meta.url).href)

  let refused = false
  const connection = new ServerConnection(server, key, () => {
    refused = true
    onStatus('refused')
  })
  connection.on('peer-candidate', () => onStatus('online'))
  connection.on('peer-disconnected', () => refused || onStatus('offline'))
  // A socket can outlive its network without closing. Closing it starts the retries.
  addEventListener('offline', () => connection.socket?.close())

  const repo = new Repo({
    storage: new IndexedDBStorageAdapter(NAME),
    // Tabs in this browser share edits directly, with or without the server.
    network: [connection, new BroadcastChannelNetworkAdapter({ channelName: NAME })],
  })
  const handle = await repo.find(document, { allowableStates: ['ready', 'unavailable'] })
  // A device opened for the first time while offline waits here for the server.
  while (!handle.isReady()) await new Promise(resolve => handle.once('heads-changed', resolve))
  if (!handle.doc().marks) throw new Error('Not an annotations document')

  handle.on('change', () => onChange())
  // Left alone, storage trails an edit by a moment, and a page closed in that
  // moment would lose it. Each edit made here is written as it is made.
  const edit = change => {
    handle.change(change)
    repo.flush().catch(error => console.warn('Annotations could not be saved in this browser.', error))
  }

  return {
    /** Every mark, by id, as `{ start: [page, offset], end, quote, ink, note, by, created }`. */
    marks: () => plainMarks(handle.doc()),
    /** Adds a mark, or sets the ink and note of one that exists. */
    put: (id, item) => edit(doc => put(doc, id, item)),
    remove: id => edit(doc => { delete doc.marks[id] }),
    /** Resolves once every edit so far is in this device's storage. */
    flush: () => repo.flush(),
  }
}
