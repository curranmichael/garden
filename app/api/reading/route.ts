import { unstable_cache } from 'next/cache';
import { combineShelves, fetchShelf, type Book } from '@/lib/goodreads';
import snapshot from '@/lib/goodreads-snapshot.json';

// Cache parsed shelves independently. A failed refresh keeps the last good data.
const cachedShelf = unstable_cache(fetchShelf, ['goodreads-widget'], { revalidate: 3600 });

export async function GET() {
  const fallback: string[] = [];
  async function load(shelf: Book['shelf']) {
    try {
      return await cachedShelf(shelf);
    } catch (error) {
      // No cached copy yet, e.g. the first request during a Goodreads outage.
      console.error(`Using Goodreads snapshot for ${shelf}`, error);
      fallback.push(shelf);
      return snapshot[shelf];
    }
  }

  const [current, read] = await Promise.all([load('currently-reading'), load('read')]);
  return Response.json(combineShelves(current, read), {
    headers: fallback.length ? { 'X-Reading-Fallback': fallback.join(', ') } : {},
  });
}
