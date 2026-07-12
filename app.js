(() => {
  'use strict';

  const VERSION = '0.1.0';
  const SHAPES = ['circle', 'oval', 'star', 'square', 'rectangle', 'triangle'];
  const INTRO_DURATION = 4700;
  const TAU = Math.PI * 2;

  const intro = document.getElementById('intro');
  const play = document.getElementById('play');
  const canvas = document.getElementById('bubbleCanvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const shapeButton = document.getElementById('shapeButton');
  const shapeIcon = document.getElementById('shapeIcon');

  let width = 0;
  let height = 0;
  let dpr = 1;
  let currentShapeIndex = 0;
  let bubbles = [];
  let particles = [];
  let backgroundSpecks = [];
  let lastTime = performance.now();
  let audioContext = null;
  let motionPermissionRequested = false;
  let tilt = { x: 0, y: 0, targetX: 0, targetY: 0 };
  let transitionInProgress = false;
  let introFinished = false;

  class Bubble {
    constructor(shape, options = {}) {
      this.shape = shape;
      this.depth = random(0.35, 1);
      this.baseSize = random(Math.max(24, width * 0.045), Math.max(48, width * 0.115));
      this.rx = this.baseSize;
      this.ry = this.baseSize;
      this.rotation = random(0, TAU);
      this.rotationSpeed = random(-0.16, 0.16);
      this.phase = random(0, TAU);
      this.wobble = random(0.7, 1.8);
      this.hue = random(0, 360);
      this.alpha = random(0.5, 0.88);
      this.dead = false;
      this.entering = Boolean(options.entering);
      this.scale = this.entering ? random(0.15, 0.42) : 1;
      this.targetScale = 1;

      this.configureDimensions();

      const speed = random(15, 38) * (0.65 + this.depth * 0.7);
      const angle = random(0, TAU);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed - random(4, 15);

      if (options.entering) {
        this.spawnFromEdge();
      } else {
        this.x = random(this.rx, width - this.rx);
        this.y = random(this.ry, height - this.ry);
      }
    }

    configureDimensions() {
      switch (this.shape) {
        case 'oval':
          this.rx = this.baseSize * random(1.05, 1.35);
          this.ry = this.baseSize * random(0.63, 0.82);
          break;
        case 'rectangle':
          this.rx = this.baseSize * random(1.05, 1.45);
          this.ry = this.baseSize * random(0.62, 0.82);
          break;
        case 'star':
          this.rx = this.ry = this.baseSize * 1.05;
          break;
        default:
          this.rx = this.ry = this.baseSize;
      }
    }

    spawnFromEdge() {
      const edge = Math.floor(random(0, 4));
      const pad = Math.max(this.rx, this.ry) * 1.5;
      if (edge === 0) {
        this.x = random(0, width);
        this.y = -pad;
        this.vy = Math.abs(this.vy) + random(12, 28);
      } else if (edge === 1) {
        this.x = width + pad;
        this.y = random(0, height);
        this.vx = -Math.abs(this.vx) - random(12, 28);
      } else if (edge === 2) {
        this.x = random(0, width);
        this.y = height + pad;
        this.vy = -Math.abs(this.vy) - random(12, 28);
      } else {
        this.x = -pad;
        this.y = random(0, height);
        this.vx = Math.abs(this.vx) + random(12, 28);
      }
    }

    update(dt, time) {
      const depthFactor = 0.35 + this.depth * 0.9;
      const driftX = tilt.x * 48 * depthFactor;
      const driftY = tilt.y * 38 * depthFactor;
      const waveX = Math.sin(time * 0.0007 * this.wobble + this.phase) * 5;
      const waveY = Math.cos(time * 0.00055 * this.wobble + this.phase) * 4;

      this.x += (this.vx + driftX + waveX) * dt;
      this.y += (this.vy + driftY + waveY) * dt;
      this.rotation += this.rotationSpeed * dt;

      if (this.entering) {
        this.scale += (this.targetScale - this.scale) * Math.min(1, dt * 4.8);
        if (Math.abs(this.scale - 1) < 0.02) this.entering = false;
      }

      const marginX = this.rx * this.scale;
      const marginY = this.ry * this.scale;

      if (this.x < marginX) {
        this.x = marginX;
        this.vx = Math.abs(this.vx) * random(0.86, 1.04);
      } else if (this.x > width - marginX) {
        this.x = width - marginX;
        this.vx = -Math.abs(this.vx) * random(0.86, 1.04);
      }

      if (this.y < marginY) {
        this.y = marginY;
        this.vy = Math.abs(this.vy) * random(0.86, 1.04);
      } else if (this.y > height - marginY) {
        this.y = height - marginY;
        this.vy = -Math.abs(this.vy) * random(0.86, 1.04);
      }
    }

    contains(px, py) {
      const cos = Math.cos(-this.rotation);
      const sin = Math.sin(-this.rotation);
      const dx = px - this.x;
      const dy = py - this.y;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const rx = this.rx * this.scale;
      const ry = this.ry * this.scale;

      if (this.shape === 'circle' || this.shape === 'oval') {
        return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1.12;
      }
      if (this.shape === 'square' || this.shape === 'rectangle') {
        return Math.abs(lx) <= rx * 1.08 && Math.abs(ly) <= ry * 1.08;
      }
      if (this.shape === 'triangle') {
        return pointInTriangle(
          lx, ly,
          0, -ry,
          rx, ry,
          -rx, ry
        );
      }
      return Math.hypot(lx, ly) <= Math.max(rx, ry) * 1.04;
    }

    draw(time) {
      const pulse = 1 + Math.sin(time * 0.0012 + this.phase) * 0.025;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.scale(this.scale * pulse, this.scale * pulse);

      const gradient = ctx.createRadialGradient(
        -this.rx * 0.32,
        -this.ry * 0.38,
        Math.max(1, this.baseSize * 0.03),
        0,
        0,
        Math.max(this.rx, this.ry) * 1.12
      );
      gradient.addColorStop(0, `hsla(${(this.hue + 24) % 360}, 100%, 92%, ${this.alpha * 0.92})`);
      gradient.addColorStop(0.12, `hsla(${this.hue}, 96%, 72%, ${this.alpha * 0.44})`);
      gradient.addColorStop(0.48, `hsla(${(this.hue + 88) % 360}, 96%, 60%, ${this.alpha * 0.15})`);
      gradient.addColorStop(0.78, `hsla(${(this.hue + 190) % 360}, 100%, 68%, ${this.alpha * 0.2})`);
      gradient.addColorStop(1, `hsla(${this.hue}, 100%, 76%, ${this.alpha * 0.42})`);

      drawShapePath(ctx, this.shape, this.rx, this.ry);
      ctx.fillStyle = gradient;
      ctx.shadowBlur = 18 + this.depth * 18;
      ctx.shadowColor = `hsla(${this.hue}, 100%, 68%, ${0.2 + this.depth * 0.16})`;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.2, this.baseSize * 0.025);
      const edge = ctx.createLinearGradient(-this.rx, -this.ry, this.rx, this.ry);
      edge.addColorStop(0, 'rgba(255,255,255,.78)');
      edge.addColorStop(0.28, `hsla(${(this.hue + 45) % 360},100%,80%,.58)`);
      edge.addColorStop(0.64, `hsla(${(this.hue + 210) % 360},100%,72%,.34)`);
      edge.addColorStop(1, 'rgba(255,255,255,.62)');
      ctx.strokeStyle = edge;
      ctx.stroke();

      ctx.globalCompositeOperation = 'screen';
      ctx.beginPath();
      ctx.ellipse(-this.rx * 0.3, -this.ry * 0.36, this.rx * 0.18, this.ry * 0.1, -0.42, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,.72)';
      ctx.fill();

      ctx.restore();
    }
  }

  class Particle {
    constructor(x, y, hue, burstScale = 1) {
      const angle = random(0, TAU);
      const speed = random(55, 210) * burstScale;
      this.x = x;
      this.y = y;
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.life = random(0.32, 0.72);
      this.maxLife = this.life;
      this.size = random(1.8, 5.8) * burstScale;
      this.hue = hue + random(-30, 30);
    }

    update(dt) {
      this.life -= dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(0.04, dt);
      this.vy *= Math.pow(0.04, dt);
      this.size *= Math.pow(0.13, dt);
    }

    draw() {
      const alpha = Math.max(0, this.life / this.maxLife);
      ctx.beginPath();
      ctx.arc(this.x, this.y, Math.max(0.35, this.size), 0, TAU);
      ctx.fillStyle = `hsla(${this.hue},100%,78%,${alpha})`;
      ctx.shadowBlur = 9;
      ctx.shadowColor = `hsla(${this.hue},100%,70%,${alpha * 0.7})`;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function init() {
    resize();
    updateShapeIcon();
    createBackgroundSpecks();
    createBubbleSet(false);
    bindEvents();
    requestAnimationFrame(loop);

    window.setTimeout(() => {
      introFinished = true;
      play.classList.add('is-active');
      play.setAttribute('aria-hidden', 'false');
      intro.classList.add('is-hidden');
    }, INTRO_DURATION);
  }

  function resize() {
    const previousWidth = width || window.innerWidth;
    const previousHeight = height || window.innerHeight;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (bubbles.length) {
      const sx = width / previousWidth;
      const sy = height / previousHeight;
      bubbles.forEach((bubble) => {
        bubble.x *= sx;
        bubble.y *= sy;
      });
    }

    createBackgroundSpecks();
    ensureBubbleCount();
  }

  function desiredBubbleCount() {
    const area = width * height;
    return clamp(Math.round(area / 27000), 14, 42);
  }

  function createBubbleSet(entering) {
    bubbles = [];
    const count = desiredBubbleCount();
    for (let i = 0; i < count; i += 1) {
      const bubble = new Bubble(SHAPES[currentShapeIndex], { entering });
      if (entering) {
        bubble.scale = random(0.05, 0.2);
      }
      bubbles.push(bubble);
    }
  }

  function ensureBubbleCount() {
    const count = desiredBubbleCount();
    while (bubbles.length < count) {
      bubbles.push(new Bubble(SHAPES[currentShapeIndex], { entering: true }));
    }
    if (bubbles.length > count) bubbles.length = count;
  }

  function createBackgroundSpecks() {
    const count = clamp(Math.round((width * height) / 18000), 28, 90);
    backgroundSpecks = Array.from({ length: count }, () => ({
      x: random(0, width),
      y: random(0, height),
      radius: random(0.4, 1.6),
      depth: random(0.1, 1),
      phase: random(0, TAU),
      alpha: random(0.08, 0.34)
    }));
  }

  function bindEvents() {
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('orientationchange', () => window.setTimeout(resize, 200), { passive: true });

    canvas.addEventListener('pointerdown', handlePointer, { passive: false });
    shapeButton.addEventListener('pointerdown', (event) => event.stopPropagation());
    shapeButton.addEventListener('click', cycleShape);

    document.addEventListener('visibilitychange', () => {
      lastTime = performance.now();
    });
  }

  function handlePointer(event) {
    event.preventDefault();
    unlockAudio();
    requestMotionPermission();

    if (!introFinished) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    let popped = false;
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const bubble = bubbles[i];
      if (!bubble.dead && bubble.contains(x, y)) {
        popBubble(bubble, 1);
        popped = true;
      }
    }

    if (!popped) {
      createTapRipple(x, y);
    }
  }

  function popBubble(bubble, burstScale = 1, playSound = true) {
    if (bubble.dead) return;
    bubble.dead = true;
    const particleCount = Math.round(random(8, 15) * burstScale);
    for (let i = 0; i < particleCount; i += 1) {
      particles.push(new Particle(bubble.x, bubble.y, bubble.hue, burstScale));
    }
    if (playSound) playPop(bubble.baseSize);

    if (!transitionInProgress) {
      window.setTimeout(() => {
        const index = bubbles.indexOf(bubble);
        if (index !== -1) {
          bubbles.splice(index, 1, new Bubble(SHAPES[currentShapeIndex], { entering: true }));
        }
      }, random(70, 180));
    }
  }

  function createTapRipple(x, y) {
    for (let i = 0; i < 3; i += 1) {
      particles.push(new Particle(x, y, random(180, 320), 0.45));
    }
  }

  function cycleShape() {
    if (transitionInProgress) return;
    unlockAudio();
    requestMotionPermission();
    transitionInProgress = true;
    currentShapeIndex = (currentShapeIndex + 1) % SHAPES.length;
    updateShapeIcon();

    const ordered = [...bubbles].sort((a, b) => a.x - b.x);
    ordered.forEach((bubble, index) => {
      window.setTimeout(() => {
        popBubble(bubble, 1.15, index % 3 === 0);
      }, index * 24);
    });

    window.setTimeout(() => {
      createBubbleSet(true);
      transitionInProgress = false;
    }, ordered.length * 24 + 260);
  }

  function updateShapeIcon() {
    const nextShape = SHAPES[(currentShapeIndex + 1) % SHAPES.length];
    shapeButton.setAttribute('aria-label', `Change floating shapes to ${nextShape}s`);
    shapeIcon.style.width = '42%';
    shapeIcon.style.height = '42%';
    shapeIcon.style.borderRadius = '50%';
    shapeIcon.style.clipPath = 'none';
    shapeIcon.style.transform = 'rotate(0deg)';

    if (nextShape === 'oval') {
      shapeIcon.style.width = '52%';
      shapeIcon.style.height = '34%';
    } else if (nextShape === 'star') {
      shapeIcon.style.border = 'none';
      shapeIcon.style.background = 'rgba(255,255,255,.92)';
      shapeIcon.style.clipPath = 'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 94%,50% 72%,21% 94%,32% 57%,2% 35%,39% 35%)';
    } else {
      shapeIcon.style.border = '2px solid rgba(255,255,255,.9)';
      shapeIcon.style.background = 'transparent';
    }

    if (nextShape === 'square') {
      shapeIcon.style.borderRadius = '20%';
    } else if (nextShape === 'rectangle') {
      shapeIcon.style.width = '53%';
      shapeIcon.style.height = '34%';
      shapeIcon.style.borderRadius = '18%';
    } else if (nextShape === 'triangle') {
      shapeIcon.style.border = 'none';
      shapeIcon.style.background = 'rgba(255,255,255,.92)';
      shapeIcon.style.clipPath = 'polygon(50% 4%,96% 92%,4% 92%)';
    }
  }

  function requestMotionPermission() {
    if (motionPermissionRequested) return;
    motionPermissionRequested = true;

    const attach = () => {
      window.addEventListener('deviceorientation', handleOrientation, true);
    };

    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission()
        .then((state) => {
          if (state === 'granted') attach();
        })
        .catch(() => {
          // The experience continues with automatic drift.
        });
    } else if ('DeviceOrientationEvent' in window) {
      attach();
    }
  }

  function handleOrientation(event) {
    const gamma = clamp(event.gamma || 0, -35, 35);
    const beta = clamp((event.beta || 0) - 45, -35, 35);
    tilt.targetX = gamma / 35;
    tilt.targetY = beta / 35;
  }

  function unlockAudio() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioContext = new AudioCtx();
    }
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  }

  function playPop(size = 50) {
    if (!audioContext || audioContext.state !== 'running') return;

    const now = audioContext.currentTime;
    const duration = random(0.055, 0.095);
    const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * duration), audioContext.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < data.length; i += 1) {
      const t = i / data.length;
      const envelope = Math.pow(1 - t, 4.5);
      const click = (Math.random() * 2 - 1) * envelope;
      const tone = Math.sin(TAU * (95 + size * 1.9) * (i / audioContext.sampleRate)) * envelope * 0.33;
      data[i] = (click * 0.88 + tone) * 0.7;
    }

    const source = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();

    source.buffer = buffer;
    source.playbackRate.value = random(0.92, 1.09);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(random(650, 1100), now);
    filter.Q.setValueAtTime(random(0.45, 0.9), now);
    gain.gain.setValueAtTime(random(0.12, 0.2), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  function loop(time) {
    const dt = Math.min(0.034, Math.max(0.001, (time - lastTime) / 1000));
    lastTime = time;

    tilt.x += (tilt.targetX - tilt.x) * Math.min(1, dt * 4.2);
    tilt.y += (tilt.targetY - tilt.y) * Math.min(1, dt * 4.2);

    drawBackground(time, dt);

    bubbles.forEach((bubble) => {
      if (!bubble.dead) {
        bubble.update(dt, time);
        bubble.draw(time);
      }
    });

    particles = particles.filter((particle) => particle.life > 0);
    particles.forEach((particle) => {
      particle.update(dt);
      particle.draw();
    });

    requestAnimationFrame(loop);
  }

  function drawBackground(time, dt) {
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#02040a');
    bg.addColorStop(0.5, '#090d19');
    bg.addColorStop(1, '#03050b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const glowX = width * (0.22 + tilt.x * 0.04);
    const glowY = height * (0.2 + tilt.y * 0.04);
    const glow = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, Math.max(width, height) * 0.7);
    glow.addColorStop(0, 'rgba(91, 70, 255, .13)');
    glow.addColorStop(0.55, 'rgba(20, 132, 190, .055)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    for (const speck of backgroundSpecks) {
      const parallaxX = tilt.x * 18 * speck.depth;
      const parallaxY = tilt.y * 14 * speck.depth;
      speck.y -= dt * (2 + speck.depth * 6);
      if (speck.y < -4) {
        speck.y = height + 4;
        speck.x = random(0, width);
      }
      const shimmer = 0.55 + Math.sin(time * 0.001 + speck.phase) * 0.45;
      ctx.beginPath();
      ctx.arc(speck.x + parallaxX, speck.y + parallaxY, speck.radius, 0, TAU);
      ctx.fillStyle = `rgba(205,232,255,${speck.alpha * shimmer})`;
      ctx.fill();
    }
  }

  function drawShapePath(context, shape, rx, ry) {
    context.beginPath();

    if (shape === 'circle' || shape === 'oval') {
      context.ellipse(0, 0, rx, ry, 0, 0, TAU);
      return;
    }

    if (shape === 'square' || shape === 'rectangle') {
      roundedRectPath(context, -rx, -ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.26);
      return;
    }

    if (shape === 'triangle') {
      const radius = Math.min(rx, ry) * 0.2;
      roundedPolygonPath(context, [
        { x: 0, y: -ry },
        { x: rx, y: ry },
        { x: -rx, y: ry }
      ], radius);
      return;
    }

    const points = [];
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / spikes;
      const radius = i % 2 === 0 ? rx : rx * 0.47;
      points.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
    }
    roundedPolygonPath(context, points, rx * 0.11);
  }

  function roundedRectPath(context, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    context.moveTo(x + radius, y);
    context.lineTo(x + w - radius, y);
    context.quadraticCurveTo(x + w, y, x + w, y + radius);
    context.lineTo(x + w, y + h - radius);
    context.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    context.lineTo(x + radius, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
  }

  function roundedPolygonPath(context, points, radius) {
    const len = points.length;
    const insetPoints = [];

    for (let i = 0; i < len; i += 1) {
      const prev = points[(i - 1 + len) % len];
      const curr = points[i];
      const next = points[(i + 1) % len];
      insetPoints.push({
        start: moveToward(curr, prev, radius),
        end: moveToward(curr, next, radius),
        corner: curr
      });
    }

    context.moveTo(insetPoints[0].end.x, insetPoints[0].end.y);
    for (let i = 1; i <= len; i += 1) {
      const p = insetPoints[i % len];
      context.lineTo(p.start.x, p.start.y);
      context.quadraticCurveTo(p.corner.x, p.corner.y, p.end.x, p.end.y);
    }
    context.closePath();
  }

  function moveToward(from, to, distance) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const amount = Math.min(distance, length / 2);
    return { x: from.x + (dx / length) * amount, y: from.y + (dy / length) * amount };
  }

  function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
    const v0x = cx - ax;
    const v0y = cy - ay;
    const v1x = bx - ax;
    const v1y = by - ay;
    const v2x = px - ax;
    const v2y = py - ay;
    const dot00 = v0x * v0x + v0y * v0y;
    const dot01 = v0x * v1x + v0y * v1y;
    const dot02 = v0x * v2x + v0y * v2y;
    const dot11 = v1x * v1x + v1y * v1y;
    const dot12 = v1x * v2x + v1y * v2y;
    const invDenom = 1 / (dot00 * dot11 - dot01 * dot01 || 1);
    const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
    const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
    return u >= -0.06 && v >= -0.06 && u + v <= 1.08;
  }

  function random(min, max) {
    return Math.random() * (max - min) + min;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  console.info(`DARKMODE BUBBLES v${VERSION}`);
  init();
})();
