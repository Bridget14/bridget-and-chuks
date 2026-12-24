import {verifyGift} from '../../../../lib/gift-payments.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request){return verifyGift(request);}
