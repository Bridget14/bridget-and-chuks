import {initializeGift} from '../../../../lib/gift-payments.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request){return initializeGift(request);}
