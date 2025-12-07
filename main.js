// src/main.js (module)
// IfAstroLab — 3D + interactive features
// Requires three.module.js loaded in index.html (we used CDN)

import * as THREE from 'https://unpkg.com/three@0.152.2/build/three.module.js';

//
// --- Helper DOM refs
//
const renderArea = document.getElementById('renderArea');
const explainText = document.getElementById('explainText');
const statusBadge = document.getElementById('statusBadge');

const btnSolar = document.getElementById('btnSolar');
const btnMoon = document.getElementById('btnMoon');
const btnQibla = document.getElementById('btnQibla');
const btnSun = document.getElementById('btnSun');
const btnCalendar = document.getElementById('btnCalendar');
const btnStars = document.getElementById('btnStars');
const btnReset = document.getElementById('btnReset');
const btnPause = document.getElementById('btnPause');

let paused = false;

// -------------------------------------------------
// 3D SCENE SETUP (we keep scene always available)
// -------------------------------------------------
let renderer, scene, camera, controls, animateId;
let orbitGroup;

function init3D() {
  // clear previous renderer if exists
  if (renderer) {
    renderer.domElement.remove();
    renderer.dispose();
    cancelAnimationFrame(animateId);
  }

  const width = Math.min(900, renderArea.clientWidth || 800);
  const height = 560;

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio ? window.devicePixelRatio : 1);
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0); // transparent
  renderArea.innerHTML = '';
  renderArea.appendChild(renderer.domElement);

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
  camera.position.set(0, 120, 300);

  // ambient + sunlight
  scene.add(new THREE.AmbientLight(0x888888, 0.6));
  const sunLight = new THREE.PointLight(0xffffff, 1.2, 0, 2);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  // orbit group: hold sun + planets
  orbitGroup = new THREE.Group();
  scene.add(orbitGroup);

  // simple star field (points)
  createStarField(scene);

  // create sun
  const sunGeo = new THREE.SphereGeometry(24, 32, 32);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffd27f });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.name = 'Sun';
  orbitGroup.add(sunMesh);

  // planets data: distance, size, color, speedFactor
  const planets = [
    { name: 'Mercury', r: 45, size: 3.2, color: 0xb2a58a, speed: 4.8 },
    { name: 'Venus', r: 70, size: 5.2, color: 0xe8c37a, speed: 3.5 },
    { name: 'Earth', r: 100, size: 6.2, color: 0x4f9eff, speed: 2.6 },
    { name: 'Mars', r: 130, size: 4.8, color: 0xff6b6b, speed: 2.1 },
    { name: 'Jupiter', r: 170, size: 12.4, color: 0xd6a075, speed: 1.3 },
    { name: 'Saturn', r: 205, size: 10.8, color: 0xe3c58b, speed: 1.0 },
    { name: 'Uranus', r: 245, size: 8.0, color: 0x8fe0d6, speed: 0.7 },
    { name: 'Neptune', r: 285, size: 8.0, color: 0x6b86ff, speed: 0.5 }
  ];

  // create planet meshes and orbit rings
  orbitGroup.planets = [];
  planets.forEach(p => {
    // ring
    const ringGeo = new THREE.RingGeometry(p.r - 0.5, p.r + 0.5, 64);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x333366, side: THREE.DoubleSide, transparent: true, opacity: 0.18 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    orbitGroup.add(ring);

    // planet
    const geo = new THREE.SphereGeometry(p.size, 16, 16);
    const mat = new THREE.MeshStandardMaterial({ color: p.color, metalness: 0.1, roughness: 0.8 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { r: p.r, speed: p.speed, name: p.name };
    orbitGroup.add(mesh);
    orbitGroup.planets.push(mesh);
  });

  // add a simple moon orbit on Earth (find Earth mesh)
  const earthMesh = orbitGroup.planets.find(m => m.userData.name === 'Earth');
  const moonGeo = new THREE.SphereGeometry(2.2, 12, 12);
  const moonMat = new THREE.MeshStandardMaterial({ color: 0xd9d9d9 });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.userData = { around: earthMesh, angle: 0 };
  orbitGroup.add(moonMesh);
  orbitGroup.moon = moonMesh;

  // orbit controls: simple mouse rotate (lightweight)
  setupOrbitControls(renderer.domElement, camera);

  window.addEventListener('resize', onWindowResize);
  animate();
  statusBadge.textContent = 'Status: 3D ready';
}

function createStarField(scene) {
  const stars = new THREE.BufferGeometry();
  const count = 800;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 2000;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 2000;
    positions[i * 3 + 2] = -Math.random() * 1000;
  }
  stars.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, transparent: true, opacity: 0.9 });
  const starField = new THREE.Points(stars, starMat);
  scene.add(starField);
}

function setupOrbitControls(dom, cam) {
  // lightweight manual controls: drag to rotate camera around center
  let isDown = false, startX = 0, startY = 0, rotX = 0, rotY = 0;
  dom.addEventListener('pointerdown', (e) => { isDown = true; startX = e.clientX; startY = e.clientY; dom.setPointerCapture(e.pointerId); });
  dom.addEventListener('pointermove', (e) => {
    if (!isDown) return;
    const dx = (e.clientX - startX) * 0.003;
    const dy = (e.clientY - startY) * 0.003;
    rotX += dx; rotY += dy;
    camera.position.x = Math.sin(rotX) * 300;
    camera.position.z = Math.cos(rotX) * 300;
    camera.position.y = Math.max(-200, Math.min(300, camera.position.y - dy * 100));
    camera.lookAt(0, 0, 0);
    startX = e.clientX; startY = e.clientY;
  });
  dom.addEventListener('pointerup', () => isDown = false);
  // wheel to zoom
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.position.multiplyScalar(1 + (e.deltaY > 0 ? 0.05 : -0.05));
  }, { passive: false });
}

function onWindowResize() {
  if (!renderer) return;
  const width = Math.min(900, renderArea.clientWidth || 800);
  const height = 560;
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function animate() {
  animateId = requestAnimationFrame(animate);
  // update planet positions
  if (orbitGroup && orbitGroup.planets) {
    const t = performance.now() * 0.0001;
    orbitGroup.planets.forEach((pl, i) => {
      const r = pl.userData.r;
      const speed = pl.userData.speed * 0.001;
      const ang = (t * 2 * Math.PI) / (1 / speed + i * 0.2);
      pl.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    });
    if (orbitGroup.moon && orbitGroup.planets.length) {
      const earth = orbitGroup.planets.find(p => p.userData.name === 'Earth');
      const moon = orbitGroup.moon;
      if (earth) {
        moon.userData.angle += 0.03;
        moon.position.copy(earth.position).add(new THREE.Vector3(Math.cos(moon.userData.angle) * 12, 0, Math.sin(moon.userData.angle) * 12));
      }
    }
  }

  if (!paused) renderer.render(scene, camera);
}

// -------------------------------------------------
// feature-specific helpers (2D canvas displays + text)
// -------------------------------------------------

function showExplain(title, html) {
  explainText.innerHTML = `<h2 style="color: #7bdfff">${title}</h2>` + html;
  statusBadge.textContent = `Status: ${title}`;
}

// Moon phase 2D demonstration (canvas inside left panel)
function renderMoon2D() {
  // replace 3D render with a 2D canvas for moon visualization
  renderArea.innerHTML = '';
  const cnv = document.createElement('canvas');
  cnv.width = 640; cnv.height = 340;
  cnv.style.width = '100%';
  cnv.style.height = '340px';
  cnv.style.borderRadius = '6px';
  cnv.style.background = '#000';
  renderArea.appendChild(cnv);
  const ctx = cnv.getContext('2d');

  // compute moon phase fraction from date (accurate enough)
  function moonPhaseFraction(date = new Date()) {
    const year = date.getFullYear();
    let month = date.getMonth() + 1;
    const day = date.getDate();
    let yy = year;
    let mm = month;
    if (mm < 3) { yy--; mm += 12; }
    ++mm;
    const c = Math.floor(365.25 * yy);
    const e = Math.floor(30.6 * mm);
    let jd = c + e + day - 694039.09;
    jd /= 29.5305882;
    const frac = jd - Math.floor(jd);
    return frac;
  }

  let frac = moonPhaseFraction();
  function draw() {
    ctx.clearRect(0,0,cnv.width,cnv.height);
    // background
    const g = ctx.createLinearGradient(0,0,0,cnv.height);
    g.addColorStop(0,'#000a12'); g.addColorStop(1,'#001');
    ctx.fillStyle = g; ctx.fillRect(0,0,cnv.width,cnv.height);
    // moon center
    const cx = cnv.width/2, cy = cnv.height/2;
    const r = 90;
    // full moon base
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle = '#f0efe6'; ctx.fill();
    // shadow for phase: draw a black circle offset by amount
    const offset = (frac - 0.5) * 2 * r; // -r..r
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(cx + offset, cy, r, 0, Math.PI*2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // label
    ctx.fillStyle = '#cfe'; ctx.font = '18px Inter, Arial'; ctx.fillText('Fase Bulan (visual)', 18, 28);
    // text description
    ctx.fillStyle = '#aee'; ctx.font='16px Arial';
    const desc = moonPhaseName(frac);
    ctx.fillText('Hari ini: '+desc, 18, cnv.height-26);
    requestAnimationFrame(draw);
  }
  draw();
}

function moonPhaseName(frac) {
  if (frac < 0.03) return 'Bulan Baru (New Moon)';
  if (frac < 0.25) return 'Sabit Awal (Waxing Crescent)';
  if (frac < 0.27) return 'Kuartal Awal (First Quarter)';
  if (frac < 0.50) return 'Cembung Awal (Waxing Gibbous)';
  if (frac < 0.53) return 'Bulan Purnama (Full Moon)';
  if (frac < 0.75) return 'Cembung Akhir (Waning Gibbous)';
  if (frac < 0.78) return 'Kuartal Akhir (Last Quarter)';
  return 'Sabit Akhir (Waning Crescent)';
}

// Qibla placeholder (compass-like demo)
function renderQiblaDemo() {
  renderArea.innerHTML = '';
  const cnv = document.createElement('canvas');
  cnv.width = 520; cnv.height = 340;
  cnv.style.width = '100%'; cnv.style.height = '340px';
  renderArea.appendChild(cnv);
  const ctx = cnv.getContext('2d');
  let angle = 0;
  function draw(){
    ctx.clearRect(0,0,cnv.width,cnv.height);
    ctx.fillStyle='#021'; ctx.fillRect(0,0,cnv.width,cnv.height);
    const cx=cnv.width/2, cy=cnv.height/2, r=100;
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle='#012'; ctx.fill(); ctx.strokeStyle='#3fd'; ctx.stroke();
    // N E S W
    ctx.fillStyle='#fff'; ctx.font='20px Arial'; ctx.fillText('N', cx-8, cy-r+20); ctx.fillText('E', cx+r-14, cy+6); ctx.fillText('S', cx-8, cy+r-4); ctx.fillText('W', cx-r+6, cy+6);
    // arrow rotate slowly to demonstrate
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0,-r+10); ctx.lineTo(10,-r+34); ctx.lineTo(-10,-r+34); ctx.closePath(); ctx.fillStyle='red'; ctx.fill();
    ctx.restore();
    angle += 0.01;
    requestAnimationFrame(draw);
  } draw();
}

// approximate sun position (very simple visual)
function renderSunPosition() {
  renderArea.innerHTML = '';
  const cnv = document.createElement('canvas');
  cnv.width = 640; cnv.height = 340; cnv.style.width='100%'; cnv.style.height='340px';
  renderArea.appendChild(cnv);
  const ctx = cnv.getContext('2d');
  function draw(){
    ctx.clearRect(0,0,cnv.width,cnv.height);
    ctx.fillStyle='#001'; ctx.fillRect(0,0,cnv.width,cnv.height);
    const now = new Date();
    const hours = now.getHours() + now.getMinutes()/60;
    // simple alt/az approx: altitude sine curve 0..24 -> -90..90 mapped
    const alt = Math.sin((hours/24)*Math.PI*2) * 60; // -60..60
    const az = (hours/24)*360;
    ctx.fillStyle='#fff'; ctx.font='16px Arial';
    ctx.fillText('Waktu lokal: '+ now.toLocaleTimeString(), 20, 30);
    ctx.fillText('Perkiraan Ketinggian Matahari: '+alt.toFixed(1)+'°', 20, 60);
    ctx.fillText('Perkiraan Azimuth: '+az.toFixed(1)+'°', 20, 90);
    // draw dial
    const cx=cnv.width-160, cy=cnv.height/2, r=80;
    ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle='#022'; ctx.fill(); ctx.strokeStyle='#4df'; ctx.stroke();
    // sun point on dial
    const ang = (az-90) * Math.PI/180;
    const sx = cx + Math.cos(ang) * r * (0.6 + Math.max(0,alt)/100);
    const sy = cy + Math.sin(ang) * r * (0.6 + Math.max(0,alt)/100);
    ctx.beginPath(); ctx.arc(sx,sy,10,0,Math.PI*2); ctx.fillStyle='orange'; ctx.fill();
    requestAnimationFrame(draw);
  } draw();
}

// small calendar + hijri convert (approx)
function renderCalendar() {
  renderArea.innerHTML = '';
  const div = document.createElement('div');
  div.style.padding='18px';
  div.innerHTML = `<h2 style="color:#7bdfff">Kalender Astronomi</h2>`;
  const now = new Date();
  const dateString = now.toLocaleDateString('id-ID', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  // hijri approx using conversion simple algorithm (Islamic civil)
  function toHijri(d){
    const day = Math.floor((d/86400000) + 2440587.5 - 1948439.5);
    const islamic = Math.floor((day - 227015)/29.53058867);
    const hYear = 1442 + Math.floor((day - islamic*29.53058867)/354.366);
    return `${hYear} H (perkiraan)`;
  }
  div.innerHTML += `<p class="small">Tanggal Masehi: <b>${dateString}</b></p>`;
  div.innerHTML += `<p class="small">Perkiraan Hijriah: <b>${toHijri(now)}</b></p>`;
  div.innerHTML += `<p class="small">Penjelasan: Kalender hijriah untuk keperluan pendidikan; untuk ketepatan hisab gunakan data astronomi lengkap.</p>`;
  renderArea.appendChild(div);
}

// planetarium mini: star dots
function renderStarsField() {
  renderArea.innerHTML = '';
  const cnv = document.createElement('canvas'); cnv.width=800; cnv.height=420; cnv.style.width='100%'; cnv.style.height='420px';
  renderArea.appendChild(cnv); const ctx = cnv.getContext('2d');
  const stars = Array.from({length:180},()=>({x:Math.random()*cnv.width,y:Math.random()*cnv.height,r: Math.random()*1.8}));
  function draw(){
    ctx.fillStyle='#001'; ctx.fillRect(0,0,cnv.width,cnv.height);
    stars.forEach(s=>{
      ctx.fillStyle='white'; ctx.fillRect(s.x,s.y,s.r,s.r);
      s.x += (Math.random()-0.5)*0.6; if(s.x<0) s.x=cnv.width; if(s.x>cnv.width) s.x=0;
    });
    requestAnimationFrame(draw);
  } draw();
}

// -------------------------------------------------
// UI wiring
// -------------------------------------------------

btnSolar.addEventListener('click', ()=> {
  init3D();
  showExplain('Simulasi 3D Tata Surya',
    `<p class="small">Anda melihat model 3D sederhana: Matahari di pusat, beberapa planet mengorbit secara proporsional. Klik & drag untuk rotasi, scroll untuk zoom.</p>
     <p class="small">Keterangan: model ini edukatif dan disederhanakan agar ringan pada browser.</p>`);
});

btnMoon.addEventListener('click', ()=> {
  renderMoon2D();
  showExplain('Fase Bulan',
    `<p class="small">Menampilkan fase Bulan berdasarkan perhitungan kecil. Klik kanvas bulan untuk melihat perubahan fase (simulasi interaktif).</p>`);
});

btnQibla.addEventListener('click', ()=> {
  renderQiblaDemo();
  showExplain('Arah Kiblat (Demo)',
    `<p class="small">Contoh kompas digital. Untuk hasil akurat, ijinkan lokasi di browser dan gunakan sensor perangkat mobile.</p>`);
});

btnSun.addEventListener('click', ()=> {
  renderSunPosition();
  showExplain('Posisi Matahari',
    `<p class="small">Posisi Matahari dihitung perkiraan berdasarkan waktu lokal. Untuk data presisi, hubungkan perhitungan astronomi/ephemeris.</p>`);
});

btnCalendar.addEventListener('click', ()=> {
  renderCalendar();
  showExplain('Kalender Astronomi',
    `<p class="small">Tanggal Masehi dan konversi Hijriah sederhana ditampilkan. Gunakan sumber resmi untuk keperluan penanggalan resmi.</p>`);
});

btnStars.addEventListener('click', ()=> {
  renderStarsField();
  showExplain('Planetarium Mini & Visualisasi Bintang',
    `<p class="small">Peta bintang sederhana. Ini cocok untuk demo rasi bintang skematis.</p>`);
});

btnReset.addEventListener('click', ()=> {
  if (renderer) {
    camera.position.set(0,120,300);
    camera.lookAt(0,0,0);
  }
});

btnPause.addEventListener('click', ()=> {
  paused = !paused;
  btnPause.textContent = paused ? 'Resume' : 'Pause';
});

// initialize with 3D solar view
init3D();
showExplain('Petunjuk Awal', `<p class="small">Tekan tombol di atas untuk menampilkan fitur. Aplikasi ini dibuat oleh Ahmad Bimbim — IfAstroLab.</p>`);
