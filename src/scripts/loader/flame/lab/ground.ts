import type * as THREE from 'three';

// Lab test toggles shared by every lab page (buttons in LabShell): dark /
// light ground and the ground texture (GROUND_GLSL). The choice is shared
// across pages and remembered in this browser; ?theme=light&tex=sans
// override it (frozen screenshots).

export const TEXTURES = ['grain', 'sans'] as const;

const KEY = 'lab-ground-v2';

export function groundUniforms(): Record<string, THREE.IUniform> {
  return {
    uTheme: { value: 0 },
    uTex: { value: 0 },
    uDpr: { value: 1 },
  };
}

function read(): { light: boolean; tex: number } {
  let saved: { light?: boolean; tex?: number } = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    /* blocked storage / bad JSON: defaults */
  }
  const query = new URLSearchParams(location.search);
  const qTex = TEXTURES.indexOf(query.get('tex') as (typeof TEXTURES)[number]);
  return {
    light: query.has('theme') ? query.get('theme') === 'light' : !!saved.light,
    tex: qTex >= 0 ? qTex : Number.isInteger(saved.tex) && saved.tex! < TEXTURES.length ? saved.tex! : 0,
  };
}

/** Wires the two buttons; `onChange` runs now and on every click (redraw there). */
export function initGround(
  uniforms: Record<string, THREE.IUniform>,
  onChange: () => void,
  { darkOnly = false } = {}
): void {
  const themeBtn = document.getElementById('theme');
  const texBtn = document.getElementById('texture');
  const state = read();
  // darkOnly (spark): no light ground, no button - and the shared saved
  // choice is left alone for the other lab pages
  const savedLight = state.light;
  if (darkOnly) {
    state.light = false;
    themeBtn?.remove();
  }

  const apply = () => {
    uniforms.uTheme.value = state.light ? 1 : 0;
    uniforms.uTex.value = state.tex;
    document.documentElement.classList.toggle('is-light', state.light);
    if (themeBtn) themeBtn.textContent = `Fond : ${state.light ? 'clair' : 'sombre'}`;
    if (texBtn) texBtn.textContent = `Texture : ${TEXTURES[state.tex]}`;
    try {
      localStorage.setItem(KEY, JSON.stringify(darkOnly ? { ...state, light: savedLight } : state));
    } catch {
      /* not remembered, that's all */
    }
    onChange();
  };

  themeBtn?.addEventListener('click', () => {
    state.light = !state.light;
    apply();
  });
  texBtn?.addEventListener('click', () => {
    state.tex = (state.tex + 1) % TEXTURES.length;
    apply();
  });
  apply();
}
