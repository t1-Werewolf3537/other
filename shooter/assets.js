window.GameAssets = {
  // Добавьте сюда свои файлы из Krita, например: ['assets/pano1.webp', 'assets/pano2.webp']
  WEBP_PANOS: [],
  WEBP_TARGETS: {
    normal1: '',
    normal2: '',
    normal3: '',
    bonus: '',
    zero: '',
    ammo: ''    // например: 'assets/ammo.webp'
  },

  loadPano() {
    if (this.WEBP_PANOS.length) {
      const url = this.WEBP_PANOS[Math.floor(Math.random() * this.WEBP_PANOS.length)];
      const img = new Image();
      img.src = url;
      return img;
    }
    return this.generateRandomPano();
  },

  generateRandomPano() {
    const themes = [
      { top: '#050112', mid: '#2b0947', glow: '#ff2a85', neon: ['#00f5d4', '#ff2a85', '#ffbe0b'] },
      { top: '#021214', mid: '#093842', glow: '#00f5d4', neon: ['#00f5d4', '#00bbf9', '#fee440'] },
      { top: '#140308', mid: '#420a1d', glow: '#ff6b00', neon: ['#ffbe0b', '#fb5607', '#ff006e'] },
      { top: '#09021a', mid: '#1f0c4d', glow: '#9b5de5', neon: ['#f15bb5', '#00f5d4', '#9b5de5'] }
    ];
    const t = themes[Math.floor(Math.random() * themes.length)];
    const seed = Math.random() * 100;

    const c = document.createElement('canvas');
    c.width = 2048; c.height = 1024;
    const ctx = c.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, 1024);
    sky.addColorStop(0, t.top);
    sky.addColorStop(0.48, t.mid);
    sky.addColorStop(0.55, t.glow);
    sky.addColorStop(1, t.top);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 2048, 1024);

    // Неоновое солнце / портал в случайном месте
    const sunX = 300 + Math.random() * 1400;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.arc(sunX, 410, 130, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = t.neon[0]; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(sunX, 410, 105, 0, Math.PI * 2); ctx.stroke();

    // Силуэты зданий с разной плотностью
    for (let x = 0; x < 2048; x += 64) {
      const h = 110 + Math.abs(Math.sin(x * 0.012 + seed) * Math.cos(x * 0.005)) * 250;
      const y = 550 - h;
      ctx.fillStyle = '#080314';
      ctx.fillRect(x + 3, y, 58, h + 140);

      const col = t.neon[Math.floor((x / 64 + seed) % t.neon.length)];
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.strokeRect(x + 11, y + 18, 14, h * 0.42);
      ctx.fillStyle = col;
      for (let wy = y + 24; wy < y + h * 0.4; wy += 16) ctx.fillRect(x + 15, wy, 6, 8);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    for (let y = 575; y < 1024; y += 38) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(2048, y); ctx.stroke();
    }
    return c;
  },

  loadTarget(type) {
    if (this.WEBP_TARGETS[type]) {
      const img = new Image();
      img.src = this.WEBP_TARGETS[type];
      return img;
    }
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.lineWidth = 3;

    if (type === 'normal1') {
      // Неоновый кибер-фонарик (бирюзовый)
      ctx.shadowColor = '#00f5d4'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#09262e'; ctx.strokeStyle = '#00f5d4';
      ctx.beginPath(); ctx.roundRect(38, 28, 52, 72, 16); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#00f5d4';
      ctx.fillRect(46, 44, 36, 10); ctx.fillRect(46, 66, 36, 10);
      ctx.fillStyle = '#ff2a85'; ctx.fillRect(54, 18, 20, 8); ctx.fillRect(54, 102, 20, 8);
    } else if (type === 'normal2') {
      // Энергетический сюрикен (неоново-розовый)
      ctx.shadowColor = '#ff2a85'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#ff2a85'; ctx.strokeStyle = '#fff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 48 : 16;
        const a = (i * Math.PI) / 4;
        ctx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#090414'; ctx.beginPath(); ctx.arc(64, 64, 9, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'normal3') {
      // Маска духа Кицунэ (фиолетово-белая)
      ctx.shadowColor = '#b5179e'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#f8f9fa'; ctx.strokeStyle = '#9b5de5';
      ctx.beginPath();
      ctx.moveTo(32, 22); ctx.lineTo(48, 44); ctx.lineTo(80, 44); ctx.lineTo(96, 22);
      ctx.lineTo(98, 72); ctx.lineTo(64, 108); ctx.lineTo(30, 72);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff2a85';
      ctx.beginPath(); ctx.ellipse(49, 66, 8, 4, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(79, 66, 8, 4, -0.25, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'bonus') {
      // Золотой ромб (+время и x2.5 очки)
      ctx.shadowColor = '#ffbe0b'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffbe0b'; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(64, 16); ctx.lineTo(100, 64); ctx.lineTo(64, 112); ctx.lineTo(28, 64);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (type === 'ammo') {
      // Энерго-обойма (мгновенная перезарядка 8/8)
      ctx.shadowColor = '#00bbf9'; ctx.shadowBlur = 22;
      ctx.fillStyle = '#061d33'; ctx.strokeStyle = '#00bbf9'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(36, 26, 56, 76, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#00f5d4';
      for (let i = 0; i < 4; i++) ctx.fillRect(45 + i * 10, 42, 7, 44);
    } else {
      // Тёмное лицо-обманка (сброс комбо)
      ctx.shadowColor = '#ff0055'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#120624'; ctx.strokeStyle = '#ff0055'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(64, 64, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff0055'; ctx.fillRect(46, 56, 12, 6); ctx.fillRect(70, 56, 12, 6);
    }
    return c;
  }
};
