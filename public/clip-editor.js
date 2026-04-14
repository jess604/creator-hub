// ============================================
// Video Clip Editor - Real video-to-TikTok converter
// Uses Canvas API + MediaRecorder for in-browser processing
// ============================================

const clipEditor = {
  // State
  sourceVideo: null,
  sourceFile: null,
  duration: 0,
  clipStart: 0,
  clipEnd: 15,
  cropX: 0, // 0 = center
  cropPreset: 'center',
  textStyle: 'bold',
  overlays: { hook: '', caption: '', watermark: '', watermarkPos: 'bottom-right', cta: '' },
  previewRAF: null,
  exportBlob: null,
  currentStep: 1,

  // Initialize
  init() {
    const dropzone = document.getElementById('clip-dropzone');
    if (!dropzone) return;

    // Drag and drop
    dropzone.addEventListener('click', () => document.getElementById('clip-upload').click());
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('border-brand-400', 'bg-brand-50/30'); });
    dropzone.addEventListener('dragleave', () => { dropzone.classList.remove('border-brand-400', 'bg-brand-50/30'); });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-brand-400', 'bg-brand-50/30');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('video/')) {
        this.handleUpload(file);
      }
    });
  },

  // Handle file upload
  handleUpload(file) {
    if (!file) return;
    this.sourceFile = file;

    const video = document.getElementById('clip-source-video');
    video.src = URL.createObjectURL(file);
    video.muted = true;

    video.onloadedmetadata = () => {
      this.sourceVideo = video;
      this.duration = video.duration;
      this.clipStart = 0;
      this.clipEnd = Math.min(15, this.duration);

      // Update range sliders
      const startSlider = document.getElementById('clip-start');
      const endSlider = document.getElementById('clip-end');
      startSlider.max = this.duration;
      endSlider.max = this.duration;
      startSlider.value = 0;
      endSlider.value = this.clipEnd;

      document.getElementById('clip-src-duration').textContent = this.formatTime(this.duration);
      this.updateRange();
      this.goToStep(2);
      this.startPreviewLoop();
    };
  },

  // Format seconds to M:SS
  formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  },

  // Update range slider display
  updateRange() {
    const startSlider = document.getElementById('clip-start');
    const endSlider = document.getElementById('clip-end');
    let s = parseFloat(startSlider.value);
    let e = parseFloat(endSlider.value);

    // Enforce minimum 3s clip, maximum 60s
    if (e - s < 3) {
      if (this._lastChanged === 'start') {
        e = Math.min(s + 3, this.duration);
        endSlider.value = e;
      } else {
        s = Math.max(e - 3, 0);
        startSlider.value = s;
      }
    }
    if (e - s > 60) {
      e = s + 60;
      endSlider.value = e;
    }

    this.clipStart = s;
    this.clipEnd = e;
    const clipDur = e - s;

    // Update fill bar
    const pctStart = (s / this.duration) * 100;
    const pctEnd = (e / this.duration) * 100;
    const fill = document.getElementById('clip-range-fill');
    fill.style.left = pctStart + '%';
    fill.style.width = (pctEnd - pctStart) + '%';

    document.getElementById('clip-range-display').textContent =
      this.formatTime(s) + ' - ' + this.formatTime(e) + ' (' + Math.round(clipDur) + 's)';

    // Track which slider was moved last
    startSlider.oninput = () => { this._lastChanged = 'start'; this.updateRange(); };
    endSlider.oninput = () => { this._lastChanged = 'end'; this.updateRange(); };
  },

  // Play the selected range
  playPreview() {
    const video = this.sourceVideo;
    if (!video) return;
    video.currentTime = this.clipStart;
    video.muted = false;
    video.play();

    const checkEnd = () => {
      if (video.currentTime >= this.clipEnd) {
        video.pause();
        video.muted = true;
      } else {
        requestAnimationFrame(checkEnd);
      }
    };
    requestAnimationFrame(checkEnd);
  },

  seekStart() {
    if (this.sourceVideo) {
      this.sourceVideo.currentTime = this.clipStart;
    }
  },

  // Crop presets
  setCropPreset(preset, btn) {
    this.cropPreset = preset;
    // Toggle button active state
    btn.parentElement.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  },

  // Text style
  setTextStyle(style, btn) {
    this.textStyle = style;
    btn.parentElement.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  },

  // Update overlay values from inputs
  updateOverlays() {
    this.overlays.hook = document.getElementById('clip-hook-text')?.value || '';
    this.overlays.caption = document.getElementById('clip-caption-text')?.value || '';
    this.overlays.watermark = document.getElementById('clip-watermark')?.value || '';
    this.overlays.watermarkPos = document.getElementById('clip-watermark-pos')?.value || 'bottom-right';
    this.overlays.cta = document.getElementById('clip-cta')?.value || '';
  },

  // Continuous preview loop - draws video frame to canvas in 9:16 crop
  startPreviewLoop() {
    if (this.previewRAF) cancelAnimationFrame(this.previewRAF);

    const draw = () => {
      this.drawFrame('clip-preview-canvas', false);
      this.drawFrame('clip-final-canvas', true);
      this.previewRAF = requestAnimationFrame(draw);
    };
    draw();
  },

  // Draw a single frame to canvas
  drawFrame(canvasId, withOverlays) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !this.sourceVideo) return;
    const ctx = canvas.getContext('2d');
    const video = this.sourceVideo;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;

    const cw = canvas.width;   // 360
    const ch = canvas.height;  // 640
    const targetRatio = 9 / 16;
    const videoRatio = vw / vh;

    let sx, sy, sw, sh;

    if (videoRatio > targetRatio) {
      // Video is wider than 9:16 - crop sides
      sh = vh;
      sw = vh * targetRatio;
      sy = 0;

      switch (this.cropPreset) {
        case 'left': sx = 0; break;
        case 'right': sx = vw - sw; break;
        case 'auto':
        case 'center':
        default: sx = (vw - sw) / 2; break;
      }
    } else {
      // Video is taller than 9:16 - crop top/bottom
      sw = vw;
      sh = vw / targetRatio;
      sx = 0;
      sy = (vh - sh) / 2;
    }

    // Clear and draw cropped video
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, cw, ch);

    // Draw overlays
    if (withOverlays) {
      this._drawOverlays(ctx, cw, ch);
    }
  },

  _drawOverlays(ctx, w, h) {
    const style = this.textStyle;

    const applyTextStyle = (ctx, fontSize) => {
      ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      switch (style) {
        case 'outline':
          ctx.fillStyle = 'white';
          ctx.strokeStyle = 'black';
          ctx.lineWidth = 3;
          ctx.lineJoin = 'round';
          break;
        case 'shadow':
          ctx.fillStyle = 'white';
          ctx.shadowColor = 'rgba(0,0,0,0.8)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetX = 2;
          ctx.shadowOffsetY = 2;
          break;
        case 'box':
          ctx.fillStyle = 'white';
          break;
        case 'bold':
        default:
          ctx.fillStyle = 'white';
          ctx.shadowColor = 'rgba(0,0,0,0.5)';
          ctx.shadowBlur = 4;
          break;
      }
    };

    const drawBoxText = (text, x, y, fontSize) => {
      if (style === 'box') {
        ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
        const metrics = ctx.measureText(text);
        const padding = 8;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.beginPath();
        const bx = x - metrics.width / 2 - padding;
        const by = y - fontSize + 2;
        const bw = metrics.width + padding * 2;
        const bh = fontSize + padding;
        ctx.roundRect(bx, by, bw, bh, 6);
        ctx.fill();
        ctx.fillStyle = 'white';
      }
    };

    const resetShadow = () => {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    };

    // Hook text (top)
    if (this.overlays.hook) {
      applyTextStyle(ctx, 18);
      const y = 60;
      drawBoxText(this.overlays.hook, w / 2, y, 18);
      if (style === 'outline') {
        ctx.strokeText(this.overlays.hook, w / 2, y);
      }
      ctx.fillText(this.overlays.hook, w / 2, y);
      resetShadow();
    }

    // Caption (bottom center)
    if (this.overlays.caption) {
      applyTextStyle(ctx, 16);
      const lines = this._wrapText(ctx, this.overlays.caption, w - 40);
      let y = h - 120 - (lines.length - 1) * 22;
      lines.forEach(line => {
        drawBoxText(line, w / 2, y, 16);
        if (style === 'outline') ctx.strokeText(line, w / 2, y);
        ctx.fillText(line, w / 2, y);
        y += 22;
      });
      resetShadow();
    }

    // CTA banner
    if (this.overlays.cta) {
      const bannerH = 36;
      const bannerY = h - 60;
      ctx.fillStyle = 'rgba(66, 99, 235, 0.9)';
      ctx.beginPath();
      ctx.roundRect(20, bannerY, w - 40, bannerH, 8);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.overlays.cta, w / 2, bannerY + 23);
      resetShadow();
    }

    // Watermark
    if (this.overlays.watermark) {
      ctx.font = '12px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 2;
      const pos = this.overlays.watermarkPos;
      let wx, wy;
      if (pos.includes('right')) { ctx.textAlign = 'right'; wx = w - 16; }
      else { ctx.textAlign = 'left'; wx = 16; }
      if (pos.includes('top')) { wy = 30; }
      else { wy = h - 16; }
      ctx.fillText(this.overlays.watermark, wx, wy);
      resetShadow();
    }
  },

  _wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = words[0] || '';

    for (let i = 1; i < words.length; i++) {
      const testLine = currentLine + ' ' + words[i];
      if (ctx.measureText(testLine).width > maxWidth) {
        lines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = testLine;
      }
    }
    lines.push(currentLine);
    return lines;
  },

  // Step navigation
  goToStep(step) {
    this.currentStep = step;

    // Hide all panels
    document.querySelectorAll('.clip-panel').forEach(p => p.classList.add('hidden'));
    document.getElementById('clip-step-' + step)?.classList.remove('hidden');

    // Update step indicators
    document.querySelectorAll('.clip-step').forEach(s => {
      const sNum = parseInt(s.dataset.step);
      s.classList.remove('active', 'done');
      if (sNum === step) s.classList.add('active');
      else if (sNum < step) s.classList.add('done');
    });

    // Start export if step 4
    if (step === 4) {
      this.startExport();
    }
  },

  // Export: record canvas as video
  async startExport() {
    document.getElementById('export-ready').classList.add('hidden');
    document.getElementById('export-processing').classList.remove('hidden');

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');

    const video = this.sourceVideo;
    const clipDur = this.clipEnd - this.clipStart;
    const fps = 30;
    const totalFrames = Math.ceil(clipDur * fps);

    // Use MediaRecorder on the canvas stream
    const stream = canvas.captureStream(fps);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 });
    const chunks = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const exportDone = new Promise(resolve => {
      recorder.onstop = () => resolve();
    });

    recorder.start();

    // Render frames by seeking through the video
    video.muted = true;
    video.pause();

    for (let i = 0; i < totalFrames; i++) {
      const time = this.clipStart + (i / fps);
      video.currentTime = time;

      // Wait for the video to seek to the frame
      await new Promise(resolve => {
        const onSeeked = () => { video.removeEventListener('seeked', onSeeked); resolve(); };
        video.addEventListener('seeked', onSeeked);
      });

      // Draw the cropped frame at export resolution
      this._drawExportFrame(ctx, canvas.width, canvas.height, video);

      // Update progress
      const pct = Math.round(((i + 1) / totalFrames) * 100);
      document.getElementById('export-progress').style.width = pct + '%';
      document.getElementById('export-percent').textContent = pct + '%';

      // Yield to keep UI responsive
      if (i % 5 === 0) await new Promise(r => setTimeout(r, 0));
    }

    recorder.stop();
    await exportDone;

    this.exportBlob = new Blob(chunks, { type: mimeType });

    // Show result
    document.getElementById('export-processing').classList.add('hidden');
    document.getElementById('export-ready').classList.remove('hidden');
    document.getElementById('export-duration').textContent = Math.round(clipDur) + 's';
  },

  _drawExportFrame(ctx, w, h, video) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const targetRatio = 9 / 16;
    const videoRatio = vw / vh;

    let sx, sy, sw, sh;
    if (videoRatio > targetRatio) {
      sh = vh; sw = vh * targetRatio; sy = 0;
      switch (this.cropPreset) {
        case 'left': sx = 0; break;
        case 'right': sx = vw - sw; break;
        default: sx = (vw - sw) / 2;
      }
    } else {
      sw = vw; sh = vw / targetRatio; sx = 0; sy = (vh - sh) / 2;
    }

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);

    // Scale overlays for 1080x1920
    const scale = w / 360;
    ctx.save();
    ctx.scale(scale, scale);
    this._drawOverlays(ctx, 360, 640);
    ctx.restore();
  },

  // Download the exported clip
  downloadClip() {
    if (!this.exportBlob) return;
    const url = URL.createObjectURL(this.exportBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tiktok-clip-' + Date.now() + '.webm';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  // Reset to start
  reset() {
    if (this.previewRAF) cancelAnimationFrame(this.previewRAF);
    this.sourceVideo = null;
    this.sourceFile = null;
    this.exportBlob = null;
    this.duration = 0;
    this.overlays = { hook: '', caption: '', watermark: '', watermarkPos: 'bottom-right', cta: '' };

    // Clear inputs
    ['clip-hook-text', 'clip-caption-text', 'clip-watermark', 'clip-cta'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

    document.getElementById('clip-upload').value = '';
    this.goToStep(1);
  }
};

// Init on DOM ready
document.addEventListener('DOMContentLoaded', () => clipEditor.init());
