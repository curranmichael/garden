import assert from 'node:assert/strict';
import test from 'node:test';
import { combineShelves, fetchShelf } from '../lib/goodreads.ts';

const item = String.raw`<div class=\"gr_custom_each_container_42\">
  <a href=\"https://www.goodreads.com/review/show/999\"><img alt=\"Man\'s Search &amp; Meaning\" border=\"0\" src=\"https://i.gr-assets.com/images/books/123l/17._SY75_.jpg\" /><\/a>
  by <a href=\"https://www.goodreads.com/author/show/10.Frankl\">Viktor  E. Frankl<\/a>
<\/div>`;

function widget(shelf, content) {
  return `var widget_code = '<a href="/review/list/1?shelf=${shelf}&amp;utm_medium=api">Books</a>${content}'
    var widget_div = document.getElementById('gr_custom_widget_42')`;
}

test('distinct widgets, full covers, book links and one entry per book by surname', async (t) => {
  const ids = new Set();
  t.mock.method(globalThis, 'fetch', async (url) => {
    const query = new URL(url).searchParams;
    ids.add(query.get('widget_id'));
    const shelf = query.get('shelf');
    const other = item.replace('17._SY75_', '18._SX98_').replace('Viktor  E. Frankl', 'Josef Albers');
    return new Response(widget(shelf, shelf === 'read' ? item + other : item));
  });
  const current = await fetchShelf('currently-reading');
  const books = combineShelves(current, await fetchShelf('read'));
  assert.equal(ids.size, 2);
  assert.deepEqual(books.map((book) => book.id), ['18', '17']);
  assert.deepEqual(books[1], {
    id: '17',
    title: "Man's Search & Meaning",
    author: 'Viktor E. Frankl',
    imgUrl: 'https://i.gr-assets.com/images/books/123l/17.jpg',
    bookUrl: 'https://www.goodreads.com/book/show/17',
    shelf: 'currently-reading',
  });
});

test('reject bad responses before caching, but allow an empty currently-reading shelf', async (t) => {
  let response;
  t.mock.method(globalThis, 'fetch', async () => response);
  for (const body of [
    '<html>Sign in</html>',
    widget('read', item),
    widget('currently-reading', item.replace('img', 'broken')),
  ]) {
    response = new Response(body);
    await assert.rejects(fetchShelf('currently-reading'));
  }
  response = new Response('', { status: 503 });
  await assert.rejects(fetchShelf('read'));
  response = new Response(widget('currently-reading', ''));
  assert.deepEqual(await fetchShelf('currently-reading'), []);
});
