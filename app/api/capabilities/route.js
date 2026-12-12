import { getCapabilities } from '../../../lib/rsvp-api.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() { return getCapabilities(); }
