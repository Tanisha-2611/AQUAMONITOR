/**
 * Underwater Atmosphere & Animation Engine
 * Dynamically spawns and orchestrates swimming fish, rising bubbles, and marine particles.
 */

class UnderwaterFXEngine {
  constructor() {
    this.stage = document.getElementById('underwater-stage');
    this.fishContainer = document.getElementById('fish-container');
    this.bubblesContainer = document.getElementById('bubbles-container');
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  init() {
    if (!this.stage) return;
    this.createCausticRays();
    this.spawnFishSchool();
    this.spawnBubbles();
    this.spawnMarineSnow();

    // Listen for reduced motion changes
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => {
      this.reducedMotion = e.matches;
      if (this.reducedMotion) {
        this.clearDynamicElements();
      } else {
        this.spawnFishSchool();
        this.spawnBubbles();
      }
    });
  }

  createCausticRays() {
    // Light rays are primarily styled via CSS, but we ensure elements exist
    if (!document.querySelector('.underwater-rays')) {
      const ray1 = document.createElement('div');
      ray1.className = 'underwater-rays';
      const ray2 = document.createElement('div');
      ray2.className = 'underwater-rays-secondary';
      this.stage.prepend(ray2);
      this.stage.prepend(ray1);
    }
  }

  /**
   * Generates a sleek, elegant Fish SVG
   */
  getFishSvg(type = 1, color = 'cyan') {
    const isCyan = color === 'cyan';
    const mainColor = isCyan ? 'rgba(56, 189, 248, 0.75)' : 'rgba(20, 184, 166, 0.75)';
    const highlightColor = isCyan ? 'rgba(224, 242, 254, 0.9)' : 'rgba(204, 251, 241, 0.9)';
    const finColor = isCyan ? 'rgba(2, 132, 199, 0.55)' : 'rgba(13, 148, 136, 0.55)';

    if (type === 1) {
      // Sleek swimmer / Marine fish
      return `
        <svg viewBox="0 0 100 45" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="fishGrad_${color}_${type}" x1="0%" y1="0%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="${highlightColor}" stop-opacity="0.8" />
              <stop offset="60%" stop-color="${mainColor}" stop-opacity="0.65" />
              <stop offset="100%" stop-color="${finColor}" stop-opacity="0.5" />
            </linearGradient>
          </defs>
          <!-- Caudal Tail (Animated) -->
          <g class="fish-tail">
            <path d="M15 22.5 L2 10 Q6 22.5 2 35 Z" fill="${finColor}" />
          </g>
          <!-- Dorsal Fin -->
          <path d="M45 14 Q60 5 70 14 Z" fill="${finColor}" />
          <!-- Main Body -->
          <path d="M15 22.5 C25 10, 65 8, 90 22.5 C65 37, 25 35, 15 22.5 Z" fill="url(#fishGrad_${color}_${type})" />
          <!-- Eye -->
          <circle cx="80" cy="20" r="2.2" fill="rgba(255,255,255,0.9)" />
          <circle cx="81" cy="20" r="1.1" fill="#031525" />
          <!-- Pectoral Fin -->
          <g class="fish-fin">
            <path d="M60 25 Q52 35 48 30 Z" fill="${finColor}" />
          </g>
        </svg>
      `;
    } else {
      // Slender tetra / darter fish
      return `
        <svg viewBox="0 0 90 35" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="fishGrad_${color}_${type}" x1="0%" y1="0%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="${highlightColor}" stop-opacity="0.85" />
              <stop offset="50%" stop-color="${mainColor}" stop-opacity="0.6" />
              <stop offset="100%" stop-color="${finColor}" stop-opacity="0.45" />
            </linearGradient>
          </defs>
          <!-- Tail -->
          <g class="fish-tail-fast">
            <path d="M12 17.5 L2 8 Q5 17.5 2 27 Z" fill="${finColor}" />
          </g>
          <!-- Slender Body -->
          <path d="M12 17.5 C22 9, 60 7, 82 17.5 C60 28, 22 26, 12 17.5 Z" fill="url(#fishGrad_${color}_${type})" />
          <!-- Eye -->
          <circle cx="74" cy="15.5" r="1.8" fill="rgba(255,255,255,0.95)" />
          <circle cx="75" cy="15.5" r="0.9" fill="#031525" />
          <!-- Side Fin -->
          <path d="M52 19 Q44 26 42 22 Z" fill="${finColor}" class="fish-fin" />
        </svg>
      `;
    }
  }

  spawnFishSchool() {
    if (!this.fishContainer || this.reducedMotion) return;
    this.fishContainer.innerHTML = '';

    // Create 7 graceful fish with varied depths, speeds, paths, and positions
    const fishConfigs = [
      { depth: 'deep', dir: 'left-to-right', top: 18, size: 52, duration: 34, delay: 0, type: 1, color: 'cyan' },
      { depth: 'mid', dir: 'left-to-right', top: 38, size: 75, duration: 26, delay: 6, type: 1, color: 'teal' },
      { depth: 'deep', dir: 'right-to-left', top: 52, size: 48, duration: 38, delay: 12, type: 2, color: 'cyan' },
      { depth: 'mid', dir: 'right-to-left', top: 72, size: 68, duration: 29, delay: 4, type: 1, color: 'cyan' },
      { depth: 'deep', dir: 'left-to-right', top: 82, size: 44, duration: 42, delay: 18, type: 2, color: 'teal' },
      { depth: 'mid', dir: 'left-to-right', top: 25, size: 60, duration: 31, delay: 15, type: 2, color: 'cyan' },
      { depth: 'deep', dir: 'right-to-left', top: 44, size: 56, duration: 36, delay: 22, type: 1, color: 'teal' }
    ];

    fishConfigs.forEach(cfg => {
      const el = document.createElement('div');
      el.className = `fish fish-${cfg.depth} swim-${cfg.dir === 'left-to-right' ? 'left-to-right' : 'right-to-left'}`;
      el.style.top = `${cfg.top}%`;
      el.style.width = `${cfg.size}px`;
      el.style.height = `${cfg.size * 0.45}px`;
      el.style.animationDuration = `${cfg.duration}s`;
      el.style.animationDelay = `-${cfg.delay}s`;

      el.innerHTML = this.getFishSvg(cfg.type, cfg.color);
      this.fishContainer.appendChild(el);
    });
  }

  spawnBubbles() {
    if (!this.bubblesContainer || this.reducedMotion) return;
    this.bubblesContainer.innerHTML = '';

    const bubbleCount = 18;
    for (let i = 0; i < bubbleCount; i++) {
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      
      const size = Math.floor(Math.random() * 9) + 5; // 5px to 14px
      const left = Math.floor(Math.random() * 96) + 2; // 2% to 98%
      const duration = Math.floor(Math.random() * 8) + 8; // 8s to 16s
      const delay = Math.floor(Math.random() * 14); // 0s to 14s

      bubble.style.width = `${size}px`;
      bubble.style.height = `${size}px`;
      bubble.style.left = `${left}%`;
      bubble.style.animationDuration = `${duration}s`;
      bubble.style.animationDelay = `-${delay}s`;

      this.bubblesContainer.appendChild(bubble);
    }
  }

  spawnMarineSnow() {
    if (!this.stage || this.reducedMotion) return;
    const particleCount = 20;
    for (let i = 0; i < particleCount; i++) {
      const particle = document.createElement('div');
      particle.className = 'marine-snow';
      
      const left = Math.random() * 100;
      const duration = Math.random() * 15 + 12; // 12s to 27s
      const delay = Math.random() * 20;
      const opacity = Math.random() * 0.4 + 0.15;

      particle.style.left = `${left}%`;
      particle.style.animationDuration = `${duration}s`;
      particle.style.animationDelay = `-${delay}s`;
      particle.style.opacity = opacity.toString();

      this.stage.appendChild(particle);
    }
  }

  clearDynamicElements() {
    if (this.fishContainer) this.fishContainer.innerHTML = '';
    if (this.bubblesContainer) this.bubblesContainer.innerHTML = '';
  }
}

window.underwaterFX = new UnderwaterFXEngine();
document.addEventListener('DOMContentLoaded', () => {
  window.underwaterFX.init();
});
