(()=>{
const C=window.CFG||{},db=C.url&&C.key&&window.supabase?supabase.createClient(C.url,C.key):null;
let user=null,ready=false,hist=[],ex=null,res=null,recover=false,timer,sync;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const must=({data,error})=>{if(error)throw error;return data};
const fail=e=>alert(e.message||'Something went wrong. Check your connection.');
const keep=()=>localStorage.setItem('csm_exam',JSON.stringify({...ex,user:user.id}));
window.onSave=()=>{if(!ready)return;clearTimeout(sync);sync=setTimeout(async()=>{const{error}=await db.from('progress').upsert({user_id:user.id,data:st,updated_at:new Date().toISOString()});if(error)console.error(error)},800)};
async function load(){try{
 const p=must(await db.from('progress').select('data').maybeSingle());
 if(p&&valid(p.data))st=p.data;
 hist=must(await db.from('attempts').select('*').not('submitted_at','is',null).order('submitted_at'));
 st.tests=hist.map(a=>({n:day(new Date(a.submitted_at)),s:Math.round(100*a.score/a.total)}));
 ready=true;save();
 const x=JSON.parse(localStorage.getItem('csm_exam'));if(x&&x.user==user.id){ex=x;tick()}
 show()}catch(e){fail(e)}}
function tick(){clearInterval(timer);timer=setInterval(()=>{if(!ex)return clearInterval(timer);const s=Math.max(0,Math.ceil((ex.end-Date.now())/1000)),c=$('clock');if(c)c.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;if(!s)submit()},500)}
let busy=false;
async function submit(){if(busy||!ex)return;busy=true;try{
 res=must(await db.rpc('submit_exam',{p_id:ex.id,p_answers:ex.ans}));ex=null;clearInterval(timer);localStorage.removeItem('csm_exam');await load();location.hash='Exams';show()
}catch(e){clearInterval(timer);fail(e);setTimeout(tick,5000)}busy=false}
const chart=()=>hist.length?`<svg viewBox="0 0 300 100" role="img" aria-label="Score history" style="width:100%"><polyline fill="none" stroke="var(--gold)" stroke-width="2" points="${hist.map((a,i)=>`${hist.length>1?i*300/(hist.length-1):150},${98-96*a.score/a.total}`).join(' ')}"/></svg>`:'';
function result(a){const n=a.review.filter(x=>!x.mine.length).length,t={},i=hist.findIndex(h=>h.id==a.id),prev=hist.slice(0,Math.max(i,0)).filter(h=>h.category==a.category&&h.level==a.level).pop(),p=x=>Math.round(100*x.score/x.total),secs=Math.round((new Date(a.submitted_at)-new Date(a.started_at))/1000);
 a.review.forEach(x=>{t[x.topic]??=[0,0];t[x.topic][0]+=x.ok;t[x.topic][1]++});
 const weak=Object.keys(t).filter(k=>t[k][0]/t[k][1]<.6),strong=Object.keys(t).filter(k=>t[k][0]/t[k][1]>=.8);
 return`<div class="card"><h2>${a.score} of ${a.total} (${p(a)}%)</h2><p>Correct ${a.score}, incorrect ${a.total-a.score-n}, unanswered ${n}. Time ${Math.floor(secs/60)}m ${secs%60}s.</p>${prev?`<p>Previous similar attempt: ${p(prev)}%</p>`:''}${Object.entries(t).map(([k,v])=>`<p>${esc(k)}: ${v[0]}/${v[1]}</p>${bar(Math.round(100*v[0]/v[1]))}`).join('')}<p>Strong: ${esc(strong.join(', ')||'none yet')}. Revise: ${esc(weak.join(', ')||'nothing flagged')}.</p></div>`+a.review.map(x=>`<details><summary>${x.ok?'✓':'✗'} ${esc(x.prompt)}</summary><p>Yours: ${esc(x.mine.join(', ')||'none')}<br>Correct: ${esc(x.answer.join(', '))}<br>${esc(x.why)}</p></details>`).join('')}
const sel=(id,l)=>`<select id="${id}">${l.map(x=>`<option>${x}</option>`).join('')}</select>`;
V.Exams=()=>{if(!user)return'<h1>Exam centre</h1><p>Sign in on the Account page to take exams.</p>';
 if(ex){const q=ex.questions[ex.i],a=ex.ans[q.id]||[];return`<h1>Question ${ex.i+1} of ${ex.questions.length}</h1><p id="clock" role="timer"></p><fieldset class="card"><legend>${q.kind=='multi'?'Select all that apply':'Choose one'}</legend><p>${esc(q.prompt)}</p>${q.options.map(o=>`<label><input type="${q.kind=='multi'?'checkbox':'radio'}" name="opt" value="${esc(o)}" ${a.includes(o)?'checked':''}> ${esc(o)}</label>`).join('')}</fieldset><button data-x="prev">Previous</button> <button data-x="next">Next</button> <button data-x="mark">Mark for review</button> <button data-x="submit">Submit exam</button><div class="pal">${ex.questions.map((q,i)=>`<button data-x="go" data-i="${i}" class="${ex.ans[q.id]?.length?'done':''} ${ex.mark[q.id]?'mark':''}">${i+1}</button>`).join('')}</div>`}
 return`<h1>Exam centre</h1><div class="card"><label>Subject ${sel('cat',['All','Networks','OS','DBMS','Java/Python','DSA','Security','Web','Cloud','AI'])}</label><label>Level ${sel('lvl',['Any','Beginner','Intermediate','Advanced'])}</label><label>Questions ${sel('cnt',[5,10,20,50])}</label><label>Minutes ${sel('mins',[10,20,45,90])}</label><p><button data-x="start">Start exam</button></p></div>${res?result(res):''}<h2>History</h2>${chart()}${[...hist].reverse().map(a=>`<p><button data-x="open" data-i="${a.id}">Review</button> ${day(new Date(a.submitted_at))}, ${esc(a.category)}, ${a.score}/${a.total}</p>`).join('')||'<p>No attempts yet.</p>'}`};
V.Account=()=>`<div class="hero"><h1>Train like a defender</h1><p>Twelve months from fundamentals to application security.</p></div><div class="card">${!db?'<p>Cloud features are off. Add your Supabase URL and anon key (see README).</p>':recover?'<label>New password <input id="pw" type="password" minlength="8"></label><button data-x="newpw">Save password</button>':user?`<p>Signed in as ${esc(user.email)}</p><button data-x="out">Sign out</button>`:'<label>Email <input id="em" type="email" autocomplete="email"></label><label>Password <input id="pw" type="password" minlength="8"></label><p><button data-x="in">Sign in</button> <button data-x="up">Create account</button> <button data-x="forgot">Reset password</button></p>'}</div>`;
addEventListener('change',e=>{if(e.target.name!='opt'||!ex)return;ex.ans[ex.questions[ex.i].id]=[...document.querySelectorAll('[name=opt]:checked')].map(x=>x.value);keep();show(true)});
addEventListener('click',async e=>{const b=e.target.closest('[data-x]');if(!b)return;const a=b.dataset.x,em=$('em')?.value,pw=$('pw')?.value;b.disabled=true;try{
 if(a=='in')must(await db.auth.signInWithPassword({email:em,password:pw}));
 if(a=='up'){const d=must(await db.auth.signUp({email:em,password:pw,options:{emailRedirectTo:location.origin}}));if(!d.session)alert('Check your email to confirm your account.')}
 if(a=='forgot'){must(await db.auth.resetPasswordForEmail(em,{redirectTo:location.origin}));alert('If that account exists, a reset email is on its way.')}
 if(a=='newpw'){must(await db.auth.updateUser({password:pw}));recover=false;alert('Password updated.');show()}
 if(a=='out'){must(await db.auth.signOut());localStorage.removeItem('csm');localStorage.removeItem('csm_exam');location.reload()}
 if(a=='start'){const d=must(await db.rpc('start_exam',{p_cat:$('cat').value,p_level:$('lvl').value,p_count:+$('cnt').value,p_minutes:+$('mins').value}));ex={...d,end:Date.now()+d.seconds*1000,i:0,ans:{},mark:{}};res=null;keep();tick();show()}
 if(ex&&['prev','next','go','mark'].includes(a)){if(a=='prev')ex.i=Math.max(0,ex.i-1);if(a=='next')ex.i=Math.min(ex.questions.length-1,ex.i+1);if(a=='go')ex.i=+b.dataset.i;if(a=='mark'){const id=ex.questions[ex.i].id;ex.mark[id]=!ex.mark[id]}keep();show(true)}
 if(a=='submit'&&confirm('Submit your exam now?'))await submit();
 if(a=='open'){res=hist.find(h=>h.id==b.dataset.i);show()}
}catch(err){fail(err)}b.disabled=false});
db?.auth.onAuthStateChange((ev,s)=>setTimeout(()=>{if(ev=='PASSWORD_RECOVERY'){recover=true;location.hash='Account'}const fresh=s?.user&&user?.id!=s.user.id;user=s?.user||null;if(fresh)load();else show(true)}));
const cv=$('fx'),g=cv.getContext('2d'),pts=Array.from({length:40},()=>[Math.random(),Math.random()]);
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)(function draw(){cv.width=innerWidth;cv.height=innerHeight;g.fillStyle='#d6bd8355';for(const p of pts){p[1]=(p[1]+.9998)%1;g.fillRect(p[0]*cv.width,p[1]*cv.height,2,2)}requestAnimationFrame(draw)})();
show();
})();
