// GET /api/snapshot: channel stats, newest uploads and data status
import { guarded, json } from '../../edge/http';
import { load, snapshot } from '../../edge/data';

export const onRequest = guarded(async (ctx) => json(snapshot(await load(ctx))));
