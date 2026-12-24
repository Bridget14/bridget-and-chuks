import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGift,paymentConfig,verifyGift,initializeGift} from '../lib/gift-payments.mjs';
const env={PAYSTACK_MODE:'test',PAYSTACK_SECRET_KEY:'restricted-test-placeholder',SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_placeholder'};
const reference='bc-test-00000000-0000-0000-0000-000000000000';
test('amount validation rejects malformed, fractional kobo, excess and invalid gifts',()=>{const gift={name:'Guest',email:'guest@example.com',gift:0,amount:'100.25'};assert.equal(validateGift(gift).amount_kobo,10025);for(const amount of ['99','1e5','-100','100.001','5000001'])assert.equal(validateGift({...gift,amount}),null);assert.equal(validateGift({...gift,gift:6}),null);assert.equal(paymentConfig({...env,PAYSTACK_MODE:'live'}),null);});
test('cross-origin initialization never contacts provider or storage',async()=>{const r=await initializeGift(new Request('https://wedding.example/api/gifts/initialize/',{method:'POST',headers:{origin:'https://other.example'}}),{env,fetcher:()=>{throw Error('must not fetch')}});assert.equal(r.status,403)});
test('verification rejects wrong amount, currency, mode and reference without saving success',async()=>{for(const change of [{amount:20000},{currency:'USD'},{domain:'live'},{reference:'other'}]){let patches=0;const fetcher=async(url,options)=>{if(url.includes('api.paystack.co'))return Response.json({status:true,data:{reference,amount:10000,currency:'NGN',domain:'test',status:'success',...change}});if(options.method==='PATCH')patches++;return Response.json([{reference,amount_kobo:10000,mode:'test'}]);};const r=await verifyGift(new Request('https://wedding.example/api/gifts/verify/?reference='+reference),{env,fetcher});assert.equal(r.status,409);assert.equal(patches,0);}});
test('confirmed payment updates one existing reference and exposes no donor data',async()=>{let patches=0;const fetcher=async(url,options)=>{if(url.includes('api.paystack.co'))return Response.json({status:true,data:{reference,amount:10000,currency:'NGN',domain:'test',status:'success'}});if(options.method==='PATCH'){patches++;return new Response(null,{status:204});}return Response.json([{reference,amount_kobo:10000,mode:'test'}]);};const r=await verifyGift(new Request('https://wedding.example/api/gifts/verify/?reference='+reference),{env,fetcher});assert.deepEqual(await r.json(),{status:'success',mode:'test',amount:100});assert.equal(patches,1);});
test('failed storage never reports a payment as confirmed',async()=>{const r=await verifyGift(new Request('https://wedding.example/api/gifts/verify/?reference='+reference),{env,fetcher:async()=>new Response(null,{status:500})});assert.equal(r.status,502);});

test('signed webhook validates timestamp and raw payload; forged and stale deliveries fail',async()=>{
 const {validSignature}=await import('../lib/gift-payments.mjs');const {createHmac}=await import('node:crypto');
 const raw=Buffer.from('{"event":"charge.success"}'),secret='whsec_test_placeholder',now=1800000000;
 const hex=createHmac('sha512',secret).update(now+'.').update(raw).digest('hex');const header=`t=${now},v1=whk_test:${hex}`;
 assert.equal(validSignature(raw,header,secret,now),true);
 assert.equal(validSignature(Buffer.from('{}'),header,secret,now),false);
 assert.equal(validSignature(raw,header,secret,now+301),false);
 assert.equal(validSignature(raw,header,'whsec_other',now),false);
});
test('live checkout stays disabled until all explicit live safeguards are configured',()=>{
 const live={...env,PAYSTACK_MODE:'live',PAYSTACK_LIVE_SECRET_KEY:'live-placeholder'};
 assert.equal(paymentConfig(live),null);
 assert.equal(paymentConfig({...live,PAYSTACK_LIVE_WEBHOOK_SECRET:'whsec_placeholder'}),null);
 assert.equal(paymentConfig({...live,PAYSTACK_LIVE_WEBHOOK_SECRET:'whsec_placeholder',PAYSTACK_LIVE_ENABLED:'true'}).mode,'live');
});
