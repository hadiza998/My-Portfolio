const radians = Math.PI / 180;
const campuses = [
  { latitude: 33.753694, longitude: -84.385972, name: 'Georgia State University', city: 'Atlanta' },
  { latitude: 33.56194, longitude: -7.66213, name: 'ESCA École de Management', city: 'Casablanca' },
];

function spherePoint(longitude, latitude) {
  const lon = longitude * radians;
  const lat = latitude * radians;
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
}

function greatCircleDistance(first, second) {
  const dLat = (second.latitude - first.latitude) * radians;
  const dLon = (second.longitude - first.longitude) * radians;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(first.latitude * radians)
    * Math.cos(second.latitude * radians) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export async function setupGlobe(panel, motion) {
  const canvas = panel.querySelector('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  const response = await fetch(panel.dataset.land);
  if (!response.ok) return;
  const { rings } = await response.json();
  const land = rings.map((ring) => ring.map(([lon, lat]) => spherePoint(lon, lat)));
  const locations = campuses.map(({ longitude, latitude }) => spherePoint(longitude, latitude));
  const angle = Math.acos(locations[0].reduce((sum, point, i) => sum + point * locations[1][i], 0));
  const arc = Array.from({ length: 65 }, (_, i) => {
    const part = i / 64;
    const lift = 1 + .14 * Math.sin(Math.PI * part);
    return locations[0].map((value, axis) => lift * (
      Math.sin((1 - part) * angle) * value + Math.sin(part * angle) * locations[1][axis]
    ) / Math.sin(angle));
  });
  const grid = [];
  for (let lat = -60; lat <= 60; lat += 30) {
    grid.push(Array.from({ length: 73 }, (_, i) => spherePoint(i * 5 - 180, lat)));
  }
  for (let lon = -180; lon < 180; lon += 30) {
    grid.push(Array.from({ length: 37 }, (_, i) => spherePoint(lon, i * 5 - 90)));
  }

  const markers = [...panel.querySelectorAll('[data-campus]')];
  const pause = panel.querySelector('[data-globe-action="pause"]');
  const info = panel.querySelector('[data-campus-info]');
  const locale = document.documentElement.lang;
  const distance = Math.round(greatCircleDistance(...campuses) / 10) * 10;
  panel.querySelector('[data-distance]').textContent = `≈ ${new Intl.NumberFormat(locale).format(distance)} km`;
  panel.querySelector('.globe-fallback').hidden = true;
  panel.querySelector('.globe-markers').hidden = false;
  panel.querySelector('.globe-controls').hidden = false;
  canvas.hidden = false;

  const { width, height } = canvas;
  const centerX = width / 2;
  const centerY = height / 2;
  let longitude = -47 * radians;
  let latitude = 24 * radians;
  let zoom = 1;
  let paused = motion.matches;
  let onscreen = false;
  let frameId = 0;
  let last = 0;
  let elapsed = 0;
  let pointer = null;
  let selected = -1;

  function setPause(value) {
    paused = value;
    pause.setAttribute('aria-pressed', String(paused));
    pause.textContent = locale === 'fr'
      ? paused ? 'Relancer la rotation' : 'Suspendre la rotation'
      : paused ? 'Resume rotation' : 'Pause rotation';
  }
  setPause(paused);

  function render() {
    const radius = 120 * zoom;
    const cLon = Math.cos(longitude);
    const sLon = Math.sin(longitude);
    const cLat = Math.cos(latitude);
    const sLat = Math.sin(latitude);
    function project([x, y, z]) {
      const depth = x * sLon + z * cLon;
      return [
        centerX + radius * (x * cLon - z * sLon),
        centerY - radius * (y * cLat - depth * sLat),
        y * sLat + depth * cLat,
      ];
    }
    function trace(points, minimumDepth = 0) {
      context.beginPath();
      let drawing = false;
      for (const point of points) {
        const [x, y, depth] = project(point);
        if (depth <= minimumDepth) {
          drawing = false;
          continue;
        }
        if (drawing) context.lineTo(x, y);
        else context.moveTo(x, y);
        drawing = true;
      }
      context.stroke();
    }
    context.clearRect(0, 0, width, height);
    const ocean = context.createRadialGradient(centerX - radius * .36, centerY - radius * .4, 0, centerX, centerY, radius);
    ocean.addColorStop(0, '#29477c');
    ocean.addColorStop(1, '#111d3e');
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.fillStyle = ocean;
    context.fill();
    context.strokeStyle = '#7199fa';
    context.lineWidth = 1.2;
    context.stroke();
    context.strokeStyle = '#476395';
    context.lineWidth = .65;
    grid.forEach((line) => trace(line));
    context.strokeStyle = '#9cbbf7';
    context.lineWidth = .85;
    land.forEach((line) => trace(line));
    context.strokeStyle = '#63dcff';
    context.lineWidth = 2;
    trace(arc);
    const traveling = project(arc[Math.floor(elapsed / 35) % arc.length]);
    if (!paused && traveling[2] > 0) {
      context.beginPath();
      context.arc(traveling[0], traveling[1], 3.5, 0, Math.PI * 2);
      context.fillStyle = '#fff';
      context.fill();
    }
    locations.forEach((location, i) => {
      const [x, y, depth] = project(location);
      const visible = depth > .03 && x > 18 && x < width - 18 && y > 0 && y < height - 20;
      markers[i].hidden = !visible;
      if (!visible) return;
      markers[i].style.left = `${x / width * 100}%`;
      markers[i].style.top = `${y / height * 100}%`;
      context.beginPath();
      context.arc(x, y, i === selected ? 5.5 : 4, 0, Math.PI * 2);
      context.fillStyle = i === selected ? '#ffffff' : '#63dcff';
      context.fill();
    });
  }

  function tick(now) {
    frameId = 0;
    if (!onscreen || paused) {
      last = 0;
      return;
    }
    const delta = last ? Math.min(now - last, 40) : 0;
    last = now;
    elapsed += delta;
    longitude += delta * .0001;
    render();
    frameId = requestAnimationFrame(tick);
  }
  function animate() {
    if (onscreen && !paused && !frameId) frameId = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    animate();
  }).observe(panel);
  motion.addEventListener('change', () => {
    setPause(motion.matches);
    render();
    animate();
  });

  panel.querySelector('.globe-controls').addEventListener('click', (event) => {
    const action = event.target.closest('button')?.dataset.globeAction;
    if (!action) return;
    if (action === 'pause') setPause(!paused);
    if (action === 'left') longitude -= .28;
    if (action === 'right') longitude += .28;
    if (action === 'in') zoom = Math.min(1.3, zoom + .12);
    if (action === 'out') zoom = Math.max(.7, zoom - .12);
    if (action !== 'pause') setPause(true);
    render();
    animate();
  });
  markers.forEach((marker, i) => marker.addEventListener('click', () => {
    selected = i;
    setPause(true);
    markers.forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
    info.textContent = `${campuses[i].name} · ${campuses[i].city}`;
    render();
  }));
  canvas.addEventListener('pointerdown', (event) => {
    setPause(true);
    pointer = [event.clientX, event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointer) return;
    longitude -= (event.clientX - pointer[0]) * .009;
    latitude = Math.max(-1.2, Math.min(1.2, latitude + (event.clientY - pointer[1]) * .009));
    pointer = [event.clientX, event.clientY];
    render();
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  render();
}
