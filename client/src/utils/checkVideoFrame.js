// Decode locally before the first upload request reserves a slot.
export function checkVideoFrame(file, signal) {
  if (signal.aborted || !file.size) return Promise.resolve('unavailable');
  return new Promise(resolve => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const timer = setTimeout(() => finish('timeout'), 12000);
    const cancel = () => finish('cancelled');
    function finish(result) {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      video.onerror = video.onloadeddata = null;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(result);
    }
    signal.addEventListener('abort', cancel, { once: true });
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onerror = () => finish('unavailable');
    video.onloadeddata = () => finish(video.videoWidth && video.videoHeight ? 'ready' : 'unavailable');
    video.src = url;
    video.load();
  });
}
