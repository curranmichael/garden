const USER_ID = '170830135';
const WIDGET = `https://www.goodreads.com/review/custom_widget/${USER_ID}`;

interface ShelfEntry {
  id: string;
  title: string;
  author: string;
  imgUrl: string;
}

export interface Book extends ShelfEntry {
  bookUrl: string;
  shelf: 'currently-reading' | 'read';
}

function text(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// Read the escaped markup as text. Never execute the widget's JavaScript.
function parseWidget(script: string, shelf: Book['shelf']): ShelfEntry[] {
  const html = script.replace(/\\(["'\/\\])/g, '$1');
  const [header, ...items] = html.split('class="gr_custom_each_container_');
  if (!header.includes(`?shelf=${shelf}&`) || !html.includes('gr_custom_widget_')) {
    throw new Error('Unexpected Goodreads widget');
  }

  const books: ShelfEntry[] = [];
  for (const item of items) {
    // The link points to a review. The cover filename carries the book ID.
    const cover = item.match(
      /src="(https:\/\/i\.gr-assets\.com\/images\/[^"]+\/(\d+))(?:\._S[XY]\d+_)?\.jpg"/,
    );
    const title = item.match(/<img [^>]*alt="([^"]+)"/)?.[1];
    const author = item.match(/\/author\/show\/[^"]+">([^<]+)</)?.[1];
    if (!cover || !title || !author) continue;
    books.push({
      id: cover[2],
      title: text(title),
      author: text(author),
      imgUrl: `${cover[1]}.jpg`,
    });
  }
  // Finishing the last book can legitimately clear Currently Reading.
  const empty = shelf === 'currently-reading' && !items.length && !html.includes('/review/show/');
  if (!books.length && !empty) {
    throw new Error('Unreadable Goodreads widget');
  }
  return books;
}

export async function fetchShelf(shelf: Book['shelf']): Promise<ShelfEntry[]> {
  // Goodreads can serve the same cached shelf twice without distinct widget IDs.
  const url =
    `${WIDGET}?shelf=${shelf}&widget_id=${USER_ID}_${shelf}` +
    '&num_books=100&sort=date_added&order=d&show_author=1&show_cover=1' +
    '&show_rating=0&show_review=0&show_tags=0&show_title=1';
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (res.status !== 200) throw new Error(`Goodreads returned ${res.status}`);
  return parseWidget(await res.text(), shelf);
}

/** "Ursula K. Le Guin" → "Guin": good enough to shelve by. */
const surname = (author: string) => author.trim().split(/\s+/).at(-1) ?? '';

/** Both shelves together, alphabetical by author surname, then title. */
export function combineShelves(current: ShelfEntry[], read: ShelfEntry[]): Book[] {
  const byId = new Map<string, Book>();
  const shelves = { 'currently-reading': current, read };
  for (const shelf of ['currently-reading', 'read'] as const) {
    for (const book of shelves[shelf]) {
      if (byId.has(book.id)) continue;
      byId.set(book.id, {
        ...book,
        shelf,
        bookUrl: `https://www.goodreads.com/book/show/${book.id}`,
      });
    }
  }
  return [...byId.values()].sort(
    (a, b) =>
      surname(a.author).localeCompare(surname(b.author), 'en', {
        sensitivity: 'base',
      }) ||
      a.author.localeCompare(b.author, 'en') ||
      a.title.localeCompare(b.title, 'en'),
  );
}
