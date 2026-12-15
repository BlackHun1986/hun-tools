/* 앱 안 카메라 + 수평계 (DeviceOrientation 사용)
 * - 뒷면 카메라를 가장 높은 해상도로 열어요.
 * - 책상 위에서 내려다볼 땐 둥근 물방울 수평계, 벽·물체를 정면으로 찍을 땐 수평선+기울기 막대.
 * - ±1.5° 이내면 초록색 + 짧은 진동, 3° 넘으면 경고 배지. */
import { levelVector, levelInfo } from './geom.js';

const $ = (id) => document.getElementById(id);
const OK_DEG = 1.5, OFF_DEG = 2.2, WARN_DEG = 3, HOLD_MS = 700;

export function createCamera({ onCapture, onOpenFile, onToast }) {
  const root = $('cam'), video = $('camVideo'), svg = $('lvl'), shutter = $('shutter'), ring = $('shutRing');
  const badge = $('camBadge'), readout = $('camRead'), modeTxt = $('camMode'), resTxt = $('camRes');
  const autoBox = $('autoShutter'), autoWrap = $('autoWrap'), sensorBtn = $('camSensorBtn'), warn = $('camWarn');
  let stream = null, timer = 0, raw = null, smooth = null, mode = null, level = false, since = 0, openedAt = 0, hasSensor = false, listening = false, auto = false, busy = false;
  let permNeeded = false, cur = null;
  const RING_LEN = 2 * Math.PI * 34;
  ring.setAttribute('stroke-dasharray', RING_LEN.toFixed(1));

  const onOri = (e) => {
    if (e.beta == null || e.gamma == null) return;
    raw = [e.beta, e.gamma]; hasSensor = true;
  };
  async function askPermission() {
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try { const r = await DOE.requestPermission(); permNeeded = r !== 'granted'; return r === 'granted'; }
      catch (e) { permNeeded = true; return false; }
    }
    permNeeded = false;
    return true;
  }
  function listen() { if (!listening) { window.addEventListener('deviceorientation', onOri); listening = true; } }

  /* ----- 수평계 그림 (SVG) ----- */
  svg.innerHTML = [
    '<g id="gFlat">',
    '<circle id="fRing" r="84" fill="rgba(0,0,0,.18)" stroke-width="3"/>',
    '<line x1="-84" y1="0" x2="84" y2="0" stroke-width="1.5" opacity=".7"/><line x1="0" y1="-84" x2="0" y2="84" stroke-width="1.5" opacity=".7"/>',
    '<circle id="fTarget" r="15" fill="none" stroke-width="3"/>',
    '<circle id="fBubble" r="11" stroke="#000" stroke-opacity=".45" stroke-width="2"/>',
    '</g>',
    '<g id="gUp">',
    '<g id="uHorizon"><line x1="-130" y1="0" x2="-22" y2="0" stroke-width="4"/><line x1="22" y1="0" x2="130" y2="0" stroke-width="4"/><circle r="4"/></g>',
    '<line id="uRefL" x1="-170" y1="0" x2="-136" y2="0" stroke-width="4" opacity=".75"/><line id="uRefR" x1="136" y1="0" x2="170" y2="0" stroke-width="4" opacity=".75"/>',
    '<g id="uBar"><line id="uTrack" x1="0" y1="-100" x2="0" y2="100" stroke-width="3" opacity=".55"/><rect id="uBand" x="-9" y="-13" width="18" height="26" rx="4" fill="none" stroke-width="2"/><circle id="uMark" r="9" stroke="#000" stroke-opacity=".45" stroke-width="2"/></g>',
    '</g>'
  ].join('');
  const g = (id) => svg.querySelector('#' + id);
  const gFlat = g('gFlat'), gUp = g('gUp');
  function paint(color) {
    svg.style.setProperty('--lc', color);
    svg.querySelectorAll('line,circle:not(#fBubble):not(#uMark),rect').forEach((e) => e.setAttribute('stroke', color));
    g('uHorizon').querySelector('circle').setAttribute('fill', color);
    g('fBubble').setAttribute('fill', color); g('uMark').setAttribute('fill', color);
  }
  const f1 = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);

  function tick() {
    const w = root.clientWidth, h = root.clientHeight;
    const cx = w / 2, cy = h * 0.46;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    if (raw) {
      const u = levelVector(raw[0], raw[1]);
      smooth = smooth ? { ux: smooth.ux + (u.ux - smooth.ux) * 0.45, uy: smooth.uy + (u.uy - smooth.uy) * 0.45, uz: smooth.uz + (u.uz - smooth.uz) * 0.45 } : u;
    }
    const show = hasSensor && smooth;
    svg.style.display = show ? '' : 'none';
    badge.hidden = !show;
    autoWrap.hidden = !show;
    sensorBtn.hidden = !(permNeeded && !hasSensor);
    if (!show) { cur = null; setShutter(false, 0); return; }
    const info = levelInfo(smooth, mode);
    mode = info.mode; cur = info;
    const total = info.total;
    if (level) { if (total > OFF_DEG) level = false; } else if (total <= OK_DEG) { level = true; try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} }
    const color = level ? '#3ddc84' : total <= WARN_DEG ? '#ffd23f' : '#ff6b6b';
    paint(color);
    gFlat.style.display = mode === 'flat' ? '' : 'none';
    gUp.style.display = mode === 'upright' ? '' : 'none';
    if (mode === 'flat') {
      gFlat.setAttribute('transform', 'translate(' + cx + ' ' + cy + ')');
      const K = 10; let bx = info.tx * K, by = -info.ty * K; const r = Math.hypot(bx, by);
      if (r > 84 - 11) { bx *= (84 - 11) / r; by *= (84 - 11) / r; }
      g('fBubble').setAttribute('cx', bx.toFixed(1)); g('fBubble').setAttribute('cy', by.toFixed(1));
      modeTxt.textContent = '⬇ 아래로 찍기 (책상 위) — 폰을 수평으로';
      readout.textContent = '좌우 ' + f1(info.tx) + '°  앞뒤 ' + f1(info.ty) + '°';
    } else {
      gUp.setAttribute('transform', 'translate(' + cx + ' ' + cy + ')');
      g('uHorizon').setAttribute('transform', 'rotate(' + info.roll.toFixed(2) + ')');
      g('uBar').setAttribute('transform', 'translate(' + Math.min(w / 2 - 34, 190) + ' 0)');
      const my = Math.max(-100, Math.min(100, info.pitch * 8));
      g('uMark').setAttribute('cy', my.toFixed(1));
      g('uBand').setAttribute('height', (OK_DEG * 8 * 2).toFixed(1)); g('uBand').setAttribute('y', (-OK_DEG * 8).toFixed(1));
      modeTxt.textContent = '▶ 정면으로 찍기 (벽·물체) — 폰을 똑바로 세워서';
      readout.textContent = '좌우 회전 ' + f1(info.roll) + '°  위아래 ' + f1(info.pitch) + '°' + (info.pitch > 0.3 ? ' (카메라가 아래쪽)' : info.pitch < -0.3 ? ' (카메라가 위쪽)' : '');
    }
    badge.textContent = total.toFixed(1) + '°';
    badge.className = 'badge ' + (level ? 'ok' : total <= WARN_DEG ? 'mid' : 'bad');
    warn.hidden = total <= WARN_DEG;
    shutter.classList.toggle('ok', level);
    /* 자동 촬영: 수평이 0.7초 이상 유지되면 */
    const now = performance.now();
    if (level) { if (!since) since = now; } else since = 0;
    const prog = auto && level && since ? Math.min(1, (now - since) / HOLD_MS) : 0;
    setShutter(level, prog);
    if (auto && prog >= 1 && !busy && now - openedAt > 600) capture(true);
  }
  function setShutter(ok, prog) { ring.setAttribute('stroke-dashoffset', (RING_LEN * (1 - prog)).toFixed(1)); shutter.classList.toggle('ok', ok); }

  async function capture(byAuto) {
    if (busy || !stream) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) { onToast('카메라가 아직 준비되지 않았어요'); return; }
    busy = true;
    const c = document.createElement('canvas'); c.width = vw; c.height = vh;
    c.getContext('2d').drawImage(video, 0, 0, vw, vh);
    const tilt = cur ? Object.assign({}, cur, { auto: !!byAuto, t: Date.now() }) : null;
    c.toBlob((blob) => {
      close();
      if (blob) onCapture(blob, tilt, vw + '×' + vh);
      busy = false;
    }, 'image/jpeg', 0.95);
  }

  async function open() {
    await askPermission();           /* iOS는 탭한 직후에 허가를 물어야 해요 */
    listen();
    root.hidden = false; document.body.classList.add('camopen');
    raw = null; smooth = null; mode = null; level = false; since = 0; openedAt = performance.now(); hasSensor = false; busy = false;
    auto = autoBox.checked;
    badge.hidden = true; warn.hidden = true; svg.style.display = 'none'; resTxt.textContent = '';
    modeTxt.textContent = ''; readout.textContent = '';
    clearInterval(timer); timer = setInterval(tick, 50);
    try {
      const tries = [
        { video: { facingMode: { ideal: 'environment' }, width: { ideal: 4096 }, height: { ideal: 3072 } }, audio: false },
        { video: { facingMode: { ideal: 'environment' } }, audio: false },
        { video: true, audio: false }
      ];
      let err;
      for (const c of tries) { try { stream = await navigator.mediaDevices.getUserMedia(c); break; } catch (e) { err = e; } }
      if (!stream) throw err || new Error('no camera');
      video.srcObject = stream; await video.play().catch(() => {});
      const s = stream.getVideoTracks()[0].getSettings();
      resTxt.textContent = (s.width || video.videoWidth) + '×' + (s.height || video.videoHeight);
    } catch (e) {
      close();
      onToast('카메라를 열 수 없어요. 사진 선택으로 해 주세요.');
      return false;
    }
    return true;
  }
  function close() {
    clearInterval(timer); timer = 0;
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    video.srcObject = null;
    root.hidden = true; document.body.classList.remove('camopen');
  }
  $('camClose').onclick = close;
  shutter.onclick = () => capture(false);
  autoBox.onchange = () => { auto = autoBox.checked; since = 0; };
  $('camPick').onclick = () => { close(); onOpenFile(); };
  sensorBtn.onclick = async () => { const ok = await askPermission(); if (ok) listen(); };
  document.addEventListener('keydown', (e) => { if (!root.hidden && e.key === 'Escape') close(); if (!root.hidden && (e.key === ' ' || e.key === 'Enter') && e.target === document.body) { e.preventDefault(); capture(false); } });

  return { open, close, isOpen: () => !root.hidden };
}
