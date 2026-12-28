(() => {
  'use strict';
  const doc = document.documentElement, body = document.body;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  // Menu
  const menu = $('.menu'), nav = $('#nav');
  const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', e => { if (!e.target.closest('.top-in')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
  $('.top-in').addEventListener('focusout', e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMenu(false); });

  // Entrances, and pausing looped motion that nobody can see
  const seen = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    e.target.classList.add('in');
    setTimeout(() => e.target.classList.add('done'), 1500);
  }), { threshold: .06, rootMargin: '0px 0px -4% 0px' });
  $$('.rv').forEach(el => seen.observe(el));
  const near = new IntersectionObserver(list => list.forEach(e => e.target.classList.toggle('off', !e.isIntersecting)), { rootMargin: '80px' });
  $$('main > section, main > div').forEach(el => near.observe(el));

  // Scroll progress, back to top, current section in the menu
  const bar = $('.progress'), up = $('.up');
  const links = $$('a[href^="#"]', nav), marks = links.map(a => $(a.getAttribute('href')));
  let queued = false;
  const onScroll = () => {
    queued = false;
    const max = doc.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    up.classList.toggle('on', scrollY > 700);
    let now = -1;
    marks.forEach((m, i) => { if (m && m.getBoundingClientRect().top < innerHeight * .4) now = i; });
    if (scrollY > max - 8 && marks.at(-1)) now = marks.length - 1;
    links.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  up.addEventListener('click', () => { scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); $('.brand').focus({ preventScroll: true }); });

  // Cursor, card tilt and depth in the hero (mouse only)
  if (fine.matches && !still.matches) {
    const dot = $('.dot-c'), ring = $('.ring-c');
    let x = 0, y = 0, rx = 0, ry = 0, run = false;
    const tick = () => {
      rx += (x - rx) * .18; ry += (y - ry) * .18;
      dot.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      ring.style.transform = `translate(${rx}px,${ry}px) translate(-50%,-50%)`;
      if (Math.abs(x - rx) + Math.abs(y - ry) > .3) requestAnimationFrame(tick); else run = false;
    };
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      body.classList.add('cur');
      body.classList.toggle('cur-on', !!e.target.closest('a,button,summary,label,select'));
      if (!run) { run = true; requestAnimationFrame(tick); }
    }, { passive: true });
    doc.addEventListener('mouseleave', () => body.classList.remove('cur'));

    $$('.card:not(.flat)').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect(), k = Math.min(1, 420 / r.width) * 7;
        card.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * k}deg`);
        card.style.setProperty('--rx', `${(.5 - (e.clientY - r.top) / r.height) * k}deg`);
      }, { passive: true });
      card.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
    });
    const hero = $('.hero'), layers = $$('.depth');
    hero.addEventListener('pointermove', e => {
      const dx = e.clientX / innerWidth - .5, dy = e.clientY / innerHeight - .5;
      layers.forEach(l => { l.style.transform = `translate3d(${dx * l.dataset.z}px,${dy * l.dataset.z}px,0)`; });
    }, { passive: true });
  }

  // The globe: a real sphere, drawn live. Falls back to the still picture.
  const globe = $('.globe');
  const spinGlobe = () => {
    const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return;
    const css = getComputedStyle(doc), rgb = n => { const h = css.getPropertyValue(n).trim(); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=a*1.02;gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 r;uniform float px;uniform vec3 sea,land,edge;
      float m(vec2 u){return texture2D(t,u).r;}
      void main(){float d=length(v);if(d>1.01)discard;vec3 n=vec3(v,sqrt(max(0.,1.-d*d)));
      float c=cos(r.y),s=sin(r.y);vec3 q=vec3(n.x,c*n.y+s*n.z,-s*n.y+c*n.z);
      vec2 u=vec2(fract(atan(q.x,q.z)/6.2831853+r.x),.5-asin(clamp(q.y,-1.,1.))/3.1415927);
      float h=m(u),e=.0035,gx=m(u+vec2(e,0.))-m(u-vec2(e,0.)),gy=m(u+vec2(0.,e*2.))-m(u-vec2(0.,e*2.));
      float a=smoothstep(.35,.6,h);vec3 east=normalize(vec3(n.z,0.,-n.x)+1e-4),north=cross(n,east);
      vec3 b=normalize(n-(east*gx-north*gy)*.55),l=normalize(vec3(-.5,.75,.75));
      float df=max(0.,dot(b,l)),sp=pow(max(0.,dot(b,normalize(l+vec3(0.,0.,1.)))),mix(34.,16.,a))*mix(.5,.22,a);
      vec3 k=mix(sea,land,a);k=mix(k*edge,k,.42+.62*df)+sp;k+=pow(1.-n.z,3.)*.22;
      float o=smoothstep(1.,1.-px,d);gl_FragColor=vec4(clamp(k,0.,1.)*o,o);}`));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(p, n);
    const map = new Image();
    map.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, map);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform3fv(u('sea'), rgb('--sea')); gl.uniform3fv(u('land'), rgb('--land')); gl.uniform3fv(u('edge'), rgb('--globe-shade'));
      let lon = .66, vel = .05, last = 0, drag = null, live = true, raf = 0;
      const size = () => { const w = Math.round(globe.clientWidth * Math.min(2, devicePixelRatio || 1)); if (cv.width !== w) { cv.width = cv.height = w; gl.viewport(0, 0, w, w); gl.uniform1f(u('px'), 3 / w); } };
      const frame = t => {
        raf = 0;
        const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
        if (!drag) { vel += (.05 - vel) * Math.min(1, dt * 1.6); lon -= vel * dt; }
        size(); gl.uniform2f(u('r'), ((lon % 1) + 1) % 1, .3); gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (live && !still.matches) raf = requestAnimationFrame(frame);
      };
      const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
      new IntersectionObserver(([e]) => { live = e.isIntersecting; if (live) wake(); }).observe(globe);
      addEventListener('resize', wake, { passive: true });
      cv.addEventListener('webglcontextlost', () => { live = false; globe.classList.remove('live'); });
      if (fine.matches && !still.matches) {
        cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: e.timeStamp }; cv.setPointerCapture(e.pointerId); });
        cv.addEventListener('pointermove', e => { if (!drag) return; const dx = (e.clientX - drag.x) / (cv.clientWidth * 2.4); lon -= dx; vel = Math.max(-1, Math.min(1, dx / Math.max(.008, (e.timeStamp - drag.t) / 1000))); drag = { x: e.clientX, t: e.timeStamp }; });
        const end = () => { drag = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      }
      globe.append(cv); globe.classList.add('live'); wake();
    };
    map.src = 'data:image/webp;base64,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';
  };
  if (globe) spinGlobe();
  // Anything scrolled past too quickly to animate is simply shown
  let settle = 0;
  addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(() => $$('.rv:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in', 'done'); }), 120); }, { passive: true });
  // The slate: one board per person
  const tabs = $$('[role=tab]');
  const pick = (t, focus) => {
    tabs.forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); o.tabIndex = on ? 0 : -1; $('#' + o.getAttribute('aria-controls')).hidden = !on; });
    if (focus) t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault(); pick(tabs.at(n % tabs.length), true);
    });
  });
  pick(tabs[0]);
})();
