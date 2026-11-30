(() => {
  const samples = [...document.querySelectorAll('.sample')];
  const videos = [...document.querySelectorAll('video')];
  for (const video of videos) {
    video.addEventListener('play', () => {
      for (const other of videos) if (other !== video) other.pause();
    });
  }
  if (!samples.length) return;
  const stops = [
    [23, 25, 34], [42, 31, 92], [123, 42, 140],
    [216, 69, 106], [245, 154, 60], [253, 231, 176],
  ];

  function color(value) {
    const scaled = Math.min(0.999, Math.max(0, value)) * (stops.length - 1);
    const index = Math.floor(scaled);
    const mix = scaled - index;
    const rgb = stops[index].map((part, channel) =>
      Math.round(part * (1 - mix) + stops[index + 1][channel] * mix)
    );
    return `rgb(${rgb.join(',')})`;
  }

  const data = window.spatialEnergyData || {};
  for (const sample of samples) {
    const video = sample.querySelector('video');
    const canvas = sample.querySelector('canvas');
    const context = canvas.getContext('2d');
    const frames = data[sample.id]?.map;
    const locations = data[sample.id]?.location;
    if (!frames?.length || !locations?.length || !context) continue;
    let animationFrame = 0;

    const update = () => {
      const index = Math.min(Math.floor(video.currentTime * 30000 / 1001), frames.length - 1);
      const values = frames[index];
      context.fillStyle = '#171922';
      context.fillRect(0, 0, canvas.width, canvas.height);
      for (let bin = 0; bin < values.length; bin++) {
        context.fillStyle = color(values[bin]);
        context.fillRect(bin * 2, 2, 2, canvas.height - 4);
      }
      const location = Math.round(locations[index] * 120);
      context.fillStyle = '#fff';
      context.fillRect(location - 1, 2, 3, canvas.height - 4);
    };

    const animate = () => {
      update();
      if (!video.paused && !video.ended) animationFrame = requestAnimationFrame(animate);
    };

    video.addEventListener('timeupdate', update);
    video.addEventListener('seeked', update);
    video.addEventListener('play', () => {
      cancelAnimationFrame(animationFrame);
      animate();
    });
    video.addEventListener('pause', () => cancelAnimationFrame(animationFrame));
    update();
  }
})();
