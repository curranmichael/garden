import { WebSocketClientAdapter } from '@automerge/automerge-repo-network-websocket'

/** What the server closes a socket with when it does not know the device's key. */
export const REFUSED = 4401

/** The socket to the sync server, opened with this device's key. */
export class ServerConnection extends WebSocketClientAdapter {
  #refused = false
  #onRefused

  constructor(server, key, onRefused = () => {}) {
    const url = new URL(server)
    url.searchParams.set('key', key)
    super(url.href)
    this.#onRefused = onRefused
  }

  connect(peerId, peerMetadata) {
    // Asking again would only be refused again.
    if (this.#refused) return
    // The adapter retries by opening a new socket over the last one. Close the
    // one it replaces, and report the server gone if that socket was in use.
    const replaced = this.socket
    if (replaced?.readyState === 1 && this.remotePeerId) {
      this.emit('peer-disconnected', { peerId: this.remotePeerId })
    }
    super.connect(peerId, peerMetadata)
    if (replaced && replaced !== this.socket) {
      // A socket closed before it opened reports an error, which nothing listens for by now.
      replaced.addEventListener('error', () => {})
      replaced.close()
    }
    this.socket.addEventListener('close', event => {
      if (event.code !== REFUSED || this.#refused) return
      this.#refused = true
      this.#onRefused()
    })
  }
}
