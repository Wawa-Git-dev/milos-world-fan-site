// any other /api/* path: JSON 404 instead of the site's HTML page
import { json } from '../../edge/http';

export const onRequest: PagesFunction = () => json({ error: 'Not found' }, 404);
