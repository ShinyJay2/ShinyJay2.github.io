// Pure 4-bit quantization math used by fig-lora.js.
/* Self-contained quantization illustrations. Load with <script type="module">. */
export const NF4 = Object.freeze([-1,-.6961928,-.52507305,-.39491749,-.28444138,-.18477343,-.09105004,0,.0795803,.1609302,.2461123,.33791524,.44070983,.562617,.72295684,1]);
export const UNIFORM = Object.freeze(Array.from({length:15},(_,i)=>(i-7)/7));
export function nearestIndex(value, levels=NF4) {
  return levels.reduce((best,v,i)=>Math.abs(value-v)<Math.abs(value-levels[best])?i:best,0);
}
export function quantize(weight, scale=1, mode='nf4') {
  if (!Number.isFinite(weight)||!Number.isFinite(scale)||scale<0) throw new RangeError('Expected a finite weight and a nonnegative scale');
  const normalized=scale===0?0:Math.max(-1,Math.min(1,weight/scale));
  const levels=mode==='uniform'?UNIFORM:NF4, index=nearestIndex(normalized,levels);
  const code=mode==='uniform'?index-7:index, representative=levels[index], reconstructed=representative*scale;
  return {normalized,index,code,bits:(code&15).toString(2).padStart(4,'0'),representative,reconstructed,error:reconstructed-weight};
}
export const SMALL_WEIGHTS=Object.freeze([.12,-.80,-.31,.49,-.14,.26,-.08,.17,.31,-.22,.06,-.11,.19,-.27,.15,4.17]);
export function blockQuantize(weights, blockSize) {
  if(!Number.isInteger(blockSize)||blockSize<1) throw new RangeError('Positive integer block size required');
  return weights.map((w,i)=>{const start=Math.floor(i/blockSize)*blockSize,scale=Math.max(...weights.slice(start,start+blockSize).map(Math.abs));return {...quantize(w,scale),scale};});
}
export function memoryBits(billions=7,blockSize=64) {
  const n=billions*1e9, codes=4, fp32=32/blockSize, double=8/blockSize+32/(blockSize*256);
  return {n,codes,fp32,double,baseGB:n*16/8/1e9,singleGB:n*(codes+fp32)/8/1e9,doubleGB:n*(codes+double)/8/1e9};
}
