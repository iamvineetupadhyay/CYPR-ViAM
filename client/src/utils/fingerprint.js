/**
 * Client-Side Hardware Device Fingerprinting Engine
 * Generates an immutable, privacy-respecting hardware signature
 * without needing user MAC address or invasive permissions.
 *
 * Utilizes:
 * 1. 2D Canvas rendering typography & subtle GPU anti-aliasing variations
 * 2. WebGL graphics card vendor & unmasked renderer GPU strings
 * 3. Hardware concurrency (CPU cores) & memory tier
 * 4. Screen resolution, color depth & system timezone
 */

let cachedFingerprint = null;

export async function getDeviceFingerprint() {
  if (cachedFingerprint) return cachedFingerprint;

  if (typeof window === 'undefined') return 'server_render';

  const stored = localStorage.getItem('cypr_device_fingerprint');
  if (stored) {
    cachedFingerprint = stored;
    return stored;
  }

  try {
    const components = [];

    // 1. Hardware Concurrency & Screen Resolution
    components.push(`${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`);
    components.push(navigator.hardwareConcurrency || 4);
    components.push(navigator.deviceMemory || 4);
    components.push(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

    // 2. Canvas 2D Graphic Hash
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.textBaseline = 'top';
      ctx.font = '14px "Arial", sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#C08457';
      ctx.fillRect(12, 1, 62, 20);
      ctx.fillStyle = '#5C6B4A';
      ctx.fillText('CYPR-ViAM-FP-2026', 4, 17);
      ctx.fillStyle = 'rgba(192, 132, 87, 0.7)';
      ctx.fillText('CYPR-ViAM-FP-2026', 2, 15);
      components.push(canvas.toDataURL());
    }

    // 3. WebGL GPU Graphics Card Signature
    try {
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          components.push(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '');
          components.push(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
        }
      }
    } catch (e) {
      components.push('no_webgl');
    }

    // Hash with SHA-256
    const textData = components.join('###');
    const msgBuffer = new TextEncoder().encode(textData);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32);

    const fp = `dev_${hashHex}`;
    localStorage.setItem('cypr_device_fingerprint', fp);
    cachedFingerprint = fp;
    return fp;
  } catch (err) {
    const fallbackFp = 'dev_' + Math.random().toString(36).substring(2, 14);
    localStorage.setItem('cypr_device_fingerprint', fallbackFp);
    cachedFingerprint = fallbackFp;
    return fallbackFp;
  }
}
