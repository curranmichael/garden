// Creates the annotations document from the marks saved in the book and hands
// it to the sync server. Run once for a document; a server that already has it
// is left as it is.
//
//   SYNC_KEY=… node scripts/seed-annotations.mjs --document automerge:… --server wss://… --reader Curran
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import * as Automerge from '@automerge/automerge'
import { Repo, parseAutomergeUrl } from '@automerge/automerge-repo'
import { ServerConnection } from '../reader/connection.mjs'
import { plainMarks, stored } from '../reader/document.mjs'

const BOOK = fileURLToPath(new URL('../public/read/592b56ff4da8.html', import.meta.url))

/** The book's title, author and page count, and the marks saved in the file. */
export async function readBook(path = BOOK) {
  const html = await readFile(path, 'utf8')
  const [title, author] = html.match(/<title>([^<]*)<\/title>/)[1].split(' · ')
  const saved = html.match(/<script id="book-marks" type="application\/json">(.*?)<\/script>/s)[1]
  return {
    book: { title, author, pages: html.match(/<section id="p\d+"/g).length },
    marks: JSON.parse(saved).marks,
  }
}

/** A repo with no storage of its own, once it has reached the server. */
async function connect(server, key) {
  const refused = () => {
    console.error('The server refused the key.')
    process.exit(1)
  }
  const connection = new ServerConnection(server, key, refused)
  const repo = new Repo({ network: [connection] })
  // A sleeping server takes a few seconds to wake. Asked before it answers, the
  // repo would report the document missing, the same as a server without it.
  await new Promise((resolve, reject) => {
    const late = setTimeout(() => reject(new Error('Could not reach ' + server)), 60_000)
    connection.once('peer-candidate', () => resolve(clearTimeout(late)))
  })
  return repo
}

/** The server's copy of the document, or nothing if it has none. */
export async function fetchDocument({ document, server, key }) {
  const repo = await connect(server, key)
  try {
    const handle = await repo.find(document, { allowableStates: ['ready', 'unavailable'] })
    return handle.isReady() ? handle.doc() : undefined
  } finally {
    await repo.shutdown()
  }
}

export async function seed({ document, server, key, reader, path }) {
  const existing = await fetchDocument({ document, server, key })
  if (existing) return { created: false, doc: existing }

  const { book, marks } = await readBook(path)
  const doc = Automerge.change(Automerge.init(), { message: 'Seed from the annotated book' }, doc => {
    doc.book = {
      title: new Automerge.ImmutableString(book.title),
      author: new Automerge.ImmutableString(book.author),
      pages: book.pages,
    }
    doc.marks = {}
    for (const mark of marks) doc.marks[randomUUID()] = stored({ ink: 'saved', ...mark, by: reader })
  })

  const repo = await connect(server, key)
  repo.import(Automerge.save(doc), { docId: parseAutomergeUrl(document).documentId })
  try {
    // Done when a repo that has never seen the document gets the same one back.
    const heads = Automerge.getHeads(doc).join()
    for (let attempt = 0; attempt < 30; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 500))
      const served = await fetchDocument({ document, server, key })
      if (served && Automerge.getHeads(served).join() === heads) return { created: true, doc: served }
    }
    throw new Error('The server did not take the document')
  } finally {
    await repo.shutdown()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: { document: { type: 'string' }, server: { type: 'string' }, reader: { type: 'string' }, book: { type: 'string' } },
  })
  const key = process.env.SYNC_KEY
  if (!values.document || !values.server || !key) {
    console.error('Usage: SYNC_KEY=… node scripts/seed-annotations.mjs --document automerge:… --server wss://… [--reader Name] [--book file.html]')
    process.exit(1)
  }
  const { created, doc } = await seed({ ...values, key, path: values.book })
  const marks = Object.values(plainMarks(doc))
  console.log(created ? 'Seeded' : 'Already there, left as it is:', values.document)
  console.log(`${doc.book.title} · ${doc.book.author} · ${doc.book.pages} pages`)
  console.log(`${marks.length} marks, ${marks.filter(mark => mark.note).length} with notes`)
  process.exit(0)
}
