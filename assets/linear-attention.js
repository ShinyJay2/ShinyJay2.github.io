// Static block diagrams for the Linear Attention post. Animated figures live in fig-la-*.js.
export const phi = x => x > 0 ? x + 1 : Math.exp(x);
export const softmax = xs => { const m = Math.max(...xs), e = xs.map(x => Math.exp(x - m)), s = e.reduce((a,b)=>a+b,0); return e.map(x=>x/s); };
export const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
const fmt = x => Number(x).toLocaleString('en-US',{maximumFractionDigits:3});
const num = x => String(Number(Number(x).toFixed(3)));
const tex = (s,display=false) => globalThis.katex.renderToString(s,{displayMode:display,throwOnError:true,output:'htmlAndMathml'});
const formula = s => `<div class="la-formula">${tex(s,true)}</div>`;
const mathLabel = (x,y,s,w=230,h=42) => `<foreignObject x="${x}" y="${y}" width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" class="la-svg-math">${tex(s)}</div></foreignObject>`;
const svg = (inner,label,w=560,h=210) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${inner}</svg>`;
const text = (x,y,t,cls='') => `<text x="${x}" y="${y}" class="${cls}">${t}</text>`;
function blocks(el){
 const sz={L:96,D:32,'1':10};
 const spec=JSON.parse(el.dataset.spec);
 el.innerHTML=spec.map(row=>{
  if(row.length===1&&typeof row[0]==='string'&&row[0].startsWith('#'))return '<p class="la-bcap">'+row[0].slice(1)+'</p>';
  return '<div class="la-brow">'+row.map(it=>typeof it==='string'?'<span class="la-bop">'+tex(it)+'</span>':'<span class="la-bitem"><span class="la-blabel">'+tex(it.t)+'</span><span class="la-bmat la-k'+(it.k||1)+'" style="width:'+(sz[it.c]??32)+'px;height:'+(sz[it.r]??32)+'px"></span><span class="la-bshape">'+tex(it.r+'\\times '+it.c)+'</span></span>').join('')+'</div>';
 }).join('');
}
const widgets={blocks};
function init(){document.querySelectorAll('[data-la]').forEach(el=>{const render=widgets[el.dataset.la];if(render)render(el);});}
if(typeof document!=='undefined'){if(globalThis.katex)init();else window.addEventListener('load',init,{once:true});}
