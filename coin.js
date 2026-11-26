/* BillBaato — interactive 3D golden rupee coin (Three.js).
   The coin slowly spins, floats, and tilts toward the mouse / finger.
   If Three.js fails to load, the page still works — the coin is decoration only. */
export function initCoin(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof THREE === 'undefined') return;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 5.2);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x22c55e, 0.7);
  rim.position.set(-4, -2, -3);
  scene.add(rim);

  // ₹ drawn on a canvas texture — no image files needed.
  function faceTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(256, 256, 40, 256, 256, 256);
    grad.addColorStop(0, '#fde68a');
    grad.addColorStop(0.55, '#f5c542');
    grad.addColorStop(1, '#b8860b');
    g.fillStyle = grad;
    g.beginPath(); g.arc(256, 256, 256, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(120, 72, 0, 0.85)';
    g.lineWidth = 10;
    g.beginPath(); g.arc(256, 256, 224, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#7a5200';
    g.font = '800 260px "Plus Jakarta Sans", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('₹', 256, 268);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const face = faceTexture();
  const edge = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.85, roughness: 0.3 });
  const faceMat = new THREE.MeshStandardMaterial({ map: face, metalness: 0.65, roughness: 0.28 });
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 0.22, 64),
    [edge, faceMat, faceMat]
  );
  coin.rotation.x = Math.PI / 2 - 0.35;
  scene.add(coin);

  // Small orbiting rupee chips for depth.
  const chips = [];
  const chipGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 32);
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, metalness: 0.7, roughness: 0.35 });
  for (let i = 0; i < 5; i++) {
    const chip = new THREE.Mesh(chipGeo, chipMat);
    chip.userData.angle = (i / 5) * Math.PI * 2;
    chip.userData.radius = 2.35;
    chip.userData.speed = 0.25 + i * 0.05;
    scene.add(chip);
    chips.push(chip);
  }

  let tx = 0, ty = 0; // mouse / touch tilt target
  function onMove(x, y) {
    const r = canvas.getBoundingClientRect();
    tx = ((x - r.left) / r.width - 0.5) * 1.1;
    ty = ((y - r.top) / r.height - 0.5) * 0.9;
  }
  window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY), { passive: true });

  function resize() {
    const s = canvas.clientWidth || 168;
    renderer.setSize(s, s, false);
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let raf = 0;
  function tick() {
    raf = requestAnimationFrame(tick);
    const t = clock.getElapsedTime();
    coin.rotation.z += 0.008;
    coin.rotation.x += ((Math.PI / 2 - 0.35 + ty * 0.45) - coin.rotation.x) * 0.06;
    coin.rotation.y += (tx * 0.6 - coin.rotation.y) * 0.06;
    coin.position.y = Math.sin(t * 1.2) * 0.12;
    chips.forEach((chip) => {
      chip.userData.angle += 0.004 * chip.userData.speed * 10;
      chip.position.x = Math.cos(chip.userData.angle) * chip.userData.radius;
      chip.position.z = Math.sin(chip.userData.angle) * chip.userData.radius * 0.55;
      chip.position.y = Math.sin(t * 1.5 + chip.userData.angle) * 0.35;
      chip.rotation.x += 0.02;
      chip.rotation.y += 0.015;
    });
    renderer.render(scene, camera);
  }
  tick();

  // Pause when the tab is hidden — saves battery.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else tick();
  });
}
