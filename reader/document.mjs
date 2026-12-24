// The shape of the annotations document: one book, and every reader's marks in it.
//
//   book   { title, author, pages }
//   marks  { [id]: {
//     start    { page, offset }  where the passage begins
//     end      { page, offset }  where it ends, which may be on a later page
//     quote    the passage itself
//     ink      saved | sage | blue | rose | line | line-red | line-purple
//     note     the reader's comment
//     by       who marked it
//     created  when, in milliseconds since 1970
//   } }
//
// A page is the page number printed in the reader, and an offset counts the
// characters of that page's text. The pagination never changes, so a mark made
// at one type size or on one device lands on the same words everywhere; the
// quote lets a reader confirm that it does.
//
// Marks are keyed by id, not listed, so marks made on two devices while apart
// are both kept, and each is placed by where it sits in the book. A note is
// Automerge text, so two edits to it merge. The quote, ink and name are whole
// values: the last one set wins.
import { ImmutableString, updateText } from '@automerge/automerge/slim'

/** A mark as the document stores it, from the reader's `{ start: [page, offset], end, quote, ink, note }`. */
export function stored({ start, end, quote, ink, note, by, created }) {
  const mark = {
    start: { page: start[0], offset: start[1] },
    end: { page: end[0], offset: end[1] },
    quote: new ImmutableString(quote),
    ink: new ImmutableString(ink),
    note: note || '',
  }
  if (by) mark.by = new ImmutableString(by)
  if (created) mark.created = created
  return mark
}

/** A stored mark as the reader uses it, or nothing if it is not a whole mark. */
export function plain(mark) {
  const { start, end, quote, ink, note, by, created } = mark ?? {}
  const places = [start?.page, start?.offset, end?.page, end?.offset]
  if (!places.every(Number.isInteger) || quote == null || ink == null) return
  return {
    start: [start.page, start.offset],
    end: [end.page, end.offset],
    quote: String(quote),
    ink: String(ink),
    note: typeof note === 'string' ? note : '',
    ...(by != null && { by: String(by) }),
    ...(Number.isFinite(created) && { created }),
  }
}

/** Every whole mark in the document, by id. */
export function plainMarks(doc) {
  const marks = {}
  for (const [id, mark] of Object.entries(doc?.marks ?? {})) {
    const item = plain(mark)
    if (item) marks[id] = item
  }
  return marks
}

/** Inside a change: add a mark, or set the ink and note of one that exists. */
export function put(doc, id, item) {
  const mark = doc.marks[id]
  if (!mark) {
    doc.marks[id] = stored(item)
    return
  }
  const note = item.note || ''
  if (String(mark.ink) !== item.ink) mark.ink = new ImmutableString(item.ink)
  if (typeof mark.note !== 'string') mark.note = note
  else if (mark.note !== note) updateText(doc, ['marks', id, 'note'], note)
}
