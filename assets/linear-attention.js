// Independently implemented teaching widgets. All numbers are synthetic illustrations.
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
const matrix = (rows,cols,x,y,cell=18,focus=-1) => Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>`<rect x="${x+c*cell}" y="${y+r*cell}" width="${cell-2}" height="${cell-2}" rx="2" class="la-cell ${focus<0||r===focus?'la-hot':''}"/>`).join('')).join('');
const control = (label,min,max,value,key,step=1) => `<label>${label}<input type="range" min="${min}" max="${max}" value="${value}" step="${step}" data-key="${key}"></label>`;
const panel = (el,title,controls,body) => {el.innerHTML=`<h3>${title}</h3><div class="la-controls">${controls}</div><div class="la-output">${body}</div>`;};
const output = el => el.querySelector('.la-output');
const hooks = (el,fn) => el.querySelectorAll('input,select,button').forEach(x=>x.addEventListener(x.tagName==='BUTTON'?'click':'input',fn));
const value = (el,key) => Number(el.querySelector(`[data-key="${key}"]`).value);
const notes = s => `<p class="la-caption">${s}</p>`;

function shape(el){
 panel(el,'One row per token',control('Tokens',2,8,3,'L')+control('Numbers per query',2,8,4,'D'), '');
 const draw=()=>{const L=value(el,'L'),D=value(el,'D'); output(el).innerHTML=svg(matrix(L,D,100,35,22,0)+mathLabel(100,0,`D=${D}`)+mathLabel(5,45,`L=${L}`,85)+text(5,87,'rows')+mathLabel(310,45,`Q\\in\\mathbb{R}^{${L}\\times ${D}}`)+text(310,96,`${L*D} numbers`)+text(310,132,'Highlighted: one token’s query'),'Query rows and dimensions',560,230)+notes('Change token count and query width independently. Each row comes from that token’s internal vector through the same learned projection. Shown for one head, without a batch axis.');};hooks(el,draw);draw();
}
function order(el){
 panel(el,'Change the intermediate, not the output shape',control('Sequence length',8,128,32,'L',8)+control('Head width',4,32,8,'D',4)+'<label>Compute first<select data-key="group"><option value="0">Query-key product</option><option value="1">Key-value product</option></select></label>','');
 const draw=()=>{const L=value(el,'L'),D=value(el,'D'),kv=value(el,'group')===1;output(el).innerHTML=formula(kv?'\\phi(Q)\\big[\\phi(K)^\\top V\\big]':'\\big[\\phi(Q)\\phi(K)^\\top\\big]V')+`<p>${tex(`L=${L},\\quad D=${D}`)}</p>`+svg(matrix(kv?4:8,kv?4:8,20,20,18)+text(200,25,'Intermediate shape')+mathLabel(200,30,kv?`${D}\\times ${D}`:`${L}\\times ${L}`)+text(200,90,`${fmt(kv?D*D:L*L)} intermediate entries`)+text(200,120,'Output shape')+mathLabel(310,100,`${L}\\times ${D}`)+text(200,155,`${fmt(kv?2*L*D*D:2*L*L*D)} multiply-accumulates`),'Matrix grouping and intermediate size',560,185)+notes('Both groupings compute the same unnormalized feature-map numerator. This is not an equality with softmax attention. Grid shapes are schematic; counts are exact for these two dense matrix products. Projection and feature-map costs are excluded.');};hooks(el,draw);draw();
}
function feature(el){
 panel(el,'Positive features, even for negative inputs',control('Input coordinate',-4,4,-1,'x',0.1),'');
 const draw=()=>{const x=value(el,'x'),toX=x=>35+(x+4)*57,toY=y=>185-y*31;let pts=[];for(let a=-4;a<=4.001;a+=0.05)pts.push(`${toX(a)},${toY(phi(a))}`); output(el).innerHTML=svg(`<path d="M35 185H510M263 20V190" class="la-axis"/><polyline points="${pts.join(' ')}" class="la-curve"/><circle cx="${toX(x)}" cy="${toY(phi(x))}" r="6" class="la-dot"/>`+mathLabel(25,187,'-4',45)+mathLabel(255,187,'0',35)+mathLabel(485,187,'4',30)+mathLabel(520,168,'x',30)+mathLabel(45,0,'\\phi(x)',100)+mathLabel(300,0,`\\phi(${num(x)})=${num(phi(x))}`),'ELU plus one curve',560,235)+notes(`For ${tex('x\\leq0')}, ${tex('\\phi(x)=e^x')}. For ${tex('x>0')}, ${tex('\\phi(x)=x+1')}. The output is positive for every finite real input in exact arithmetic. The function is applied to each coordinate before queries and keys are compared.`);};hooks(el,draw);draw();
}
function weights(el){
 panel(el,'Exponentiation changes relative weights',control('Largest scaled score',2,7,4,'score',0.1),'');
 const bars=(xs,caption)=>`<div><h4>${caption}</h4>${xs.map((x,i)=>`<div class="la-bar-row"><span>Key ${i+1}</span><div class="la-track"><div class="la-bar" style="width:${x*100}%"></div></div><span>${tex(`${(x*100).toFixed(1)}\\%`)}</span></div>`).join('')}</div>`;
 const draw=()=>{const s=value(el,'score'),xs=[1,2,s],sum=3+s,p=softmax(xs);output(el).innerHTML=`<p>Scaled scores: ${tex(`\\mathbf{s}=[1,2,${num(s)}]`)}</p><div class="la-columns">${bars(xs.map(x=>x/sum),'Positive scores normalized by their sum')}${bars(p,'Softmax')}</div>`+formula(`\\frac{a_3}{a_1}=e^{${num(s)}-1}\\approx ${num(Math.exp(s-1))}`)+notes('Synthetic example isolating exponentiation. The left-hand distribution is not ELU-feature Linear Attention: that method defines different similarity scores. Stronger concentration here does not prove universal superiority on downstream tasks.');};hooks(el,draw);draw();
}
function denominator(el){
 const keys=[[1,2],[3,1],[2,4]],queries=[[1,1],[2,1],[1,3]];
 panel(el,'Sum keys once, reuse the result', '<label>Query<select data-key="q"><option value="0">First query</option><option value="1">Second query</option><option value="2">Third query</option></select></label><label>Calculation<select data-key="method"><option value="0">Compare, then sum</option><option value="1">Sum, then compare</option></select></label>','');
 const draw=()=>{const q=queries[value(el,'q')],z=keys.reduce((a,k)=>a.map((x,i)=>x+k[i]),[0,0]),parts=keys.map(k=>dot(q,k)),m=value(el,'method');output(el).innerHTML=`<p>Feature-space keys:</p>`+formula('\\tilde k_1=\\begin{bmatrix}1\\\\2\\end{bmatrix},\\quad\\tilde k_2=\\begin{bmatrix}3\\\\1\\end{bmatrix},\\quad\\tilde k_3=\\begin{bmatrix}2\\\\4\\end{bmatrix}')+`<p>Selected query: ${tex(`\\tilde q=\\begin{bmatrix}${q[0]}\\\\${q[1]}\\end{bmatrix}`)}</p>`+formula(m===0?`\\begin{aligned}d&=\\tilde q^\\top\\tilde k_1+\\tilde q^\\top\\tilde k_2+\\tilde q^\\top\\tilde k_3\\\\&=${parts.join('+')}=${dot(q,z)}\\end{aligned}`:`\\begin{aligned}z&=\\sum_{j=1}^3\\tilde k_j=\\begin{bmatrix}6\\\\7\\end{bmatrix}\\\\d&=\\tilde q^\\top z=${q[0]}\\cdot6+${q[1]}\\cdot7=${dot(q,z)}\\end{aligned}`)+`<p><strong>Same denominator: ${tex(`d=${dot(q,z)}`)}</strong></p>`+notes(`All vectors shown are already transformed by ${tex('\\phi')}. Switching queries changes ${tex('\\tilde q')} but not the shared ${tex('z')}. Full-sequence attention uses this global sum; causal attention uses only the prefix available at each position.`);};hooks(el,draw);draw();
}

const big = x => Math.abs(x)>=1e4||(Math.abs(x)<1e-3&&x!==0) ? (()=>{const [m,e]=x.toExponential(2).split('e');return m+'\\times10^{'+Number(e)+'}';})() : num(x);
function grid(el){
 const toks=['I','love','tiny','cats','!'],S=[[2.1,-0.4,0.3,-1.2,0.5],[0.2,1.8,-0.7,1.1,-0.3],[-0.5,0.6,1.5,0.9,-1.0],[0.4,1.3,0.8,2.4,-0.6],[-0.2,-0.8,0.1,0.3,1.2]];
 panel(el,'Every cell is one query-key pair','<label>Show<select data-key="mode"><option value="0">Dot-product scores</option><option value="1">After exponentiation</option></select></label>');
 const draw=()=>{const m=value(el,'mode');output(el).innerHTML='<div class="la-table-wrap"><table class="la-grid"><thead><tr><th></th>'+toks.map((t,j)=>'<th>'+tex('k_{'+(j+1)+'}')+'<br><span>'+t+'</span></th>').join('')+'</tr></thead><tbody>'+S.map((r,i)=>'<tr><th>'+tex('q_{'+(i+1)+'}')+' <span>'+toks[i]+'</span></th>'+r.map(s=>{const v=m?Math.exp(s):s;return '<td style="--w:'+(m?Math.min(1,v/11):Math.max(0,(s+1.2)/3.6))+'">'+tex(m?'e^{'+s+'}':String(s))+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div>'+formula(m?'\\exp\\!\\big(QK^\\top\\big)\\in\\mathbb{R}^{L\\times L}':'QK^\\top\\in\\mathbb{R}^{L\\times L}')+notes(m?'Each of the '+tex('L^2')+' cells now holds '+tex('\\exp(q_i^\\top k_j)')+'. Because exp wraps the pair, '+tex('K')+' cannot be pulled out and multiplied with '+tex('V')+' first.':'With '+tex('L=5')+' tokens there are '+tex('5\\times5=25')+' scores. At '+tex('L=10^6')+' the table would have '+tex('10^{12}')+' cells. Scores are illustrative.');};hooks(el,draw);draw();
}
function expsign(el){
 panel(el,'exp turns any score into a positive weight',control('Raw score',-4,3,-2,'s',0.1));
 const draw=()=>{const s=value(el,'s'),toX=a=>40+(a+4)*68,toY=y=>200-y*9;let pts=[];for(let a=-4;a<=3.001;a+=0.05)pts.push(toX(a)+','+toY(Math.exp(a)));output(el).innerHTML=svg('<path d="M40 200H520M312 15V205" class="la-axis"/><polyline points="'+pts.join(' ')+'" class="la-curve"/><line x1="'+toX(s)+'" y1="200" x2="'+toX(s)+'" y2="'+toY(Math.exp(s))+'" class="la-guide"/><circle cx="'+toX(s)+'" cy="'+toY(Math.exp(s))+'" r="6" class="la-dot"/>'+mathLabel(300,205,'0',30)+mathLabel(525,182,'s',30)+mathLabel(50,0,'e^{s}',80)+mathLabel(150,0,'s='+num(s)+'\\;\\longrightarrow\\;e^{s}='+num(Math.exp(s)),330),'Exponential curve',560,240)+notes(s<0?'The raw score is negative, which as a "relevance" would mean nothing sensible. After exp it is still a valid positive weight.':'Positive scores stay positive and grow quickly. Negative scores shrink toward zero but never cross it.');};hooks(el,draw);draw();
}
function pipeline(el){
 const V=[['\\phi(Q),\\;\\phi(K)','L\\times D','Apply the feature map to every query and key.',[8,3]],['\\phi(Q)\\,\\phi(K)^\\top','L\\times L','Compare every query with every key.',[8,8]],['\\text{normalize rows}','L\\times L','Divide each row by its sum.',[8,8]],['\\big[\\phi(Q)\\phi(K)^\\top\\big]V','L\\times D','Mix the values with the weights.',[8,3]]];
 const Lin=[['\\phi(Q),\\;\\phi(K)','L\\times D','Apply the feature map to every query and key.',[8,3]],['\\phi(K)^\\top V','D\\times D','Combine keys with values first.',[3,3]],['\\phi(Q)\\big[\\phi(K)^\\top V\\big]','L\\times D','Each query reads the small summary.',[8,3]],['\\div\\;\\phi(Q)^\\top z','L\\times D','Normalize with the pre-summed keys.',[8,3]]];
 panel(el,'Same output, different order','<label>Order<select data-key="mode"><option value="0">Usual order</option><option value="1">Linear Attention order</option></select></label>'+control('Step',1,4,1,'step'));
 const draw=()=>{const steps=value(el,'mode')?Lin:V,k=value(el,'step')-1,cur=steps[k];output(el).innerHTML='<ol class="la-steps">'+steps.map((s,i)=>'<li class="'+(i===k?'la-on':'')+'">'+'<span class="la-step-eq">'+tex(s[0])+'</span><span class="la-step-shape">'+tex(s[1])+'</span></li>').join('')+'</ol>'+svg(matrix(cur[3][0],cur[3][1],20,10,20)+mathLabel(230,40,'\\text{current: }'+cur[1],260)+text(230,110,cur[2]),'Current intermediate',560,180)+notes('Grid drawn with '+tex('L=8,\\;D=3')+'. The usual order passes through an '+tex('L\\times L')+' matrix; the Linear Attention order never does.');};hooks(el,draw);draw();
}
function amplify(el){
 panel(el,'Exponentiating before the dot product blurs relevance',control('Vector size a',0.5,3,2,'a',0.1));
 const draw=()=>{const a=value(el,'a'),rel=Math.exp(2*a*a),unr=Math.exp(-2*a*a),rel2=Math.exp(2*a)+Math.exp(-2*a),unr2=2;output(el).innerHTML=formula('q=\\begin{bmatrix}'+num(a)+'\\\\-'+num(a)+'\\end{bmatrix},\\quad k_{\\text{related}}=\\begin{bmatrix}'+num(a)+'\\\\-'+num(a)+'\\end{bmatrix},\\quad k_{\\text{unrelated}}=\\begin{bmatrix}-'+num(a)+'\\\\'+num(a)+'\\end{bmatrix}')+'<div class="la-columns"><div><h4>exp after the dot product</h4>'+formula('\\begin{aligned}\\exp(q^\\top k_{\\text{rel}})&='+big(rel)+'\\\\\\exp(q^\\top k_{\\text{unr}})&='+big(unr)+'\\\\\\text{ratio}&='+big(rel/unr)+'\\end{aligned}')+'</div><div><h4>exp before the dot product</h4>'+formula('\\begin{aligned}\\exp(q)^\\top\\exp(k_{\\text{rel}})&='+big(rel2)+'\\\\\\exp(q)^\\top\\exp(k_{\\text{unr}})&='+big(unr2)+'\\\\\\text{ratio}&='+big(rel2/unr2)+'\\end{aligned}')+'</div></div>'+notes('The unrelated key points in the opposite direction, yet exponentiating first still gives it a sizable score of 2. Separation between related and unrelated keys becomes far weaker. exp is applied elementwise.');};hooks(el,draw);draw();
}
function blocks(el){
 const sz={L:96,D:32,'1':10};
 const spec=JSON.parse(el.dataset.spec);
 el.innerHTML=spec.map(row=>{
  if(row.length===1&&typeof row[0]==='string'&&row[0].startsWith('#'))return '<p class="la-bcap">'+row[0].slice(1)+'</p>';
  return '<div class="la-brow">'+row.map(it=>typeof it==='string'?'<span class="la-bop">'+tex(it)+'</span>':'<span class="la-bitem"><span class="la-blabel">'+tex(it.t)+'</span><span class="la-bmat la-k'+(it.k||1)+'" style="width:'+(sz[it.c]??32)+'px;height:'+(sz[it.r]??32)+'px"></span><span class="la-bshape">'+tex(it.r+'\\times '+it.c)+'</span></span>').join('')+'</div>';
 }).join('');
}
function rnn(el){
 const K=[[1,2],[2,1],[1,1],[3,1]],Vv=[[1,0],[0,1],[2,2],[1,3]],Qq=[[1,1],[2,1],[1,2],[1,1]];
 const bm=m=>'\\begin{bmatrix}'+m.map(r=>r.map(num).join('&')).join('\\\\')+'\\end{bmatrix}';
 const col=v=>bm(v.map(x=>[x]));
 const outer=(a,b)=>a.map(x=>b.map(y=>x*y));
 const add=(A,B)=>A.map((r,i)=>r.map((x,j)=>x+B[i][j]));
 panel(el,'Generating one token at a time',control('Current token',1,4,1,'t'));
 const draw=()=>{
  const t=value(el,'t');let S=[[0,0],[0,0]],z=[0,0],Sp=S,zp=z;
  for(let i=0;i<t;i++){Sp=S;zp=z;S=add(S,outer(K[i],Vv[i]));z=z.map((x,j)=>x+K[i][j]);}
  const q=Qq[t-1],nume=[q[0]*S[0][0]+q[1]*S[1][0],q[0]*S[0][1]+q[1]*S[1][1]],den=dot(q,z),y=nume.map(x=>+(x/den).toFixed(3));
  let dn=[0,0],dd=0;for(let j=0;j<t;j++){const w=dot(q,K[j]);dd+=w;dn=dn.map((x,c)=>x+w*Vv[j][c]);}
  const y2=dn.map(x=>+(x/dd).toFixed(3));
  const cache=Array.from({length:t},(_,j)=>'<li>'+tex('k_{'+(j+1)+'},\\;v_{'+(j+1)+'}')+'</li>').join('');
  output(el).innerHTML='<div class="la-rnn"><div><h4>Softmax attention: KV cache</h4><ol class="la-cache">'+cache+'</ol><p class="la-caption">Stored: '+tex(String(t))+' keys and '+tex(String(t))+' values. One more of each for every new token.</p></div><div><h4>Linear Attention: running state</h4>'+formula('S_{'+t+'}='+bm(Sp)+'+'+col(K[t-1])+bm([Vv[t-1]])+'='+bm(S))+formula('z_{'+t+'}='+col(zp)+'+'+col(K[t-1])+'='+col(z))+'<p class="la-caption">Stored: '+tex('D^2+D=6')+' numbers, the same at every step.</p></div></div><h4>Reading the state with the new query</h4>'+formula('\\phi(q_{'+t+'})='+col(q)+',\\qquad y_{'+t+'}^\\top=\\frac{\\phi(q_{'+t+'})^\\top S_{'+t+'}}{\\phi(q_{'+t+'})^\\top z_{'+t+'}}=\\frac{'+bm([nume])+'}{'+num(den)+'}='+bm([y]))+notes('Computing attention directly over tokens '+tex('1,\\dots,'+t)+' gives '+tex(bm([y2]))+', the same output. Keys and queries are shown after '+tex('\\phi')+', with '+tex('D=2')+'. The numbers are illustrative.');
 };hooks(el,draw);draw();
}
const EX_K=[[1,2],[2,1],[1,1]],EX_V=[[1,0],[0,1],[2,2]];
const bmx=m=>'\\begin{bmatrix}'+m.map(r=>r.map(num).join('&')).join('\\\\')+'\\end{bmatrix}';
const rowv=v=>bmx([v]),colv=v=>bmx(v.map(x=>[x]));
function outer(el){
 panel(el,'Packing one token into a table','<label>Token<select data-key="j"><option value="0">Token 1</option><option value="1">Token 2</option><option value="2">Token 3</option></select></label>');
 const draw=()=>{const j=value(el,'j'),k=EX_K[j],v=EX_V[j],A=k.map(a=>v.map(b=>a*b)),q=[1,2],read=[q[0]*A[0][0]+q[1]*A[1][0],q[0]*A[0][1]+q[1]*A[1][1]],s=dot(q,k);
  const cells='<table class="la-outer"><thead><tr><th></th>'+v.map((x,c)=>'<th>'+tex('(v_{'+(j+1)+'})_{'+(c+1)+'}='+num(x))+'</th>').join('')+'</tr></thead><tbody>'+k.map((a,r)=>'<tr><th>'+tex('\\phi(k_{'+(j+1)+'})_{'+(r+1)+'}='+num(a))+'</th>'+v.map(b=>'<td>'+tex(num(a)+'\\times'+num(b)+'='+num(a*b))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  output(el).innerHTML=formula('A_{'+(j+1)+'}=\\phi(k_{'+(j+1)+'})\\,v_{'+(j+1)+'}^\\top='+colv(k)+rowv(v)+'='+bmx(A))+'<div class="la-table-wrap">'+cells+'</div><p>Each row is the value scaled by one coordinate of the key. Reading the table with the query '+tex('\\phi(q)=[1,2]')+':</p>'+formula('[1,2]\\,A_{'+(j+1)+'}=1\\cdot'+rowv(A[0])+'+2\\cdot'+rowv(A[1])+'='+rowv(read)+'='+num(s)+'\\,v_{'+(j+1)+'}')+notes('The multiplier '+tex(num(s))+' is exactly the score '+tex('\\phi(q)\\cdot\\phi(k_{'+(j+1)+'})')+'. Mixing the rows with the query computes the score and scales the value in one step.');};hooks(el,draw);draw();
}
function presum(el){
 const Qs=[[1,2],[2,1],[1,3]];
 panel(el,'Same result, two ways','<label>Query<select data-key="q"><option value="0">First query</option><option value="1">Second query</option><option value="2">Third query</option></select></label>');
 const z=EX_K.reduce((a,k)=>a.map((x,i)=>x+k[i]),[0,0]),S=[[0,0],[0,0]];EX_K.forEach((k,j)=>k.forEach((a,r)=>EX_V[j].forEach((b,c)=>S[r][c]+=a*b)));
 const draw=()=>{const q=Qs[value(el,'q')],sc=EX_K.map(k=>dot(q,k)),wv=sc.map((s,j)=>EX_V[j].map(x=>s*x)),num1=[0,1].map(c=>wv.reduce((a,r)=>a+r[c],0)),den=sc.reduce((a,b)=>a+b,0),rd=[q[0]*S[0][0]+q[1]*S[1][0],q[0]*S[0][1]+q[1]*S[1][1]];
  const tbl='<table class="la-outer"><thead><tr><th>'+tex('j')+'</th><th>'+tex('\\text{score}_j')+'</th><th>'+tex('\\text{score}_j\\,v_j')+'</th></tr></thead><tbody>'+sc.map((s,j)=>'<tr><td>'+tex(String(j+1))+'</td><td>'+tex(num(s))+'</td><td>'+tex(rowv(wv[j]))+'</td></tr>').join('')+'<tr class="la-sum"><td>'+tex('\\textstyle\\sum')+'</td><td>'+tex(num(den))+'</td><td>'+tex(rowv(num1))+'</td></tr></tbody></table>';
  output(el).innerHTML='<p>Query: '+tex('\\phi(q)='+rowv(q))+'</p><div class="la-rnn"><div><h4>Token by token</h4><div class="la-table-wrap">'+tbl+'</div></div><div><h4>Pre-summed</h4>'+formula('z='+rowv(z)+',\\qquad S='+bmx(S))+formula('\\phi(q)\\cdot z='+num(den)+',\\qquad \\phi(q)\\,S='+rowv(rd))+'</div></div>'+formula('y=\\frac{'+rowv(num1)+'}{'+num(den)+'}')+notes('Switching the query changes every score, so the token-by-token table must be rebuilt. '+tex('z')+' and '+tex('S')+' do not change; only the final read uses the new query.');};hooks(el,draw);draw();
}
const widgets={shape,order,phi:feature,weights,denominator,grid,expsign,pipeline,amplify,blocks,rnn,outer,presum};
function init(){document.querySelectorAll('[data-la]').forEach(el=>{const render=widgets[el.dataset.la];if(render)render(el);});}
if(typeof document!=='undefined'){if(globalThis.katex)init();else window.addEventListener('load',init,{once:true});}
