import { getTodayStr, getFormattedDate, escapeHtml } from '../core/utils.js';
import { state, on, emit } from '../core/store.js';
import { ModalStack } from '../core/dom.js';

const PANCHANGA_TITHIS = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashti', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dvadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashti', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dvadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
];
const PANCHANGA_NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashirsha', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
];
const PANCHANGA_YOGAS = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti'
];
const PANCHANGA_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garija', 'Vanija', 'Vishti (Bhadra)', 'Shakuni', 'Chatushpada', 'Naga', 'Kintughna'];
const PANCHANGA_MOVABLE_KARANAS = PANCHANGA_KARANAS.slice(0, 7);
const PANCHANGA_VARAS = [
  { name: 'Ravivara', ruler: 'Surya (Sun)', short: 'Sun' },
  { name: 'Somavara', ruler: 'Chandra (Moon)', short: 'Mon' },
  { name: 'Mangalavara', ruler: 'Mangala (Mars)', short: 'Tue' },
  { name: 'Budhavara', ruler: 'Budha (Mercury)', short: 'Wed' },
  { name: 'Guruvara', ruler: 'Guru (Jupiter)', short: 'Thu' },
  { name: 'Shukravara', ruler: 'Shukra (Venus)', short: 'Fri' },
  { name: 'Shanivara', ruler: 'Shani (Saturn)', short: 'Sat' }
];
const PANCHANGA_MASAS = [
  'Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada',
  'Ashvina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'
];
const PANCHANGA_RITUS = [
  'Vasanta (Spring)', 'Grishma (Summer)', 'Varsha (Monsoon)',
  'Sharad (Autumn)', 'Hemanta (Pre-Winter)', 'Shishira (Winter)'
];
const INAUSPICIOUS_YOGAS = new Set([0, 5, 8, 9, 12, 14, 16, 18, 26]);

export function getPanchangaJD(year, month, day, hour = 6) {
  let y = year, m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5 + (hour / 24);
}

export function getPanchangaSunLongitude(jd) {
  const T = (jd - 2451545.0) / 36525.0;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const Mrad = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * Math.PI / 180;
  const C = (1.914602 - 0.004817 * T) * Math.sin(Mrad) + (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) + 0.000289 * Math.sin(3 * Mrad);
  const trueLong = (((L0 + C) % 360) + 360) % 360;
  const omega = 125.04452 - 1934.136261 * T;
  return (((trueLong - 0.00569 - 0.00478 * Math.sin(omega * Math.PI / 180)) % 360) + 360) % 360;
}

export function getPanchangaMoonLongitude(jd) {
  const T = (jd - 2451545.0) / 36525.0;
  const toRad = Math.PI / 180;
  const Lprime = 218.3164477 + 481267.88123421 * T;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const Mprime = 134.9633964 + 477198.8675055 * T;
  const F = 93.2720950 + 483202.0175233 * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const deltaLong = 6.288774 * Math.sin(Mprime * toRad)
    + 1.274027 * Math.sin((2 * D - Mprime) * toRad)
    + 0.658314 * Math.sin(2 * D * toRad)
    + 0.213618 * Math.sin(2 * Mprime * toRad)
    - 0.185116 * E * Math.sin(M * toRad)
    - 0.114332 * Math.sin(2 * F * toRad)
    + 0.058793 * Math.sin((2 * D - 2 * Mprime) * toRad)
    + 0.057066 * E * Math.sin((2 * D - M - Mprime) * toRad)
    + 0.053322 * Math.sin((2 * D + Mprime) * toRad)
    + 0.045758 * E * Math.sin((2 * D - M) * toRad)
    - 0.040923 * E * Math.sin((Mprime - 2 * D) * toRad)
    - 0.034720 * E * Math.sin((2 * D - Mprime + M) * toRad)
    - 0.030383 * Math.sin((2 * D + M) * toRad)
    + 0.015327 * Math.sin((2 * D - 2 * F) * toRad)
    - 0.012528 * Math.sin((Mprime + 2 * F) * toRad)
    + 0.010980 * Math.sin((Mprime - 2 * F) * toRad)
    + 0.008541 * Math.sin((4 * D - Mprime) * toRad)
    + 0.007910 * Math.sin(4 * D * toRad)
    + 0.006783 * Math.sin((2 * D + 2 * Mprime) * toRad)
    + 0.005162 * Math.sin((Mprime - D) * toRad)
    + 0.004987 * E * Math.sin((D + M) * toRad)
    + 0.004036 * E * Math.sin((2 * D - Mprime - M) * toRad)
    + 0.003994 * Math.sin((2 * Mprime + 2 * D) * toRad)
    + 0.003861 * Math.sin(4 * D * toRad)
    + 0.003665 * Math.sin((2 * D - 3 * Mprime) * toRad);
  return (((Lprime + deltaLong + 0.15) % 360) + 360) % 360;
}

export function getPanchangaLahiriAyanamsha(jd) {
  const T = (jd - 2451545.0) / 36525.0;
  return (85885.53192 + 5029.0966 * T + 1.11161 * T * T) / 3600.0 + (34.0 / 3600.0);
}

function formatMinuteTo12h(totalMins) {
  let m = Math.round(totalMins) % 1440;
  if (m < 0) m += 1440;
  const hr24 = Math.floor(m / 60), mins = m % 60;
  return `${hr24 % 12 || 12}:${String(mins).padStart(2, '0')} ${hr24 < 12 ? 'AM' : 'PM'}`;
}

function getYogaInfo(idx) {
  const i = ((idx % 27) + 27) % 27, isAshubha = INAUSPICIOUS_YOGAS.has(i);
  return { index: i, num: i + 1, name: PANCHANGA_YOGAS[i], isAuspicious: !isAshubha, nature: isAshubha ? 'Inauspicious' : 'Auspicious' };
}

function getKaranaInfo(kIdx) {
  const idx = ((kIdx % 60) + 60) % 60;
  if (idx === 0) return { index: 0, num: 1, name: 'Kintughna', type: 'Fixed (Sthira)', isBhadra: false };
  if (idx >= 57) return { index: idx, num: idx + 1, name: ['Shakuni', 'Chatushpada', 'Naga'][idx - 57], type: 'Fixed (Sthira)', isBhadra: false };
  const mIdx = (idx - 1) % 7, isBhadra = mIdx === 6;
  return { index: idx, num: idx + 1, name: PANCHANGA_MOVABLE_KARANAS[mIdx], type: isBhadra ? 'Vishti (Bhadra)' : 'Movable (Chara)', isBhadra };
}

function calculateDayTransitions(y, m, d, sunriseMins) {
  const getAnglesAt = (offsetMins) => {
    const jd = getPanchangaJD(y, m, d, (sunriseMins + offsetMins - 330) / 60);
    const sunLong = getPanchangaSunLongitude(jd);
    const moonLong = getPanchangaMoonLongitude(jd);
    const ayanamsha = getPanchangaLahiriAyanamsha(jd);
    const sunSid = (sunLong - ayanamsha + 360) % 360;
    const moonSid = (moonLong - ayanamsha + 360) % 360;
    return { diff: (moonLong - sunLong + 360) % 360, yogaSum: (sunSid + moonSid) % 360, moonSid };
  };

  const configs = [
    { arr: [], idxOf: (a) => Math.floor(a.yogaSum / (360 / 27)) % 27, make: (i) => getYogaInfo(i) },
    { arr: [], idxOf: (a) => Math.floor(a.diff / 6) % 60, make: (i) => getKaranaInfo(i) },
    { arr: [], idxOf: (a) => Math.floor(a.diff / 12) % 30, make: (i) => ({ index: i, num: i + 1, name: `${i < 15 ? 'Shukla' : 'Krishna'} ${PANCHANGA_TITHIS[i]}` }) },
    { arr: [], idxOf: (a) => Math.floor(a.moonSid / (360 / 27)) % 27, make: (i) => ({ index: i, name: PANCHANGA_NAKSHATRAS[i] }) }
  ];

  const init = getAnglesAt(0);
  const curIdx = configs.map((c) => {
    const i = c.idxOf(init);
    c.arr.push({ ...c.make(i), startMins: sunriseMins, startTime: formatMinuteTo12h(sunriseMins) });
    return i;
  });

  const step = 10;
  for (let offset = step; offset <= 1440; offset += step) {
    const cur = getAnglesAt(offset);
    configs.forEach((c, ci) => {
      const nextIdx = c.idxOf(cur);
      if (nextIdx === curIdx[ci]) return;
      let low = offset - step, high = offset;
      for (let iter = 0; iter < 6; iter++) {
        const mid = (low + high) / 2;
        if (c.idxOf(getAnglesAt(mid)) === curIdx[ci]) low = mid; else high = mid;
      }
      const transMins = Math.round(sunriseMins + high);
      const tStr = formatMinuteTo12h(transMins);
      c.arr[c.arr.length - 1].endTime = tStr;
      c.arr[c.arr.length - 1].endMins = transMins;
      curIdx[ci] = nextIdx;
      c.arr.push({ ...c.make(nextIdx), startMins: transMins, startTime: tStr });
    });
  }

  configs.forEach(({ arr }) => {
    if (arr.length === 1) { arr[0].timingStr = 'Full Day (Till next Sunrise)'; arr[0].endTime = 'Next Day'; return; }
    arr.forEach((item, i) => {
      if (i === 0) item.timingStr = `Up to ${item.endTime}`;
      else if (i === arr.length - 1) { item.endTime ||= 'Next Day'; item.timingStr = `From ${item.startTime} onwards`; }
      else item.timingStr = `${item.startTime} - ${item.endTime}`;
    });
  });

  return { yogas: configs[0].arr, karanas: configs[1].arr, tithis: configs[2].arr, nakshatras: configs[3].arr };
}

export function getPanchangaForDate(ds) {
  if (!ds || typeof ds !== 'string') return null;
  const [y, m, d] = ds.split('-').map(Number);
  if (!y || !m || !d) return null;

  const jd = getPanchangaJD(y, m, d, 0.5);
  const sunLong = getPanchangaSunLongitude(jd);
  const moonLong = getPanchangaMoonLongitude(jd);
  const ayanamsha = getPanchangaLahiriAyanamsha(jd);
  const sunSid = (sunLong - ayanamsha + 360) % 360;
  const moonSid = (moonLong - ayanamsha + 360) % 360;

  const diff = (moonLong - sunLong + 360) % 360;
  const tithiIndex = Math.floor(diff / 12), tithiNum = tithiIndex + 1;
  const paksha = tithiIndex < 15 ? 'Shukla' : 'Krishna';
  const tithiName = PANCHANGA_TITHIS[tithiIndex];
  const isPurnima = tithiNum === 15, isAmavasya = tithiNum === 30;

  const nakIdx = Math.floor(moonSid / (360 / 27));
  const pada = Math.floor((moonSid % (360 / 27)) / (360 / 108)) + 1;
  const yogaIdx = Math.floor(((sunSid + moonSid) % 360) / (360 / 27));
  const karanaIdx = Math.floor(diff / 6);
  const karanaName = getKaranaInfo(karanaIdx).name;

  const dayOfWeek = new Date(y, m - 1, d, 12, 0, 0).getDay();
  const vara = PANCHANGA_VARAS[dayOfWeek];
  const illumPct = Math.round(((1 - Math.cos(diff * Math.PI / 180)) / 2) * 100);
  const isWaxing = diff < 180;
  const phaseName = (isAmavasya || illumPct <= 1) ? 'New Moon (Amavasya)'
    : (isPurnima || illumPct >= 99) ? 'Full Moon (Purnima)'
    : isWaxing ? (illumPct < 45 ? 'Waxing Crescent' : illumPct <= 55 ? 'First Quarter (Shukla Ashtami)' : 'Waxing Gibbous')
    : (illumPct > 55 ? 'Waning Gibbous' : illumPct >= 45 ? 'Third Quarter (Krishna Ashtami)' : 'Waning Crescent');

  const moonShadingStyle = isPurnima
    ? 'background:#ffffff;border-color:#cbd5e1;'
    : isAmavasya
      ? 'background:#cbd5e1;border-color:#94a3b8;'
      : isWaxing
        ? `background:linear-gradient(to right,#cbd5e1 ${100 - illumPct}%,#ffffff ${100 - illumPct}%);border-color:#94a3b8;`
        : `background:linear-gradient(to right,#ffffff ${illumPct}%,#cbd5e1 ${illumPct}%);border-color:#94a3b8;`;

  const sunSidAtAmavasya = (sunSid - ((diff / 12.190747) * 0.985647) + 360) % 360;
  const amantaMasaIdx = (Math.floor(sunSidAtAmavasya / 30) + 1) % 12;

  const dayMinsOffset = Math.round(23.44 * Math.sin(sunLong * Math.PI / 180) * 1.6);
  const sunriseMins = 375 - dayMinsOffset, sunsetMins = 1095 + dayMinsOffset;
  const slot8 = (sunsetMins - sunriseMins) / 8, slot15 = (sunsetMins - sunriseMins) / 15;
  const rSlot = [7, 1, 6, 4, 5, 3, 2][dayOfWeek], ySlot = [4, 3, 2, 1, 0, 6, 5][dayOfWeek];
  const dSlots = [[13], [8, 11], [5, 10], [7], [11, 12], [3, 8], [1, 2]][dayOfWeek];
  const abStart = dayOfWeek === 3 ? null : sunriseMins + 7 * slot15;
  const abEnd = dayOfWeek === 3 ? null : sunriseMins + 8 * slot15;

  let festival = '';
  if (tithiNum === 11 || tithiNum === 26) festival = 'Ekadashi Vrata';
  else if (tithiNum === 13 || tithiNum === 28) festival = 'Pradosham Vrata';
  else if (tithiNum === 15) festival = 'Purnima (Full Moon)';
  else if (tithiNum === 30) festival = 'Amavasya (New Moon)';
  else if (tithiNum === 19) festival = 'Sankashti Chaturthi';
  else if (tithiNum === 4) festival = 'Vinayaka Chaturthi';
  else if (tithiNum === 29) festival = 'Masa Shivaratri';

  const trans = calculateDayTransitions(y, m, d, sunriseMins);
  const fmtRange = (a, b) => `${formatMinuteTo12h(a)} - ${formatMinuteTo12h(b)}`;
  return {
    dateStr: ds,
    tithi: {
      index: tithiIndex, num: tithiNum, name: `${paksha} ${tithiName}`,
      shortName: `${paksha === 'Shukla' ? 'Sh. ' : 'Kr. '}${tithiName}`,
      paksha, isPurnima, isAmavasya,
      endTime: trans.tithis[0]?.endTime || null, nextTithi: trans.tithis[1]?.name || null
    },
    tithis: trans.tithis,
    nakshatra: {
      index: nakIdx, name: PANCHANGA_NAKSHATRAS[nakIdx], pada,
      endTime: trans.nakshatras[0]?.endTime || null, nextNakshatra: trans.nakshatras[1]?.name || null
    },
    nakshatras: trans.nakshatras,
    yoga: trans.yogas[0] || { index: yogaIdx, name: PANCHANGA_YOGAS[yogaIdx] },
    yogas: trans.yogas,
    karana: trans.karanas[0] || { index: karanaIdx, name: karanaName },
    karanas: trans.karanas,
    vara,
    moon: { illumPct, isWaxing, phaseName, shadingStyle: moonShadingStyle },
    meta: {
      masa: `${PANCHANGA_MASAS[amantaMasaIdx]} (Amanta) Masa`,
      ritu: PANCHANGA_RITUS[Math.floor(amantaMasaIdx / 2)],
      ayanam: (sunLong >= 270 || sunLong < 90) ? 'Uttarayana (Northern Solar Path)' : 'Dakshinayana (Southern Solar Path)'
    },
    timings: { sunrise: formatMinuteTo12h(sunriseMins), sunset: formatMinuteTo12h(sunsetMins), sunriseMins, sunsetMins },
    rahuKalam: { startMins: sunriseMins + rSlot * slot8, endMins: sunriseMins + (rSlot + 1) * slot8, str: fmtRange(sunriseMins + rSlot * slot8, sunriseMins + (rSlot + 1) * slot8), short: fmtRange(sunriseMins + rSlot * slot8, sunriseMins + (rSlot + 1) * slot8) },
    yamagandam: { startMins: sunriseMins + ySlot * slot8, endMins: sunriseMins + (ySlot + 1) * slot8, str: fmtRange(sunriseMins + ySlot * slot8, sunriseMins + (ySlot + 1) * slot8) },
    durmuhurtham: {
      ranges: dSlots.map((s) => ({ start: sunriseMins + s * slot15, end: sunriseMins + (s + 1) * slot15 })),
      str: dSlots.map((s) => fmtRange(sunriseMins + s * slot15, sunriseMins + (s + 1) * slot15)).join(', ')
    },
    abhijit: { valid: dayOfWeek !== 3, startMins: abStart, endMins: abEnd, str: abStart !== null ? fmtRange(abStart, abEnd) : 'None (Cancelled on Wednesday)' },
    brahma: { startMins: sunriseMins - 96, endMins: sunriseMins - 48, str: fmtRange(sunriseMins - 96, sunriseMins - 48) },
    festival
  };
}

export function generateMuhurtaCircleSvg(p, currentMinutesNow) {
  if (!p) return '';
  const cx = 125, cy = 125, r = 85, strokeW = 28;
  const minsToAngle = (mins) => ((((mins - 720) % 1440) + 1440) % 1440) / 1440 * 360 - 90;
  const polar = (rad, deg) => ({ x: cx + rad * Math.cos(deg * Math.PI / 180), y: cy + rad * Math.sin(deg * Math.PI / 180) });
  const arc = (sDeg, eDeg) => {
    const st = polar(r, eDeg), en = polar(r, sDeg);
    let d = eDeg - sDeg; if (d < 0) d += 360;
    return `M ${st.x} ${st.y} A ${r} ${r} 0 ${d <= 180 ? 0 : 1} 0 ${en.x} ${en.y}`;
  };

  const bad = [
    { name: 'Rahu Kalam', start: p.rahuKalam.startMins, end: p.rahuKalam.endMins },
    { name: 'Yamagandam', start: p.yamagandam.startMins, end: p.yamagandam.endMins },
    ...(p.durmuhurtham?.ranges || []).map((dr) => ({ name: 'Durmuhurtham', start: dr.start, end: dr.end }))
  ];
  const good = [
    { name: 'Brahma Muhurta', start: p.brahma.startMins, end: p.brahma.endMins },
    ...(p.abhijit?.valid && p.abhijit.startMins != null ? [{ name: 'Abhijit Muhurta', start: p.abhijit.startMins, end: p.abhijit.endMins }] : [])
  ];

  let svg = `<svg class="muhurta-circle-svg muhurta-dial-svg muhurta-svg" viewBox="0 0 250 250" role="img" aria-label="24-Hour Muhurta Dial">`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#22c55e" stroke-width="${strokeW}" opacity="0.95" />`;
  good.forEach((it) => { svg += `<path d="${arc(minsToAngle(it.start), minsToAngle(it.end))}" fill="none" stroke="#10b981" stroke-width="${strokeW + 2}" class="muhurta-arc-green"><title>${escapeHtml(it.name)}</title></path>`; });
  bad.forEach((it) => { svg += `<path d="${arc(minsToAngle(it.start), minsToAngle(it.end))}" fill="none" stroke="#ef4444" stroke-width="${strokeW + 1}" class="muhurta-arc-red"><title>${escapeHtml(it.name)}</title></path>`; });

  [['12 PM', 720], ['3 PM', 900], ['6 PM', 1080], ['9 PM', 1260], ['12 AM', 0], ['3 AM', 180], ['6 AM', 360], ['9 AM', 540]].forEach(([lbl, mins]) => {
    const pt = polar(r + strokeW / 2 + 10, minsToAngle(mins));
    svg += `<text x="${pt.x}" y="${pt.y + 1}" font-size="8.5" font-weight="700" fill="var(--text-secondary)" text-anchor="middle" dominant-baseline="middle">${lbl}</text>`;
  });

  const isToday = p.dateStr === getTodayStr();
  let inBad = false, activeBad = '';
  if (isToday) {
    const curMins = currentMinutesNow ?? (new Date().getHours() * 60 + new Date().getMinutes());
    const ang = minsToAngle(curMins);
    const pIn = polar(r, ang), pOut = polar(r + strokeW / 2 + 2, ang);
    bad.forEach((k) => { if (curMins >= k.start && curMins <= k.end) { inBad = true; activeBad = k.name; } });
    const col = inBad ? '#ef4444' : '#22c55e';
    svg += `<line x1="${cx}" y1="${cy}" x2="${pIn.x}" y2="${pIn.y}" stroke="${col}" stroke-width="3" stroke-linecap="round" class="muhurta-needle" />`;
    svg += `<circle cx="${pOut.x}" cy="${pOut.y}" r="4" fill="${col}" stroke="#ffffff" stroke-width="1.5" />`;
  }

  svg += `<circle cx="${cx}" cy="${cy}" r="45" fill="var(--card-bg)" stroke="var(--border)" stroke-width="1.5" />`;
  svg += `<text x="${cx}" y="${cy - 4}" font-size="11" font-weight="800" fill="${isToday ? (inBad ? '#ef4444' : '#22c55e') : 'var(--text)'}" text-anchor="middle" dominant-baseline="middle">${isToday ? (inBad ? 'ASHUBHA' : 'SHUBHA') : '24H DIAL'}</text>`;
  svg += `<text x="${cx}" y="${cy + 10}" font-size="8" font-weight="600" fill="var(--text-secondary)" text-anchor="middle" dominant-baseline="middle">${escapeHtml(isToday ? (inBad ? activeBad : 'Safe / Clear') : p.vara.name)}</text></svg>`;
  return svg;
}

export function renderPanchangaDetailHTML(ds) {
  const p = getPanchangaForDate(ds);
  if (!p) return '<div class="panchanga-card"><div class="today-agenda-empty">Select a date to view Vedic Panchanga details.</div></div>';
  const curMins = new Date().getHours() * 60 + new Date().getMinutes();
  return `
    <div class="panchanga-detail-container">
      <div class="panchanga-meta-banner"><span style="font-weight:750;">&#128334; ${escapeHtml(p.meta.masa)}</span><span class="pj-badge purple">${escapeHtml(p.meta.ritu)}</span><span class="pj-badge accent">${escapeHtml(p.meta.ayanam)}</span></div>
      <div class="panchanga-card">
        <div class="panchanga-card-head"><span class="panchanga-card-title">&#9775; 24-Hour Muhurta Chakra (Daily Auspicious Dial)</span><span class="task-meta-pill">360&deg; Day Dial</span></div>
        <div class="muhurta-dial-wrapper">${generateMuhurtaCircleSvg(p, curMins)}</div>
        <div class="muhurta-legend-grid">
          <div class="muhurta-legend-item ashubha"><span class="muhurta-legend-title">&#128308; Rahu Kalam</span><span class="muhurta-legend-time">${escapeHtml(p.rahuKalam.str)}</span></div>
          <div class="muhurta-legend-item ashubha"><span class="muhurta-legend-title">&#128308; Yamagandam</span><span class="muhurta-legend-time">${escapeHtml(p.yamagandam.str)}</span></div>
          ${p.durmuhurtham?.str ? `<div class="muhurta-legend-item ashubha"><span class="muhurta-legend-title">&#128308; Durmuhurtham</span><span class="muhurta-legend-time">${escapeHtml(p.durmuhurtham.str)}</span></div>` : ''}
          ${p.abhijit?.valid ? `<div class="muhurta-legend-item shubha"><span class="muhurta-legend-title">&#128994; Abhijit Muhurta</span><span class="muhurta-legend-time">${escapeHtml(p.abhijit.str)}</span></div>` : ''}
          <div class="muhurta-legend-item shubha"><span class="muhurta-legend-title">&#128994; Brahma Muhurta</span><span class="muhurta-legend-time">${escapeHtml(p.brahma.str)}</span></div>
        </div>
      </div>
      <div class="panchanga-card">
        <div class="panchanga-card-head"><span class="panchanga-card-title">&#127774; Five Limbs of the Day (Pancha-Angas)</span><span class="task-meta-pill">Drik Ganita</span></div>
        <div class="panchanga-limbs-grid">
          <div class="panchanga-limb-cell"><span class="panchanga-limb-label">1. Tithi (Lunar Day)</span><span class="panchanga-limb-value">${escapeHtml(p.tithi.name)}</span>${p.tithi.endTime && p.tithi.endTime !== 'Next Day' ? `<span class="panchanga-limb-timing-sub">&#8987; Up to ${escapeHtml(p.tithi.endTime)}${p.tithi.nextTithi ? `, then ${escapeHtml(p.tithi.nextTithi)}` : ''}</span>` : ''}<span class="panchanga-limb-extra">Moon Illumination: ${p.moon.illumPct}% (${escapeHtml(p.moon.phaseName)})</span></div>
          <div class="panchanga-limb-cell"><span class="panchanga-limb-label">2. Vara (Vedic Solar Day)</span><span class="panchanga-limb-value">${escapeHtml(p.vara.name)}</span><span class="panchanga-limb-extra">Ruler: ${escapeHtml(p.vara.ruler)}</span></div>
          <div class="panchanga-limb-cell"><span class="panchanga-limb-label">3. Nakshatra (Constellation)</span><span class="panchanga-limb-value">${escapeHtml(p.nakshatra.name)}</span>${p.nakshatra.endTime && p.nakshatra.endTime !== 'Next Day' ? `<span class="panchanga-limb-timing-sub">&#8987; Up to ${escapeHtml(p.nakshatra.endTime)}${p.nakshatra.nextNakshatra ? `, then ${escapeHtml(p.nakshatra.nextNakshatra)}` : ''}</span>` : ''}<span class="panchanga-limb-extra">Pada: ${p.nakshatra.pada} of 4</span></div>
          <div class="panchanga-limb-cell"><div style="display:flex;justify-content:space-between;"><span class="panchanga-limb-label">4. Yoga (Luni-Solar)</span><span class="task-meta-pill">${p.yogas.length} Active</span></div><div class="panchanga-sub-items">${p.yogas.map((y, idx) => `<div class="panchanga-sub-item ${y.isAuspicious ? 'shubha-border' : 'ashubha-border'}"><div class="panchanga-sub-item-header"><span>${idx + 1}. ${escapeHtml(y.name)}</span><span class="pj-badge ${y.isAuspicious ? 'good' : 'bad'}">${y.isAuspicious ? '&#128994; Auspicious' : '&#128308; Inauspicious'}</span></div><div class="panchanga-sub-item-timing">${escapeHtml(y.timingStr)} (Yoga ${y.num}/27)</div></div>`).join('')}</div></div>
          <div class="panchanga-limb-cell"><div style="display:flex;justify-content:space-between;"><span class="panchanga-limb-label">5. Karana (Half-Tithi)</span><span class="task-meta-pill">${p.karanas.length} Active</span></div><div class="panchanga-sub-items">${p.karanas.map((k, idx) => `<div class="panchanga-sub-item ${k.isBhadra ? 'ashubha-border' : ''}"><div class="panchanga-sub-item-header"><span>${idx + 1}. ${escapeHtml(k.name)}</span><span class="pj-badge ${k.isBhadra ? 'bad' : ''}">${escapeHtml(k.type)}</span></div><div class="panchanga-sub-item-timing">${escapeHtml(k.timingStr)} (Karana ${k.num}/60)</div></div>`).join('')}</div></div>
        </div>
      </div>
      <div class="panchanga-card"><div class="panchanga-card-head"><span class="panchanga-card-title">&#9728; Sun Timings &amp; Observances</span></div><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;"><div>&#9728; <strong>Sunrise:</strong> ${escapeHtml(p.timings.sunrise)}</div><div>&#127749; <strong>Sunset:</strong> ${escapeHtml(p.timings.sunset)}</div>${p.festival ? `<div>&#127881; <strong>Vrata:</strong> <span class="panchanga-festival-badge">${escapeHtml(p.festival)}</span></div>` : ''}</div></div>
    </div>`;
}

export function openPanchangaModal(ds) {
  const target = ds || state.selectedDateStr || getTodayStr();
  emit('calendar:select-date', { dateStr: target });
  const badge = document.getElementById('panchangaModalDateBadge');
  const body = document.getElementById('panchangaModalBody');
  if (!body) return;
  if (badge) badge.textContent = getFormattedDate(target);
  body.innerHTML = renderPanchangaDetailHTML(target);
  ModalStack.open('panchangaModalOverlay', closePanchangaModal);
}

export function closePanchangaModal() {
  ModalStack.close('panchangaModalOverlay');
}

export function initPanchanga() {
  document.getElementById('panchangaModalClose')?.addEventListener('click', closePanchangaModal);
  document.getElementById('btnPanchangaModalDone')?.addEventListener('click', closePanchangaModal);
  document.getElementById('panchangaModalOverlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'panchangaModalOverlay') closePanchangaModal();
  });
  on('panchanga:render-detail', ({ dateStr } = {}) => {
    const listEl = document.getElementById('taskList');
    if (listEl) listEl.innerHTML = renderPanchangaDetailHTML(dateStr || state.selectedDateStr);
    document.getElementById('taskToolbar')?.classList.add('disabled');
  });
}
