(() => {
  const video = document.getElementById('scene-video');
  if (!video) return;
  const audios = {a: document.getElementById('audio-a'), b: document.getElementById('audio-b')};
  const buttons = [...document.querySelectorAll('[data-output]')];
  const play = document.getElementById('play-toggle');
  const timeline = document.getElementById('timeline');
  const clock = document.getElementById('playback-time');
  const status = document.getElementById('media-status');
  const note = document.getElementById('output-note');
  const canvas = document.getElementById('energy-map');
  const ctx = canvas.getContext('2d');
  const media = [video, ...Object.values(audios)];
  let active = 'a', running = false, frame = 0, operation = 0;
  const series = window.spatialEnergyData || {};
  const palette = [[23,25,34],[42,31,92],[123,42,140],[216,69,106],[245,154,60],[253,231,176]];
  function color(v) {
    const x = Math.max(0, Math.min(.999, v)) * (palette.length - 1), i = Math.floor(x);
    return `rgb(${palette[i].map((c,j) => Math.round(c + (palette[i+1][j]-c)*(x-i))).join(',')})`;
  }
  const duration = () => Math.min(...media.map(m => Number.isFinite(m.duration) ? m.duration : Infinity));
  const format = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
  function draw() {
    const t = audios[active].currentTime;
    const d = duration();
    timeline.value = t;
    clock.textContent = `${format(t)} / ${Number.isFinite(d) ? format(d) : '0:00'}`;
    if (!ctx) return;
    ctx.fillStyle = '#171922'; ctx.fillRect(0,0,canvas.width,canvas.height);
    const data = series[`spatial_static-sample-0${active === 'a' ? 1 : 2}`];
    if (!data?.map?.length || !data?.location?.length) return;
    const i = Math.min(Math.floor(t * 30000/1001),data.map.length-1);
    const bins = data.map[i], w = canvas.width / bins.length;
    bins.forEach((v,b) => {ctx.fillStyle = color(v); ctx.fillRect(b*w,0,Math.ceil(w),canvas.height);});
    const x = Math.max(0,Math.min(1,data.location[Math.min(i,data.location.length-1)]))*canvas.width;
    ctx.fillStyle = '#fff'; ctx.fillRect(x-1.5,0,3,canvas.height);
  }
  function pause() {
    running = false; operation++;
    media.forEach(m => m.pause()); cancelAnimationFrame(frame);
    play.textContent = 'Play'; play.setAttribute('aria-label','Play comparison');
    draw();
  }
  function seek(t) {
    media.forEach(m => { if (m.readyState >= 1) m.currentTime = t; });
    draw();
  }
  function tick() {
    if (!running) return;
    const audio = audios[active];
    if (audio.currentTime >= duration()-.04 || audio.ended) { pause(); return; }
    if (Math.abs(video.currentTime-audio.currentTime)>.12) video.currentTime = audio.currentTime;
    draw(); frame = requestAnimationFrame(tick);
  }
  async function start() {
    const op = ++operation;
    document.dispatchEvent(new CustomEvent('v2sa:playback', {detail:{owner:'comparison'}}));
    if (audios[active].currentTime >= duration()-.08) seek(0);
    video.currentTime = audios[active].currentTime;
    try {
      await Promise.all([video.play(),audios[active].play()]);
      if (op !== operation) return;
      running = true; play.textContent = 'Pause'; play.setAttribute('aria-label','Pause comparison');
      status.textContent = ''; cancelAnimationFrame(frame); tick();
    } catch (error) {
      if (op !== operation) return;
      pause(); status.textContent = 'Playback could not start. Press Play to try again, or open all spatial examples.';
    }
  }
  function ready() {
    if (!media.every(m => m.readyState >= 1)) return;
    const d = duration();
    if (!Number.isFinite(d) || d <= 0) return;
    timeline.max = d; timeline.disabled = false; play.disabled = false;
    status.textContent = ''; draw();
  }
  play.addEventListener('click',() => { if (running || !audios[active].paused) pause(); else start(); });
  timeline.addEventListener('input',() => seek(Number(timeline.value)));
  buttons.forEach(button => button.addEventListener('click',() => {
    if (button.dataset.output === active) return;
    const t = audios[active].currentTime, resume = running;
    pause(); active = button.dataset.output; seek(t);
    buttons.forEach(b => b.setAttribute('aria-pressed',String(b === button)));
    note.textContent = active === 'a'
      ? 'Output A has a reported spatial score of 0.0. Listen for where the tabla is heard relative to its visible position.'
      : 'Output B has a reported spatial score of 1.0. Compare the heard direction with the tabla on the right.';
    draw(); if (resume) start();
  }));
  media.forEach(m => {
    m.addEventListener('loadedmetadata',ready);
    m.addEventListener('ended',pause);
    m.addEventListener('error',() => {pause(); play.disabled=true; timeline.disabled=true; status.textContent='The example could not be loaded. Open all spatial examples or reload the page.';});
  });
  audios.a.addEventListener('timeupdate',draw); audios.b.addEventListener('timeupdate',draw);
  document.addEventListener('v2sa:playback', event => {if(event.detail?.owner !== 'comparison') pause();});
  document.addEventListener('visibilitychange',() => {if (document.hidden) pause();});
  ready(); draw();
})();
