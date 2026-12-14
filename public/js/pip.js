// Pip, the Gift Draw mascot: a little present with a big gold bow.
// pipSVG({ mood: 'happy' | 'joy' | 'wow' | 'sleepy', slip: '?' | '3' | null, wave: true })

const INK = '#3b0d17';

function eyes(mood) {
  if (mood === 'joy') {
    return `<g class="pip-eyes" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round">
      <path d="M62 140 Q74 124 86 140"/><path d="M114 140 Q126 124 138 140"/></g>`;
  }
  if (mood === 'sleepy') {
    return `<g class="pip-eyes" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round">
      <path d="M63 136 Q74 145 85 136"/><path d="M115 136 Q126 145 137 136"/></g>`;
  }
  const big = mood === 'wow' ? 1.12 : 1;
  return `<g class="pip-eyes">
    <ellipse cx="74" cy="136" rx="${11 * big}" ry="${14 * big}" fill="#2a0b12"/>
    <ellipse cx="126" cy="136" rx="${11 * big}" ry="${14 * big}" fill="#2a0b12"/>
    <circle cx="78.5" cy="129.5" r="4.6" fill="#fff"/><circle cx="130.5" cy="129.5" r="4.6" fill="#fff"/>
    <circle cx="70.5" cy="142" r="2.1" fill="#fff"/><circle cx="122.5" cy="142" r="2.1" fill="#fff"/></g>`;
}

function mouth(mood) {
  if (mood === 'joy') {
    return `<path d="M88 151 Q100 151 112 151 Q110 168 100 168 Q90 168 88 151 Z" fill="#5e1020" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M93 161 Q100 156 107 161 Q104 166 100 166 Q96 166 93 161 Z" fill="#ff7b93"/>`;
  }
  if (mood === 'wow') return `<ellipse cx="100" cy="158" rx="7" ry="8.5" fill="#5e1020" stroke="${INK}" stroke-width="4"/>`;
  return `<path d="M91 153 Q100 163 109 153" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
}

export function pipSVG(opts = {}) {
  const mood = opts.mood || 'happy';
  const slip = opts.slip == null ? null : String(opts.slip);
  const uid = 'p' + Math.random().toString(36).slice(2, 8);
  const slipArm = slip != null ? `
    <g class="pip-holding">
      <path d="M154 150 C 168 154 176 162 174 172" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
      <path d="M154 150 C 168 154 176 162 174 172" fill="none" stroke="#d92c47" stroke-width="7" stroke-linecap="round"/>
      <g transform="rotate(10 172 186)">
        <rect x="150" y="160" width="46" height="54" rx="5" fill="#fff8e8" stroke="${INK}" stroke-width="4.5"/>
        <path d="M156 172 H190 M156 202 H190" stroke="#e9d6b0" stroke-width="2"/>
        <text x="173" y="198" text-anchor="middle" font-family="Fredoka, 'Baloo 2', system-ui, sans-serif" font-weight="700"
          font-size="${slip.length > 1 ? 24 : 30}" fill="#c71f3c">${slip.replace(/[<>&"]/g, '')}</text>
      </g>
      <circle cx="172" cy="176" r="9.5" fill="#e8384f" stroke="${INK}" stroke-width="4.5"/>
    </g>` : `
    <path d="M156 152 C 168 160 172 170 168 180" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
    <path d="M156 152 C 168 160 172 170 168 180" fill="none" stroke="#d92c47" stroke-width="7" stroke-linecap="round"/>
    <circle cx="168" cy="182" r="9.5" fill="#e8384f" stroke="${INK}" stroke-width="4.5"/>`;

  return `<svg class="pip pip-${mood}${opts.wave === false ? '' : ' pip-waving'}" viewBox="0 0 210 230" role="img" aria-label="Pip the gift mascot" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="${uid}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0485f"/><stop offset="1" stop-color="#c41c3a"/></linearGradient>
    <linearGradient id="${uid}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6176"/><stop offset="1" stop-color="#dc2c48"/></linearGradient>
    <linearGradient id="${uid}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#e9a93a"/></linearGradient>
    <clipPath id="${uid}cb"><rect x="40" y="94" width="120" height="102" rx="20"/></clipPath>
    <clipPath id="${uid}cl"><rect x="30" y="72" width="140" height="34" rx="12"/></clipPath>
  </defs>
  <ellipse class="pip-shadow" cx="102" cy="219" rx="58" ry="8" fill="#000" opacity=".22"/>
  <g class="pip-bounce">
    <ellipse cx="77" cy="204" rx="18" ry="10" fill="#8f1730" stroke="${INK}" stroke-width="4.5"/>
    <ellipse cx="123" cy="204" rx="18" ry="10" fill="#8f1730" stroke="${INK}" stroke-width="4.5"/>
    <g class="pip-wave">
      <path d="M46 142 C 30 134 20 120 22 106" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
      <path d="M46 142 C 30 134 20 120 22 106" fill="none" stroke="#d92c47" stroke-width="7" stroke-linecap="round"/>
      <circle cx="22" cy="102" r="10" fill="#e8384f" stroke="${INK}" stroke-width="4.5"/>
    </g>
    <rect x="40" y="94" width="120" height="102" rx="20" fill="url(#${uid}b)"/>
    <g clip-path="url(#${uid}cb)">
      <rect x="88" y="90" width="24" height="110" fill="url(#${uid}g)"/>
      <path d="M88 90 V200 M112 90 V200" stroke="${INK}" stroke-width="3.5"/>
      <path d="M40 184 H160 V200 H40 Z" fill="#000" opacity=".1"/>
    </g>
    <rect x="40" y="94" width="120" height="102" rx="20" fill="none" stroke="${INK}" stroke-width="5"/>
    <path d="M52 110 Q52 102 62 102 H76" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/>
    ${slipArm}
    <g class="pip-lid">
      <rect x="30" y="72" width="140" height="34" rx="12" fill="url(#${uid}l)"/>
      <g clip-path="url(#${uid}cl)">
        <rect x="86" y="68" width="28" height="42" fill="url(#${uid}g)"/>
        <path d="M86 68 V110 M114 68 V110" stroke="${INK}" stroke-width="3.5"/>
      </g>
      <rect x="30" y="72" width="140" height="34" rx="12" fill="none" stroke="${INK}" stroke-width="5"/>
      <path d="M42 82 H70" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>
      <g class="pip-bow">
        <path d="M100 74 C 82 36 42 42 54 68 C 61 80 86 80 100 74 Z" fill="url(#${uid}g)" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M100 74 C 118 36 158 42 146 68 C 139 80 114 80 100 74 Z" fill="url(#${uid}g)" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M92 68 C 82 54 66 54 66 64" fill="none" stroke="#c98a22" stroke-width="4" stroke-linecap="round"/>
        <path d="M108 68 C 118 54 134 54 134 64" fill="none" stroke="#c98a22" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="100" cy="75" rx="13" ry="11" fill="url(#${uid}g)" stroke="${INK}" stroke-width="4.5"/>
        <path d="M95 71 Q99 69 103 70" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".8"/>
      </g>
    </g>
    ${eyes(mood)}
    <ellipse cx="59" cy="157" rx="9" ry="5.5" fill="#ff9aae" opacity=".85"/>
    <ellipse cx="141" cy="157" rx="9" ry="5.5" fill="#ff9aae" opacity=".85"/>
    ${mouth(mood)}
  </g>
</svg>`;
}

// Compact mark (just Pip's face and bow) for the logo and favicon.
export function pipMark() {
  return `<svg class="pip-mark" viewBox="26 30 148 172" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <rect x="40" y="94" width="120" height="102" rx="20" fill="#e3304b" stroke="${INK}" stroke-width="6"/>
  <rect x="88" y="97" width="24" height="96" fill="#f7c548"/>
  <path d="M88 97 V193 M112 97 V193" stroke="${INK}" stroke-width="4"/>
  <rect x="30" y="72" width="140" height="34" rx="12" fill="#f04a60" stroke="${INK}" stroke-width="6"/>
  <rect x="86" y="75" width="28" height="28" fill="#f7c548"/>
  <path d="M86 75 V103 M114 75 V103" stroke="${INK}" stroke-width="4"/>
  <path d="M100 74 C 82 36 42 42 54 68 C 61 80 86 80 100 74 Z" fill="#f7c548" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
  <path d="M100 74 C 118 36 158 42 146 68 C 139 80 114 80 100 74 Z" fill="#f7c548" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
  <ellipse cx="100" cy="75" rx="13" ry="11" fill="#f7c548" stroke="${INK}" stroke-width="5.5"/>
  <g class="pip-eyes"><ellipse cx="72" cy="138" rx="12" ry="15" fill="#2a0b12"/><ellipse cx="128" cy="138" rx="12" ry="15" fill="#2a0b12"/>
  <circle cx="77" cy="131" r="5" fill="#fff"/><circle cx="133" cy="131" r="5" fill="#fff"/></g>
  <path d="M90 158 Q100 168 110 158" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
</svg>`;
}
