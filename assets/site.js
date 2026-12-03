const toggle = document.querySelector('.theme');
function updateThemeLabel(){const dark=document.documentElement.dataset.theme==='dark';toggle.querySelector('.theme-icon').textContent=dark?'☾':'☼';toggle.querySelector('.theme-label').textContent=dark?'Light':'Dark';toggle.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');}
updateThemeLabel();
toggle.addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('theme',next)}catch{}updateThemeLabel()});
const search=document.querySelector('#search');
let category='All';
function filterPosts(){let count=0;document.querySelectorAll('[data-post]').forEach(post=>{const matches=(!search.value||post.textContent.toLowerCase().includes(search.value.toLowerCase()))&&(category==='All'||post.dataset.category===category);post.hidden=!matches;if(matches)count++});document.querySelector('#empty').hidden=count>0;document.querySelector('#count').textContent=`${count} ${count===1?'post':'posts'}`;}
if(search){search.addEventListener('input',filterPosts);document.querySelectorAll('.filter').forEach(button=>button.addEventListener('click',()=>{category=button.dataset.category;document.querySelectorAll('.filter').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));filterPosts()}));}
function paintRange(r){const min=+r.min||0,max=+r.max||100;r.style.setProperty('--fill',((r.value-min)/(max-min)*100)+'%')}
function paintAll(){document.querySelectorAll('input[type=range]').forEach(paintRange)}
document.addEventListener('input',e=>{if(e.target.matches?.('input[type=range]'))paintRange(e.target)});
new MutationObserver(paintAll).observe(document.documentElement,{childList:true,subtree:true});
window.addEventListener('load',paintAll);
// Code section: scroller buttons, edge masks, live star counts.
(function(){const sc=document.querySelector('.repo-scroller');if(!sc)return;
 const btns=document.querySelectorAll('.repo-btn');
 const upd=()=>{const s=sc.scrollLeft<=2,e=sc.scrollLeft+sc.clientWidth>=sc.scrollWidth-2;sc.classList.toggle('is-start',s);sc.classList.toggle('is-end',e);btns.forEach(b=>b.disabled=b.dataset.dir==='-1'?s:e)};
 btns.forEach(b=>b.addEventListener('click',()=>sc.scrollBy({left:+b.dataset.dir*(sc.clientWidth*.8)})));
 sc.addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);upd();
 const fmt=n=>n>=1000?(n/1000).toFixed(1).replace(/\.0$/,'')+'k':String(n);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const track=sc.querySelector('.repo-track');
 const star='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4L3.5 14.6l.9-5L.8 6.1l5-.7z"/></svg>';
 const ago=d=>{const s=(Date.now()-Date.parse(d))/1000,u=[[31536000,'year'],[2592000,'month'],[86400,'day'],[3600,'hour'],[60,'minute']];for(const [n,w] of u){const v=Math.floor(s/n);if(v>=1)return v+' '+w+(v>1?'s':'')+' ago';}return 'just now';};
 // Same order as the GitHub repositories tab (most recently updated first), without the blog repo and the profile README repo.
 fetch('https://api.github.com/users/ShinyJay2/repos?per_page=100&type=owner&sort=pushed&direction=desc').then(r=>r.ok?r.json():Promise.reject()).then(list=>{
  const hide=new Set(['shinyjay2.github.io','shinyjay2']);const repos=list.filter(r=>!r.private&&!hide.has(r.name.toLowerCase())).sort((a,b)=>Date.parse(b.pushed_at)-Date.parse(a.pushed_at));
  if(!repos.length)return;
  track.innerHTML=repos.map(r=>'<a class="repo" href="'+esc(r.html_url)+'"><span class="repo-head"><span class="repo-name">'+esc(r.name)+'</span>'+(r.stargazers_count?'<span class="repo-stars">'+star+'<span class="repo-star-count">'+fmt(r.stargazers_count)+'</span></span>':'')+'</span><span class="repo-desc">'+esc(r.description||'')+'</span><span class="repo-meta">'+(r.language?'<span>'+esc(r.language)+'</span>':'')+'<span>Updated '+ago(r.pushed_at)+'</span></span></a>').join('');
  sc.scrollLeft=0;upd();
 }).catch(()=>{});
})();

// Highlighter: only key sentences get the yellow marker; other bold text stays plain bold.
(function(){const HL={"deepseek-r1":["GRPO replaces the learned value baseline","The update favors responses that perform"],"dev-day-01-how-a-web-request-travels":["completely, in order, and exactly once","sends requests on behalf of clients","receives requests on behalf of servers"],"dev-day-02-rest-json-sessions-jwt":["The URL names a resource (a noun).","The HTTP method is the action (the verb)","Never put secrets in the payload."],"flash-attention":["Rescale the old totals, add the new bloc","The gain is less intermediate memory tra","The central optimization is the lifetime"],"jepa-l1-ema":["L1 pushes according to the direction of ","the model is learning to match a target ","EMA alone does not guarantee that repres"],"linear-attention":["compute the same product in a different ","combine the parts that never change ahea","reading it with any query produces that "],"lora":["Dequantization returns a representative,","NF4 chooses where the representatives go","store the large, fixed part cheaply, com"],"moco":["The dictionary size is separated from th"],"ppo":["unclipped surrogate for the same samples"],"rl-01-foundations":["Reinforcement learning is the process of"],"rl-02-mdp-bellman":["separate a value into the immediate rewa"],"rl-03-dynamic-programming":["Dynamic programming assumes that P and R"],"rl-04-monte-carlo-td":["Monte Carlo replaces the expectation wit","TD(lambda) specifies the desired return."],"rl-05-sarsa-q-learning":["the next action Aₜ₊₁ is sampled from the"],"rl-06-dqn":["The quantity being fitted and the target"],"rl-07-policy-gradients":["The purpose of the derivation is to turn"],"rl-08-actor-critic":["subtract a baseline and use how much bet","A one-step advantage estimate can theref"],"sigreg":["the shape of the distribution, not only ","a constant representation that achieves ","project → compare distributions at each "],"simclr":["The projection head gives those demands "],"unsupervised-learning":["Similar examples should have similar rep","Representations must retain enough infor"],"vllm-cpu-kv-offloading":["Offloading means using CPU RAM to hold d","Remember: weight offloading helps a mode"]};const m=location.pathname.match(/^\/blog\/([^/]+)\/?$/);if(!m)return;const keys=HL[m[1]];if(!keys)return;
 const norm=s=>s.replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"').replace(/\s+/g,' ').trim();
 document.querySelectorAll('article strong').forEach(s=>{const t=norm(s.textContent);if(keys.some(k=>t.startsWith(norm(k))))s.classList.add('hl');});
})();
// end highlighter
