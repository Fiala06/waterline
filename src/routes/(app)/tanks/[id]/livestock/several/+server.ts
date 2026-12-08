import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Add several livestock is now Add livestock's "Add another row" (#402): old links and bookmarks land there.
export const GET: RequestHandler = ({ params }) => redirect(308, `/tanks/${params.id}/livestock/new`);
