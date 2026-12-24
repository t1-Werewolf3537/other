(() => {
  const MAX_AMMO = 8, RELOAD_MS = 2000, AIM_LOCK_MS = 125, FOV = 75;
  const glCvs = document.getElementById('gl-canvas');
  const cvs = document.getElementById('game-canvas'), ctx = cvs.getContext('2d');
  let W = innerWidth, H = innerHeight, lon = 0, lat = 0, vLon = 0, vLat = 0;
  let aimX = 0, aimY = 0;
  let isDown = false, px = 0, py = 0, score = 0, combo = 1, timeLeft = 60, ammo = MAX_AMMO;
  let reloading = false, reloadStart = 0, playing = false, editMode = false;
  let viewMode = localStorage.getItem('view_mode') || '3d';
  let lockTarget = null, lockTime = 0, lastFrame = 0, spawnTimer = 0, lastSpawnIdx = -1;
  let shake = 0, emptyBeepCd = 0, glState = null, weaponExp = 0;

  let spawnPoints = JSON.parse(localStorage.getItem('neon_spawns') || 'null') || [
    { lon: 0, lat: 8 }, { lon: 55, lat: 14 }, { lon: 115, lat: 4 },
    { lon: 175, lat: 12 }, { lon: 235, lat: 6 }, { lon: 295, lat: 15 }
  ];
  const targets = [], particles = [], popups = [];
  const panoImg = GameAssets.loadPano();
  const sprites = {
    normal1: GameAssets.loadTarget('normal1'),
    normal2: GameAssets.loadTarget('normal2'),
    normal3: GameAssets.loadTarget('normal3'),
    bonus: GameAssets.loadTarget('bonus'),
    zero: GameAssets.loadTarget('zero'),
    ammo: GameAssets.loadTarget('ammo')
  };
  const $ = id => document.getElementById(id);
  const normLon = a => ((a % 360) + 360) % 360;
  const diffLon = (a, b) => ((a - b + 540) % 360) - 180;
  const rad = d => d * Math.PI / 180;

  function initWebGL() {
    const gl = glCvs.getContext('webgl');
    if (!gl) return;
    const vs = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
    const fs = `precision mediump float;
      uniform sampler2D tex;uniform vec2 res,rot;uniform float tanFov;
      void main(){
        vec2 uv=(gl_FragCoord.xy/res)*2.-1.;
        vec3 d=normalize(vec3(uv.x*tanFov*(res.x/res.y),uv.y*tanFov,1.));
        float cp=cos(rot.y),sp=sin(rot.y);
        d=vec3(d.x,d.y*cp+d.z*sp,-d.y*sp+d.z*cp);
        float ct=cos(rot.x),st=sin(rot.x);
        d=vec3(d.x*ct+d.z*st,d.y,-d.x*st+d.z*ct);
        float u=fract(atan(d.x,d.z)/6.2831853+0.5);
        float v=clamp(0.5-asin(clamp(d.y,-0.999,0.999))/3.1415926,0.,1.);
        gl_FragColor=texture2D(tex,vec2(u,v));
      }`;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr); gl.useProgram(pr);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const upload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, panoImg);
    };
    if (panoImg instanceof HTMLCanvasElement || panoImg.complete) upload();
    else panoImg.onload = upload;

    glState = {
      gl, res: gl.getUniformLocation(pr, 'res'),
      rot: gl.getUniformLocation(pr, 'rot'),
      tanFov: gl.getUniformLocation(pr, 'tanFov')
    };
  }
  function init() {
    if (window.WebApp) window.WebApp.ready();
    initWebGL(); resize(); setupControls(); setupUI();
    renderAmmo(); updateSpawnCounter();
    requestAnimationFrame(loop);
  }

  function resize() {
    W = cvs.width = glCvs.width = innerWidth;
    H = cvs.height = glCvs.height = innerHeight;
    if (glState) glState.gl.viewport(0, 0, W, H);
  }

  function project(tLon, tLat) {
    const f = (H / 2) / Math.tan(rad(FOV / 2));
    if (viewMode === '2d') {
      const dLon = tLon - lon, dLat = tLat - lat;
      return {
        vis: Math.abs(dLon) < 95,
        x: W / 2 + rad(dLon) * f,
        y: H / 2 - rad(dLat) * f,
        k: 1
      };
    }
    const p1 = rad(tLat), t1 = rad(tLon), p0 = rad(lat), t0 = rad(lon);
    const vx = Math.cos(p1) * Math.sin(t1), vy = Math.sin(p1), vz = Math.cos(p1) * Math.cos(t1);
    const fx = Math.cos(p0) * Math.sin(t0), fy = Math.sin(p0), fz = Math.cos(p0) * Math.cos(t0);
    const rx = Math.cos(t0), rz = -Math.sin(t0);
    const ux = -Math.sin(p0) * Math.sin(t0), uy = Math.cos(p0), uz = -Math.sin(p0) * Math.cos(t0);

    const z = vx * fx + vy * fy + vz * fz;
    if (z <= 0.15) return { vis: false, x: 0, y: 0, k: 0 };
    const x = vx * rx + vz * rz;
    const y = vx * ux + vy * uy + vz * uz;
    return { vis: true, x: W / 2 + (x / z) * f, y: H / 2 - (y / z) * f, k: 1 / z };
  }

  function setupControls() {
    window.addEventListener('resize', resize);
    cvs.addEventListener('pointerdown', e => {
      GameSFX.unlock();
      if (editMode) return addSpawnPoint(e);
      isDown = true; px = e.clientX; py = e.clientY; vLon = vLat = 0;
      document.body.style.cursor = 'none';
    });
    window.addEventListener('pointermove', e => {
      if (!isDown) return;
      const maxX = W / 2 - 32, maxY = H / 2 - 42;
      aimX = Math.max(-maxX, Math.min(maxX, aimX + (e.clientX - px) * 1.15));
      aimY = Math.max(-maxY, Math.min(maxY, aimY + (e.clientY - py) * 1.15));
      px = e.clientX; py = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      isDown = false;
      document.body.style.cursor = '';
    });

    $('btn-start').onclick = () => { GameSFX.unlock(); startGame(); };
    $('btn-settings').onclick = () => { playing = false; $('overlay').classList.remove('hidden'); };
    $('btn-sound').onclick = () => {
      GameSFX.muted = !GameSFX.muted;
      $('btn-sound').textContent = GameSFX.muted ? '🔇' : '🔊';
    };
    $('btn-edit').onclick = () => {
      editMode = !editMode;
      $('editor-bar').classList.toggle('hidden', !editMode);
      $('btn-edit').style.background = editMode ? '#ff2a85' : '';
    };
    $('btn-clear-spawns').onclick = () => { spawnPoints = []; saveSpawns(); };
    $('btn-copy-json').onclick = () => {
      navigator.clipboard?.writeText(JSON.stringify(spawnPoints));
      alert('JSON точек спавна скопирован!');
    };
    $('ammo-box').onclick = e => { e.stopPropagation(); GameSFX.unlock(); triggerReload(); };
  }

  function setupUI() {
    const box = $('ammo-box'), savedPos = localStorage.getItem('ammo_pos') || 'pos-right';
    box.className = savedPos;
    document.querySelectorAll('#pos-grid button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pos === savedPos);
      btn.onclick = () => {
        document.querySelectorAll('#pos-grid button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active'); box.className = btn.dataset.pos;
        localStorage.setItem('ammo_pos', btn.dataset.pos);
      };
    });

    document.querySelectorAll('#mode-grid button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === viewMode);
      btn.onclick = () => {
        document.querySelectorAll('#mode-grid button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active'); viewMode = btn.dataset.mode;
        localStorage.setItem('view_mode', viewMode);
      };
    });
  }
  function startGame() {
    score = 0; combo = 1; timeLeft = 60; ammo = MAX_AMMO; reloading = false; weaponExp = 0;
    lon = 0; lat = 0; vLon = 0; vLat = 0; aimX = 0; aimY = 0;
    targets.length = 0; particles.length = 0; popups.length = 0;
    $('overlay').classList.add('hidden'); $('final-stats').classList.add('hidden');
    updateHUD(); renderAmmo(); playing = true;
  }

  function triggerReload() {
    if (reloading || ammo === MAX_AMMO) return;
    reloading = true; reloadStart = performance.now();
    GameSFX.reload(); renderAmmo();
  }

  function renderAmmo() {
    const slots = $('ammo-slots'), box = $('ammo-box'), ch = $('crosshair');
    slots.innerHTML = '';
    for (let i = 0; i < MAX_AMMO; i++) {
      const d = document.createElement('div');
      const isEmpty = i >= ammo, isLow = !isEmpty && ammo <= 2;
      d.className = 'bullet' + (isEmpty ? ' empty' : (isLow ? ' low' : ''));
      slots.appendChild(d);
    }
    const isLow = ammo > 0 && ammo <= 2 && !reloading;
    box.classList.toggle('low-ammo', isLow);
    box.classList.toggle('empty-warn', ammo === 0 && !reloading);
    ch.classList.toggle('low-ammo', isLow);
    ch.classList.toggle('reloading', reloading);
    ch.classList.toggle('disabled', reloading || ammo <= 0);
    $('ammo-count').textContent = reloading ? '...' : `${ammo} / ${MAX_AMMO}`;
  }

  function spawnTarget() {
    const r = Math.random();
    const normals = ['normal1', 'normal2', 'normal3'];
    const ammoChance = ammo === 0 ? 0.45 : (ammo <= 2 ? 0.25 : 0.1);
    let type = normals[Math.floor(Math.random() * 3)];
    if (r < ammoChance) type = 'ammo';
    else if (r < ammoChance + 0.14) type = 'bonus';
    else if (r < ammoChance + 0.32) type = 'zero';

    const lvl = 1 + Math.floor(weaponExp / 100);
    const spdMult = 1 + (lvl - 1) * 0.22;

    if (viewMode === '2d') {
      targets.push({
        lon: -68 + Math.random() * 136, lat: -24 + Math.random() * 48,
        type, scale: 0.05, size: type === 'bonus' ? 78 : 92,
        vLon: (Math.random() - 0.5) * 48 * spdMult, vLat: (Math.random() - 0.5) * 24 * spdMult, life: 6.5
      });
      return;
    }
    if (!spawnPoints.length) return;
    const candidates = spawnPoints.map((p, i) => ({ p, i }))
      .filter(({ p, i }) => i !== lastSpawnIdx && Math.abs(diffLon(p.lon, lon)) > 20);
    const pool = candidates.length ? candidates : spawnPoints.map((p, i) => ({ p, i }));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    lastSpawnIdx = pick.i;
    const dir = Math.random() < 0.5 ? -1 : 1;
    targets.push({
      lon: pick.p.lon, lat: pick.p.lat, type, scale: 0.05, size: type === 'bonus' ? 78 : 92,
      vLon: dir * (20 + Math.random() * 10) * spdMult, vLat: (Math.random() - 0.5) * 10 * spdMult, life: 8.5
    });
  }

  function spawnBurst(t) {
    const col = t.type === 'bonus' ? '#ffbe0b' : (t.type === 'zero' ? '#ff0055' : '#00f5d4');
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.3, spd = 70 + Math.random() * 160;
      particles.push({ lon: t.lon, lat: t.lat, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, col, life: 0.65 });
    }
  }

  function shoot(t) {
    if (t.type === 'ammo') {
      ammo = MAX_AMMO; reloading = false;
      $('reload-bar').style.setProperty('--prog', '0%');
      renderAmmo(); spawnBurst(t); GameSFX.bonus();
      score += 50;
      popups.push({ lon: t.lon, lat: t.lat, text: 'ЗАРЯД 8/8!', col: '#00bbf9', life: 1.0 });
      targets.splice(targets.indexOf(t), 1); updateHUD();
      return;
    }
    if (reloading || ammo <= 0) return;
    ammo--; renderAmmo();
    shake = 30;
    spawnBurst(t);
    if (t.type === 'zero') {
      combo = 1; weaponExp = Math.max(0, weaponExp - 35); GameSFX.zero();
      popups.push({ lon: t.lon, lat: t.lat, text: 'СБРОС x1', col: '#ff2a55', life: 1.0 });
    } else {
      const pts = (t.type === 'bonus' ? 250 : 100) * combo;
      score += pts; combo = Math.min(8, combo + 1);
      weaponExp = Math.min(300, weaponExp + 16);
      if (t.type === 'bonus') {
        timeLeft = Math.min(60, timeLeft + 4); GameSFX.bonus();
        popups.push({ lon: t.lon, lat: t.lat, text: `+${pts} (+4с)`, col: '#ffbe0b', life: 1.0 });
      } else {
        GameSFX.shoot(combo);
        popups.push({ lon: t.lon, lat: t.lat, text: `+${pts}`, col: '#00f5d4', life: 1.0 });
      }
    }
    targets.splice(targets.indexOf(t), 1); updateHUD();
  }

  function addSpawnPoint(e) {
    if (viewMode === '2d') return;
    const f = (H / 2) / Math.tan(rad(FOV / 2));
    const pLon = normLon(lon + (Math.atan((e.clientX - W / 2) / f) * 180 / Math.PI));
    const pLat = Math.max(-40, Math.min(40, lat - (Math.atan((e.clientY - H / 2) / f) * 180 / Math.PI)));
    spawnPoints.push({ lon: Math.round(pLon), lat: Math.round(pLat) });
    localStorage.setItem('neon_spawns', JSON.stringify(spawnPoints)); updateSpawnCounter();
  }

  function updateSpawnCounter() { $('spawn-count').textContent = spawnPoints.length; }
  function updateHUD() {
    $('score').textContent = score; $('combo').textContent = combo;
    $('nixie-timer').textContent = String(Math.ceil(timeLeft)).padStart(2, '0');
  }

  function drawBg() {
    if (viewMode === '3d' && glState) {
      glCvs.style.display = 'block';
      const { gl, res, rot, tanFov } = glState;
      gl.uniform2f(res, W, H); gl.uniform2f(rot, rad(lon), rad(lat));
      gl.uniform1f(tanFov, Math.tan(rad(FOV / 2)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }
    glCvs.style.display = 'none';
    const pw = panoImg.width || 2048, ph = panoImg.height || 1024;
    const f = (H / 2) / Math.tan(rad(FOV / 2));
    const scale = Math.max((W + rad(110) * f) / (pw * 0.75), (H + rad(44) * f) / ph);
    const dw = pw * scale, dh = ph * scale;
    ctx.drawImage(panoImg, (W - dw) / 2 - rad(lon) * f, (H - dh) / 2 + rad(lat) * f, dw, dh);
  }
  function drawScene(dt) {
    ctx.clearRect(0, 0, W, H);
    let sx = 0, sy = 0;
    if (shake > 0.2) {
      sx = (Math.random() - 0.5) * shake;
      sy = (Math.random() - 0.5) * shake;
      shake *= 0.86;
    } else { shake = 0; }

    const tr = sx || sy ? `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)` : '';
    glCvs.style.transform = tr;
    cvs.style.transform = tr;

    drawBg();

    const chX = W / 2 + aimX;
    const chY = H / 2 + aimY;
    $('crosshair').style.left = (chX + sx * 0.7) + 'px';
    $('crosshair').style.top = (chY + sy * 0.7) + 'px';

    let left = false, right = false, bonus = false, hovered = null;
    targets.forEach(t => {
      const pr = project(t.lon, t.lat);
      const dLon = viewMode === '2d' ? (t.lon - lon) : diffLon(t.lon, lon);
      if (t.type !== 'zero' && (!pr.vis || pr.x < 16 || pr.x > W - 16)) {
        if (dLon < 0) left = true; else right = true;
        if (t.type === 'bonus') bonus = true;
      }
      if (pr.vis) {
        const sz = t.size * t.scale * pr.k;
        if (sz > 2 && pr.x > -sz && pr.x < W + sz) {
          ctx.save();
          ctx.shadowColor = t.type === 'bonus' ? '#ffbe0b' : (t.type === 'zero' ? '#ff0055' : '#00f5d4');
          ctx.shadowBlur = 16;
          ctx.drawImage(sprites[t.type], pr.x - sz / 2, pr.y - sz / 2, sz, sz);
          ctx.restore();
          if (Math.hypot(pr.x - chX, pr.y - chY) < sz * 0.45) hovered = t;
        }
      }
    });

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.lon += p.vx * dt * 0.14; p.lat += p.vy * dt * 0.14;
      const pr = project(p.lon, p.lat);
      if (pr.vis) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5)); ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 4 * pr.k, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.font = '900 26px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i]; pp.life -= dt;
      if (pp.life <= 0) { popups.splice(i, 1); continue; }
      pp.lat += 14 * dt;
      const pr = project(pp.lon, pp.lat);
      if (pr.vis) {
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, pp.life * 2.5));
        ctx.lineWidth = 5; ctx.strokeStyle = '#070212'; ctx.strokeText(pp.text, pr.x, pr.y);
        ctx.shadowColor = pp.col; ctx.shadowBlur = 14; ctx.fillStyle = pp.col;
        ctx.fillText(pp.text, pr.x, pr.y); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    if (editMode && viewMode === '3d') {
      ctx.fillStyle = '#ff2a85';
      spawnPoints.forEach(p => {
        const pr = project(p.lon, p.lat);
        if (pr.vis) { ctx.beginPath(); ctx.arc(pr.x, pr.y, 7, 0, Math.PI * 2); ctx.fill(); }
      });
    }

    $('edge-left').style.opacity = left ? '1' : '0';
    $('edge-right').style.opacity = right ? '1' : '0';
    $('edge-left').classList.toggle('bonus', bonus);
    $('edge-right').classList.toggle('bonus', bonus);
    return hovered;
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now; if (emptyBeepCd > 0) emptyBeepCd -= dt;

    const maxX = Math.max(1, W / 2 - 32), maxY = Math.max(1, H / 2 - 42);
    if (viewMode === '2d') {
      if (!isDown) {
        const recenter = 1 - Math.exp(-6.5 * dt);
        aimX *= (1 - recenter);
        aimY *= (1 - recenter);
      }
      const follow = 1 - Math.exp(-5.5 * dt);
      lon += ((aimX / maxX) * 55 - lon) * follow;
      lat += (-(aimY / maxY) * 22 - lat) * follow;
    } else {
      const nx = aimX / maxX, ny = aimY / maxY;
      if (Math.abs(nx) > 0.06) {
        const turnX = (Math.abs(nx) - 0.06) / 0.94;
        lon = normLon(lon + Math.sign(nx) * (turnX * 0.5 + Math.pow(turnX, 1.4) * 0.5) * 82 * dt);
      }
      if (Math.abs(ny) > 0.06) {
        const turnY = (Math.abs(ny) - 0.06) / 0.94;
        lat = Math.max(-42, Math.min(42, lat - Math.sign(ny) * (turnY * 0.5 + Math.pow(turnY, 1.4) * 0.5) * 46 * dt));
      }
      if (!isDown) {
        const recenter = 1 - Math.exp(-6.5 * dt);
        aimX *= (1 - recenter);
        aimY *= (1 - recenter);
      }
    }

    if (reloading) {
      const p = Math.min(1, (now - reloadStart) / RELOAD_MS);
      const pct = (p * 100) + '%';
      $('reload-bar').style.setProperty('--prog', pct);
      $('ch-reload').style.setProperty('--prog', pct);
      if (p >= 1) {
        reloading = false; ammo = MAX_AMMO;
        $('reload-bar').style.setProperty('--prog', '0%');
        $('ch-reload').style.setProperty('--prog', '0%');
        renderAmmo();
      }
    }

    const hovered = drawScene(dt);
    if (playing) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        playing = false; timeLeft = 0; document.body.style.cursor = '';
        $('modal-title').textContent = 'РАУНД ОКОНЧЕН'; $('final-score').textContent = score;
        $('final-stats').classList.remove('hidden'); $('overlay').classList.remove('hidden');
      }
      updateHUD();
      spawnTimer -= dt;
      const maxT = viewMode === '3d' ? 10 : 7;
      const interval = viewMode === '3d' ? 0.6 : 0.85;
      if (spawnTimer <= 0 && targets.length < maxT) { spawnTarget(); spawnTimer = interval; }

      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        t.life -= dt; t.scale = Math.min(1, t.scale + dt * 1.4);
        if (viewMode === '2d') {
          t.lon += t.vLon * dt; t.lat += t.vLat * dt;
          if (t.lon < -72 || t.lon > 72) t.vLon *= -1;
          if (t.lat < -26 || t.lat > 26) t.vLat *= -1;
        } else {
          t.lon = normLon(t.lon + t.vLon * dt);
          t.lat = Math.max(-35, Math.min(35, t.lat + t.vLat * dt));
        }
        if (t.life <= 0) targets.splice(i, 1);
      }

      weaponExp = Math.max(0, weaponExp - 4 * dt);
      const lvl = 1 + Math.floor(weaponExp / 100);
      const lvlProg = (weaponExp % 100);
      $('crosshair').classList.add('reloading');
      $('ch-reload').style.setProperty('--prog', lvlProg + '%');
      const curLockMs = Math.max(55, AIM_LOCK_MS - (lvl - 1) * 32);

      const canPickAmmo = hovered && hovered.type === 'ammo';
      if (hovered && (canPickAmmo || (!reloading && ammo > 0))) {
        $('crosshair').classList.add('locking');
        if (lockTarget === hovered) {
          lockTime += dt * 1000;
          if (lockTime >= curLockMs) { shoot(hovered); lockTarget = null; lockTime = 0; }
        } else { lockTarget = hovered; lockTime = 0; }
      } else {
        if (hovered && ammo === 0 && !reloading && emptyBeepCd <= 0) { GameSFX.empty(); emptyBeepCd = 0.45; }
        $('crosshair').classList.remove('locking'); lockTarget = null; lockTime = 0;
      }
    }
  }

  init();
})();
