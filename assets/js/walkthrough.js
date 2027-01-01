(() => {
  const root = document.getElementById('gt-walkthrough');
  if (!root) return;
  const examples = window.gtExamples || {};
  const nav = [...document.querySelectorAll('[data-dimension]')];
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let dispose = () => {}, dimension = 'semantics';
  const names = {single:'Single-source',multi:'Multi-source',scene:'Soundscape'};
  function semanticEvidence(d) {
    const o = d.observation;
    const sources = o.sources || [{label:o.scene,top5:o.top3,accepted:[o.scene],hit:!!o.score}];
    return `<p class="evidence-label">${d.key === 'scene' ? 'Recognize the scene' : 'Recognize each sound source'}</p>` + sources.map((s,i) => {
      const predictions = `<ol class="predictions">${s.top5.map((label,rank) => {
        const hit = s.accepted.includes(label);
        return `<li class="${hit?'accepted':''}"><span class="rank">${rank+1}</span><span>${esc(label.replaceAll('_',' '))}</span>${hit?'<span class="match">Accepted match ✓</span>':''}</li>`;
      }).join('')}</ol>`;
      const block = `<div class="expected-source"><span class="source-chip">${esc(s.label.replaceAll('_',' '))}</span><span class="evidence-note">${s.hit?'Recognized':'Not recognized'}</span></div>${predictions}`;
      return sources.length === 1 ? block : `<details class="source-evidence" ${i===0?'open':''}><summary>${esc(s.label)} · ${s.hit?'recognized':'not recognized'}</summary>${block}</details>`;
    }).join('') + `<div class="metric-result"><span>${d.key==='scene'?'Soundscape score':'Semantic score'}</span><strong>${o.score.toFixed(1)}</strong></div><p class="evidence-note">${d.key==='multi'?'One of two sources is recognized. Even original GT audio can expose a recognition failure in the evaluator.':d.key==='scene'?'The annotated scene appears in the top three predictions.':'The annotated source, or an accepted equivalent, appears in the top five predictions.'}</p>`;
  }
  function spatialEvidence(d) {
    const hits = d.windows.filter(w=>w.match).length;
    return `<p class="evidence-label">Follow the source over time</p><div class="expected-source"><span class="source-chip">Flute</span><span class="evidence-note">Left → right</span></div><canvas class="spatial-chart" width="760" height="280" role="img" aria-label="Visual and audio horizontal positions across the clip"></canvas><div class="trace-legend"><span>Visual position</span><span>Audio estimate</span></div><div class="window-results" aria-label="Directional agreement in each one-second window">${d.windows.map(w=>`<span data-window="${w.index}" class="${w.match?'':'miss'}" title="${w.index}–${w.index+1}s: visual ${w.visual_lcr}, audio ${w.audio_lcr}">${w.index+1}${w.match?' ✓':' ×'}</span>`).join('')}</div><div class="metric-result"><span>Directional agreement · ${hits}/${d.windows.length} windows</span><strong>${d.spatial_component.toFixed(1)}</strong></div><p class="evidence-note">This is the spatial component: compare left/center/right once per second. A joint source-aware score additionally requires semantic recognition.</p>`;
  }
  function temporalEvidence() {
    return `<p class="evidence-label">Connect visible action and sound</p><div class="expected-source"><span class="source-chip">Chopping sound</span></div><p class="evidence-note">Switch views to inspect the annotation; this single-source mask covers almost the whole frame. Listen to the original audio while watching the chopping action.</p><div class="formula">Recognized source<br><span aria-hidden="true">＋</span> |estimated offset| ≤ 0.7 s</div><p class="evidence-note">Both conditions are required for joint temporal credit. A transient event is evaluated on its source-specific audio and masked video.</p><p class="evidence-note">The player below uses the original GT audio. This walkthrough illustrates the inputs and scoring rule; it does not report a new offset estimate.</p>`;
  }
  function acousticEvidence(d) {
    return `<p class="evidence-label">Listen to the reverberation</p><div class="expected-source"><span class="source-chip">Expected: reverberant</span></div><p class="evidence-note">Listen for room reflections and the lingering sound after speech. The metric checks whether estimated reverberation agrees with the annotated environment.</p><div class="rt-bands" aria-label="Reverberation thresholds"><div>Dry<small>RT60 &lt; 0.3 s</small></div><div>Intermediate<small>0.3–0.5 s</small></div><div>Reverberant<small>RT60 &gt; 0.5 s</small></div></div><div class="metric-result"><span>Reported reverberation score</span><strong>${d.reported_score.toFixed(1)}</strong></div><p class="evidence-note">Illustrative output from the original project page, rather than a GT recording. The score is reported there; a per-clip RT60 estimate is not available in this preview.</p>`;
  }
  function qualityEvidence(d) {
    return `<p class="evidence-label">Listen to the audio quality</p><div class="expected-source"><span class="source-chip">Acoustic guitar / ukulele</span></div><p class="evidence-note">Listen for clarity, distortion, and recording artifacts. AudioBox Aesthetics’ Production Quality score evaluates the audio as a whole.</p><div class="metric-result"><span>Reported Production Quality score</span><strong>${d.reported_score.toFixed(1)}</strong></div><p class="evidence-note">Higher is better on the model’s native scale. Quality alone does not establish correct source identity, timing, or spatial alignment.</p><p class="evidence-note">Illustrative output and score from the original project page, rather than a GT recording.</p>`;
  }
  const copy = {
    single:['Semantics · Single-source','Hear the siren. Find its label.','The original ambulance recording is checked against its annotated semantic class.'],
    multi:['Semantics · Multi-source','Two visible instruments. Two semantic checks.','Accordion and cello are evaluated individually, rather than assigning one scene-level label.'],
    scene:['Semantics · Soundscape','Recognize the environment as a whole.','Soundscape scoring checks the scene category, rather than individual source labels.'],
    transient:['Temporal · Transient','Watch the action. Listen for the onset.','The annotated mask shows which source the temporal metric focuses on.'],
    reverb:['Acoustics · Reverberation','Does the sound fit the visible space?','Listen to the example and relate the reported score to the reverberation rule.'],
    quality:['Perceptual quality','How natural and clean does the audio sound?','Listen to this instrumental example and inspect its reported production-quality score.'],
    moving:['Spatial · Moving source','Follow the flute from left to right.','Compare its visible position with the direction estimated from the original stereo recording.']
  };
  function show(kind, key) {
    dispose(); dimension = kind;
    nav.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.dimension===kind)));
    key ||= kind==='semantics'?'single':kind==='temporal'?'transient':kind==='acoustics'?'reverb':kind==='quality'?'quality':'moving';
    const d = examples[key];
    if (!d) {root.innerHTML='<p class="evidence-note">This GT example could not be loaded. Reload the page to try again.</p>';return;}
    const [task,title,description] = copy[key];
    const details = kind==='acoustics' ? 'The paper uses BERP RT60 estimates: dry below 0.3 s, reverberant above 0.5 s, and no credit for intermediate estimates. The joint score also checks semantic presence. This example and its reported score are preserved from the original project page; no sample-specific RT60 value has been inferred or invented here.' : kind==='quality' ? 'Perceptual quality uses AudioBox Aesthetics Production Quality on the original model scale. This example retains the 7.5 score displayed on the original project page. It is an illustrative output, not a verified GT recording, and was not rescored for this preview.' : kind==='semantics' ? 'These are recorded predictions from the GT semantic audit, not a fresh run in your browser. Single- and multi-source scoring accept the annotated label or its allowed equivalents among the top five predictions. Multi-source scores average the source hits. Soundscape uses top-three scene predictions.' : kind==='spatial' ? 'The original GT WAV and frame masks were processed with the released moving_targets and stereo_position functions. Visual positions use mask medians; direction is scored in one-second windows. Left: x < 0.45; center: 0.45 ≤ x < 0.55; right: x ≥ 0.55. The chart displays those observations, and is not an additional metric. Semantic recognition was not rerun for this preview, so the displayed result is directional agreement rather than the joint score.' : 'For the full temporal evaluation, source-specific masked video and extracted audio are passed to the alignment model, alongside the source semantic check. This static example lets you inspect the original GT inputs and mask. It contains no new semantic prediction or model-estimated offset.';
    root.innerHTML = (kind==='semantics'?`<div class="subtasks" role="group" aria-label="Semantic subtasks">${Object.entries(names).map(([k,name])=>`<button type="button" data-subtask="${k}" aria-pressed="${key===k}">${name}</button>`).join('')}</div>`:'')+`<article class="comparison-card gt-card"><div class="card-heading"><div><p class="task-label">${task}</p><h3>${title}</h3><p>${description}</p></div><a class="text-link" href="${d.recording_origin==='project_example'?d.source_page:'https://huggingface.co/datasets/singhsaksham/v2sa_bench/tree/main/pov/'+d.dimension}">${d.recording_origin==='project_example'?'Source example':'Dataset'} ↗</a></div><div class="comparison-body"><div class="scene"><div class="scene-video gt-scene" style="aspect-ratio:${d.width}/${d.height}"><video id="gt-video" muted playsinline preload="metadata" poster="${d.poster}" src="${d.video}" aria-label="Muted example video"></video>${d.positions?`<span class="source-label" id="gt-source-label">${esc(d.labels[0])}</span>`:''}${d.masked_video?'<button type="button" class="mask-switch" aria-pressed="false">Show source mask</button>':''}<span class="muted-label">Video muted · ${d.recording_origin==='project_example'?'example audio':'original GT audio'} below</span></div></div><div class="listening-panel">${kind==='semantics'?semanticEvidence(d):kind==='spatial'?spatialEvidence(d):kind==='acoustics'?acousticEvidence(d):kind==='quality'?qualityEvidence(d):temporalEvidence()}</div></div><div class="waveform-wrap"><p class="waveform-heading">${d.recording_origin==='project_example'?'Example audio':'Original GT audio'} · ${d.channels===1?'mono':d.channels+' channels played together'}</p><canvas class="gt-waveform" width="1100" height="${d.channels*65}" role="img" aria-label="Audio waveform, each channel shown separately"></canvas></div><div class="transport"><button id="gt-play" type="button" disabled aria-label="Play example">Play</button><label class="sr-only" for="gt-seek">Playback position in seconds</label><input id="gt-seek" type="range" min="0" max="${d.duration}" step="0.01" value="0" disabled><span id="gt-time">0:00 / 0:00</span></div><p class="media-status" role="status" id="gt-status">Loading example…</p><audio id="gt-audio" preload="metadata" src="${d.audio}"></audio><details class="scoring"><summary>How is this scored?</summary><div><p>${details}</p><p><a href="https://arxiv.org/abs/2611.40630">Metric definitions in the paper ↗</a></p></div></details></article>`;
    root.querySelectorAll('[data-subtask]').forEach(button=>button.addEventListener('click',()=>show('semantics',button.dataset.subtask)));
    dispose = mountPlayer(d);
  }
  function mountPlayer(d) {
    const video=root.querySelector('#gt-video'), audio=root.querySelector('#gt-audio');
    const play=root.querySelector('#gt-play'), seek=root.querySelector('#gt-seek'), clock=root.querySelector('#gt-time'), status=root.querySelector('#gt-status');
    const waveform=root.querySelector('.gt-waveform'), wc=waveform.getContext('2d');
    const chart=root.querySelector('.spatial-chart'), cc=chart?.getContext('2d');
    const overlay=root.querySelector('#gt-source-label');
    const controller=new AbortController();
    const on=(node,event,fn,opts={})=>node.addEventListener(event,fn,{...opts,signal:controller.signal});
    let playing=false, frame=0, operation=0, disposed=false, masked=false;
    const duration=()=>Math.min(Number.isFinite(audio.duration)?audio.duration:d.duration,Number.isFinite(video.duration)?video.duration:d.duration);
    const format=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
    function wave(t) {
      if(!wc)return;
      const w=waveform.width,h=waveform.height,band=h/d.channels;
      wc.clearRect(0,0,w,h);wc.fillStyle='#f7f8f4';wc.fillRect(0,0,w,h);
      const peak=Math.max(.001,...d.waveform.flat());
      d.waveform.forEach((values,c)=>{
        const mid=band*c+band/2; wc.strokeStyle='#e1e5dc';wc.beginPath();wc.moveTo(0,mid);wc.lineTo(w,mid);wc.stroke();
        wc.fillStyle=['#39705a','#417aa0'][c%2];
        values.forEach((v,i)=>{const amp=v/peak*(band/2-10);wc.fillRect(i/values.length*w,mid-amp,Math.max(1,w/values.length-1),Math.max(1,amp*2));});
        wc.fillStyle='#626962';wc.font='12px sans-serif';wc.fillText(d.channels===1?'Mono':c===0?'L':c===1?'R':`Ch ${c+1}`,7,band*c+14);
      });
      const x=Math.min(1,t/d.duration)*w;wc.fillStyle='#1d2521';wc.fillRect(x,0,2,h);
    }
    function spatial(t) {
      if(!cc)return;
      const w=chart.width,h=chart.height,left=40,right=w-16,top=18,bottom=h-32;
      const px=x=>left+x/d.duration*(right-left),py=y=>bottom-Math.max(0,Math.min(1,y))*(bottom-top);
      cc.clearRect(0,0,w,h);cc.fillStyle='#f7f8f4';cc.fillRect(0,0,w,h);cc.font='12px sans-serif';
      for(const [label,y] of [['R',1],['C',.5],['L',0]]){cc.fillStyle='#626962';cc.fillText(label,12,py(y)+4);cc.strokeStyle='#dfe5da';cc.beginPath();cc.moveTo(left,py(y));cc.lineTo(right,py(y));cc.stroke();}
      cc.fillStyle='#626962';cc.fillText('0 s',left,bottom+23);cc.fillText(`${Math.round(d.duration)} s`,right-28,bottom+23);
      cc.strokeStyle='#2d70ac';cc.lineWidth=2;cc.beginPath();let first=true;
      d.positions.forEach((p,i)=>{if(p[0]===null)return;const x=px(i/d.fps),y=py(p[0]);if(first){cc.moveTo(x,y);first=false;}else cc.lineTo(x,y);});cc.stroke();
      cc.strokeStyle='#b77f35';cc.setLineDash([7,5]);cc.beginPath();d.windows.forEach((v,i)=>{const x=px(v.index),y=py(v.audio_x);if(i===0)cc.moveTo(x,y);else cc.lineTo(x,y);cc.lineTo(px(v.index+1),y);});cc.stroke();cc.setLineDash([]);
      cc.strokeStyle='#202421';cc.lineWidth=1;cc.beginPath();cc.moveTo(px(t),top);cc.lineTo(px(t),bottom);cc.stroke();
      root.querySelectorAll('[data-window]').forEach(el=>el.classList.toggle('current',Number(el.dataset.window)===Math.floor(t)));
    }
    function draw(){
      const t=audio.currentTime;seek.value=t;clock.textContent=`${format(t)} / ${format(duration())}`;wave(t);spatial(t);
      if(overlay){const p=d.positions[Math.min(Math.floor(t*d.fps),d.positions.length-1)];overlay.hidden=!p||p[0]===null;if(!overlay.hidden){overlay.style.left=`${p[0]*100}%`;overlay.style.top=`${p[1]*100}%`;}}
    }
    function stop(){operation++;playing=false;audio.pause();video.pause();cancelAnimationFrame(frame);play.textContent='Play';play.setAttribute('aria-label','Play example');if(!disposed)draw();}
    function tick(){if(!playing||disposed)return;if(audio.currentTime>=duration()-.035||audio.ended){stop();return;}if(Math.abs(video.currentTime-audio.currentTime)>.12)video.currentTime=audio.currentTime;draw();frame=requestAnimationFrame(tick);}
    async function start(){
      const op=++operation;document.dispatchEvent(new CustomEvent('v2sa:playback',{detail:{owner:'walkthrough'}}));if(audio.currentTime>=duration()-.06){audio.currentTime=0;video.currentTime=0;}
      video.currentTime=audio.currentTime;
      try{await Promise.all([video.play(),audio.play()]);if(disposed||op!==operation)return;playing=true;play.textContent='Pause';play.setAttribute('aria-label','Pause example');status.textContent='';cancelAnimationFrame(frame);tick();}
      catch(error){if(disposed||op!==operation)return;stop();status.textContent='Playback could not start. Press Play to try again.';}
    }
    function ready(){if(audio.readyState>=1&&video.readyState>=1){play.disabled=false;seek.disabled=false;seek.max=duration();status.textContent='';draw();}}
    on(play,'click',()=>{if(playing||!audio.paused)stop();else start();});
    on(seek,'input',()=>{const t=Number(seek.value);audio.currentTime=t;if(video.readyState>=1)video.currentTime=t;draw();});
    for(const m of [audio,video]){on(m,'loadedmetadata',ready);on(m,'ended',stop);on(m,'error',()=>{stop();play.disabled=true;seek.disabled=true;status.textContent='This example could not be loaded. Reload the page to try again.';});}
    on(document,'v2sa:playback',event=>{if(event.detail?.owner!=='walkthrough')stop();});
    on(audio,'timeupdate',draw);on(document,'visibilitychange',()=>{if(document.hidden)stop();});
    const mask=root.querySelector('.mask-switch');
    if(mask)on(mask,'click',()=>{const t=audio.currentTime,resume=playing;stop();masked=!masked;play.disabled=true;seek.disabled=true;mask.disabled=true;mask.textContent=masked?'Show original video':'Show source mask';mask.setAttribute('aria-pressed',String(masked));video.src=masked?d.masked_video:d.video;on(video,'loadedmetadata',()=>{video.currentTime=t;audio.currentTime=t;mask.disabled=false;ready();if(resume)start();},{once:true});video.load();});
    ready();draw();
    return ()=>{stop();disposed=true;controller.abort();audio.removeAttribute('src');video.removeAttribute('src');audio.load();video.load();};
  }
  nav.forEach(button=>button.addEventListener('click',()=>show(button.dataset.dimension)));
  document.querySelectorAll('[data-dimension-link]').forEach(link=>link.addEventListener('click',()=>show(link.dataset.dimensionLink)));
  show('semantics');
})();
