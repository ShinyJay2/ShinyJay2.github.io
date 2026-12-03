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
