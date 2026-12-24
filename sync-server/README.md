# Annotations sync

Keeps the highlights and notes of the book at `/read/592b56ff4da8.html` in one
Automerge document and syncs it between the devices that hold the key. The
reader works without it: every device keeps its own copy in IndexedDB, edits
that copy first, and catches up when it next reaches this server.

One Node process, one document, one directory of files. The shape of the
document is described in `reader/document.mjs`.

## Settings

| Variable   | Meaning                                                        |
| ---------- | -------------------------------------------------------------- |
| `SYNC_KEY` | The shared secret devices connect with. At least 32 characters. |
| `DOCUMENT` | The one document served, as an `automerge:` URL.                |
| `DATA_DIR` | Where the document is stored. Defaults to `./data`.             |
| `PORT`     | Defaults to `3030`.                                             |

A socket without the key is closed with code 4401. `/health` answers without it.

## On Fly.io

The app is `garden-annotations`: one `shared-cpu-1x` machine in `iad` with a
1 GB volume at `/data`. It stops when no reader is connected and takes about
five seconds to wake for the next one. The account holds other apps, so name
this one in every command.

```bash
fly deploy --ha=false -a garden-annotations     # from this directory
fly logs -a garden-annotations
fly secrets set SYNC_KEY=… -a garden-annotations
```

The key is in `sync-server/.env.local`, which git ignores.

## Devices

A device joins by opening the book once with the key and its reader's name
after the address:

    /read/592b56ff4da8.html#key=<SYNC_KEY>&name=<Reader>

The key is kept in that browser and leaves the address bar. Whatever the
browser had saved on its own is folded into the shared document. To turn every
device away, set a new `SYNC_KEY` and hand out new links; a device without the
new key keeps its copy and says it no longer syncs.

## Seeding and testing

```bash
# Create the document from the marks saved in the book. Leaves an existing one alone.
SYNC_KEY=… node scripts/seed-annotations.mjs --document automerge:… --server wss://… --reader Curran

# Two devices and a late joiner in separate Chrome profiles, against a server of its own.
npm run test:devices

# The same against a running server. Its edits stay in the document, so point
# the server at a throwaway DOCUMENT first.
SYNC_KEY=… node scripts/test-devices.mjs --server wss://… --document automerge:…
```

## Moving it

Run `node server.mjs` on the new host with the same `SYNC_KEY` and `DOCUMENT`,
reachable as `wss://`. Copy `/data` across, or start empty: the first device to
connect gives the server its copy. Point `annotations.server` in the reader at
the new address, check a fresh device gets every mark, then remove the Fly app.
