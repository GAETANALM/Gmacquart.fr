import * as THREE from 'three';

/**
 * Generates a subtle radial contact shadow texture on an HTML5 canvas (zero external assets).
 */
export const createContactShadowTexture = (): THREE.CanvasTexture => {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(15, 35, 28, 0.42)');
    grad.addColorStop(0.55, 'rgba(15, 35, 28, 0.16)');
    grad.addColorStop(1, 'rgba(15, 35, 28, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
};

/**
 * Generates a clean millimeter-inspired build plate grid texture with crisp markings.
 */
export const createBuildPlateTexture = (maxAnisotropy: number): THREE.CanvasTexture => {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E8F2EC';
    ctx.fillRect(0, 0, size, size);

    const stepMinor = size / 32;
    const stepMajor = size / 8;

    ctx.strokeStyle = 'rgba(22, 48, 41, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 32; i++) {
      const p = i * stepMinor;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(3, 105, 161, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      const p = i * stepMajor;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Center crosshair
    ctx.strokeStyle = 'rgba(3, 105, 161, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  tex.needsUpdate = true;
  return tex;
};
