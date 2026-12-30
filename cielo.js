// Cielo negro con estrellas (29/12/2026). Tranquilo a propósito: las estrellas se ven en los márgenes y se apagan detrás del texto
// (cielo.css). Solo en la portada hay movimiento, y muy leve.
(() => {
  const caja = document.createElement("div");
  caja.id = "cielo";
  caja.setAttribute("aria-hidden", "true");
  document.body.prepend(caja);
  const quieto = !document.body.classList.contains("c-portada") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CAPAS = [
    { cada: 1250, r: [0.35, 0.8], luz: [0.35, 0.85], vel: 0.008 },
    { cada: 9000, r: [0.7, 1.25], luz: [0.55, 0.95], vel: 0.016, late: "11s", aura: [4.5, 0.2] },
    { cada: 60000, r: [1, 1.5], luz: [0.7, 0.9], vel: 0.026, brillo: true, aura: [11, 0.42] },
  ];
  const TONOS = ["255,255,255", "255,255,255", "228,240,255", "255,247,232"]; // blancas (pedido del dueño, 29/12)
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const entre = ([a, b]) => a + (b - a) * azar();
  let ancho = 0;
  const MARGEN = 460;
  const lienzos = CAPAS.map((c) => {
    const l = document.createElement("canvas");
    if (c.late && !quieto) l.style.animation = `titila ${c.late} ease-in-out infinite alternate`;
    caja.append(l);
    return l;
  });
  const pinta = () => {
    if (innerWidth === ancho) return; // en el móvil la barra del navegador cambia el alto: no se repinta
    ancho = innerWidth;
    semilla = 7;
    const alto = Math.max(innerHeight, screen.height) + MARGEN, dpr = Math.min(devicePixelRatio || 1, 2);
    CAPAS.forEach((c, i) => {
      const l = lienzos[i], x = l.getContext("2d");
      l.width = ancho * dpr; l.height = alto * dpr;
      l.style.width = ancho + "px"; l.style.height = alto + "px";
      x.scale(dpr, dpr);
      for (let n = Math.round((ancho * alto) / c.cada); n > 0; n--) {
        const px = azar() * ancho, r = entre(c.r), luz = entre(c.luz), tono = TONOS[Math.floor(azar() * 4)];
        // una de cada tres cae en la Vía Láctea, una banda en diagonal
        const py = !c.brillo && azar() < 0.33 ? alto * 0.62 - (px / ancho) * alto * 0.42 + (azar() + azar() + azar() - 1.5) * 240 : azar() * alto;
        if (c.aura) {
          const g = x.createRadialGradient(px, py, 0, px, py, r * c.aura[0]);
          g.addColorStop(0, `rgba(${tono},${c.aura[1]})`); g.addColorStop(0.35, `rgba(${tono},${c.aura[1] * 0.28})`); g.addColorStop(1, `rgba(${tono},0)`);
          x.fillStyle = g; x.beginPath(); x.arc(px, py, r * c.aura[0], 0, 7); x.fill();
        }
        x.fillStyle = `rgba(${tono},${luz})`; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
      }
    });
  };
  pinta();
  addEventListener("resize", pinta);
  if (quieto) return;
  let espera = false;
  const mueve = () => { espera = false; caja.classList.toggle("leyendo", scrollY > innerHeight * 0.6); CAPAS.forEach((c, i) => { lienzos[i].style.transform = `translate3d(0,${-Math.min(MARGEN, scrollY * c.vel)}px,0)`; }); };
  addEventListener("scroll", () => { if (!espera) { espera = true; requestAnimationFrame(mueve); } }, { passive: true });
  mueve();
})();
