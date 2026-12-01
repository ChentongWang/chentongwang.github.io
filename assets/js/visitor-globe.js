/* Local globe rendering. Only the current visitor's approximate location is held in memory. */
(() => {
  const widget = document.querySelector('.visitor-globe');
  const svg = document.getElementById('visitorGlobe');
  const status = document.getElementById('globe-location');
  const zoomIn = document.getElementById('globeZoomIn');
  const zoomOut = document.getElementById('globeZoomOut');
  const center = document.getElementById('globeCenter');
  const marker = document.getElementById('globe-marker');
  const words = {
    zh: {
      map: '可旋转和缩放的地球，方向键旋转，加减键缩放',
      loading: '正在获取大致位置…',
      unavailable: '暂时无法定位，可点击 ⌖ 重试',
      failed: '地球暂时无法加载',
      here: '你在这里',
      in: '放大', out: '缩小', center: '回到我的位置', retry: '重新获取我的位置',
      help: '拖动旋转 · 滚轮或双指缩放',
      privacy: '仅显示你自己的 IP 大致位置。'
    },
    en: {
      map: 'Interactive globe. Arrow keys rotate; plus and minus zoom.',
      loading: 'Finding your approximate location…',
      unavailable: 'Location unavailable. Select ⌖ to retry.',
      failed: 'The globe could not be loaded.',
      here: 'You are here',
      in: 'Zoom in', out: 'Zoom out', center: 'Return to my location', retry: 'Retry my location',
      help: 'Drag to rotate · Scroll or pinch to zoom',
      privacy: 'Only your own approximate IP location is shown.'
    }
  };
  let location = null;
  let loading = true;
  let failed = false;
  let longitude = 20;
  let latitude = 15;
  let zoom = 1;

  function updateLabels() {
    const language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
    const text = words[language];
    svg.setAttribute('aria-label', text.map);
    zoomIn.setAttribute('aria-label', text.in);
    zoomOut.setAttribute('aria-label', text.out);
    center.setAttribute('aria-label', location ? text.center : text.retry);
    center.title = center.getAttribute('aria-label');
    widget.querySelector('.globe-help').textContent = text.help;
    widget.querySelector('.globe-privacy').textContent = text.privacy;
    if (failed) status.textContent = text.failed;
    else if (loading) status.textContent = text.loading;
    else if (!location) status.textContent = text.unavailable;
    else {
      let country = location.country;
      try { country = new Intl.DisplayNames([language], { type: 'region' }).of(location.countryCode); } catch (_) {}
      status.textContent = `${text.here} · ${[location.city, country].filter(Boolean).join(', ')}`;
    }
  }

  new MutationObserver(updateLabels).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  if (!window.d3?.geoOrthographic || !window.homepageLand) {
    failed = true;
    updateLabels();
    return;
  }

  const projection = d3.geoOrthographic().translate([120, 120]).clipAngle(90).precision(.6);
  const path = d3.geoPath(projection);
  const sphere = { type: 'Sphere' };
  const grid = d3.geoGraticule10();
  const canvas = widget.querySelector('.globe-surface');
  const context = canvas.getContext('2d');
  let texture = null;
  let frame = null;
  let framePending = false;

  function drawTexture() {
    const size = canvas.width;
    const radius = projection.scale() * size / 240;
    const centerLongitude = longitude * Math.PI / 180;
    const tilt = latitude * Math.PI / 180;
    const sinTilt = Math.sin(tilt);
    const cosTilt = Math.cos(tilt);
    const { data, width, height } = texture;
    const pixels = frame.data;

    for (let row = 0; row < size; row++) {
      const north = (size / 2 - row - .5) / radius;
      for (let col = 0; col < size; col++) {
        const east = (col + .5 - size / 2) / radius;
        const distanceSquared = east * east + north * north;
        const dest = 4 * (row * size + col);
        // Blend the edge over a single canvas pixel.
        const coverage = Math.min(1, .5 + (1 - distanceSquared) * radius / 2);
        if (coverage <= 0) {
          pixels[dest + 3] = 0;
          continue;
        }

        // Undo the camera tilt to sample the matching longitude and latitude.
        const depth = Math.sqrt(Math.max(0, 1 - distanceSquared));
        const alongEquator = depth * cosTilt - north * sinTilt;
        const lat = Math.asin(Math.max(-1, Math.min(1, depth * sinTilt + north * cosTilt)));
        const lon = Math.atan2(east, alongEquator) + centerLongitude;
        const u = Math.floor(((lon / (2 * Math.PI) + 1.5) % 1) * width);
        const v = Math.min(height - 1, Math.floor((.5 - lat / Math.PI) * height));
        const src = 4 * (v * width + u);

        // Light the top-left of the sphere and give its rim a faint blue tint.
        const light = Math.max(0, -.5 * east + .45 * north + .74 * depth);
        const shade = .52 + .58 * light;
        const rim = (1 - depth) ** 4 * (.15 + .55 * light);
        pixels[dest] = data[src] * shade + 30 * rim;
        pixels[dest + 1] = data[src + 1] * shade + 76 * rim;
        pixels[dest + 2] = data[src + 2] * shade + 120 * rim;
        pixels[dest + 3] = coverage * 255;
      }
    }
    context.putImageData(frame, 0, 0);
  }

  function render() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(draw);
  }

  function draw() {
    framePending = false;
    projection.rotate([-longitude, -latitude, 0]).scale(98 * zoom);
    if (texture) {
      drawTexture();
    } else {
      const outline = path(sphere);
      svg.querySelector('.globe-ocean').setAttribute('d', outline);
      svg.querySelector('.globe-shade').setAttribute('d', outline);
      svg.querySelector('.globe-grid').setAttribute('d', path(grid));
      svg.querySelector('.globe-land').setAttribute('d', path(window.homepageLand));
    }
    const visible = location && d3.geoDistance([longitude, latitude], location.coordinates) < Math.PI / 2;
    marker.setAttribute('visibility', visible ? 'visible' : 'hidden');
    if (visible) {
      const point = projection(location.coordinates);
      marker.setAttribute('transform', `translate(${point[0]},${point[1]})`);
    }
    zoomIn.disabled = zoom >= 2;
    zoomOut.disabled = zoom <= .75;
  }
  function changeZoom(next) {
    zoom = Math.max(.75, Math.min(2, next));
    render();
  }
  function rotate(dx, dy) {
    longitude = ((longitude - dx + 540) % 360) - 180;
    latitude = Math.max(-85, Math.min(85, latitude + dy));
    render();
  }
  function focusLocation() {
    if (!location) {
      if (!loading) locate();
      return;
    }
    [longitude, latitude] = location.coordinates;
    zoom = 1;
    render();
  }

  async function locate() {
    loading = true;
    center.disabled = true;
    updateLabels();
    try {
      location = await lookupLocation();
      focusLocation();
    } catch (_) {
      location = null;
      render();
    } finally {
      loading = false;
      center.disabled = false;
      updateLabels();
    }
  }

  async function lookupLocation() {
    const endpoints = [
      'https://free.freeipapi.com/api/json',
      'https://ipwho.is/?fields=success,latitude,longitude,city,country,country_code'
    ];
    for (const endpoint of endpoints) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(endpoint, {
          signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'
        });
        if (!response.ok) throw new Error('Location service unavailable');
        const data = await response.json();
        if (data.success === false || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)
            || Math.abs(data.latitude) > 90 || Math.abs(data.longitude) > 180) throw new Error('Invalid location');
        const city = data.cityName ?? data.city;
        const country = data.countryName ?? data.country;
        const countryCode = data.countryCode ?? data.country_code;
        return {
          coordinates: [data.longitude, data.latitude],
          city: typeof city === 'string' ? city : '',
          country: typeof country === 'string' ? country : '',
          countryCode: typeof countryCode === 'string' ? countryCode : ''
        };
      } catch (_) {
        // Try the alternate public service when a lookup is blocked or rate limited.
      } finally {
        clearTimeout(timeout);
      }
    }
    throw new Error('Location unavailable');
  }

  zoomIn.addEventListener('click', () => changeZoom(zoom + .2));
  zoomOut.addEventListener('click', () => changeZoom(zoom - .2));
  center.addEventListener('click', focusLocation);
  svg.addEventListener('dblclick', focusLocation);
  svg.addEventListener('wheel', event => {
    event.preventDefault();
    changeZoom(zoom * Math.exp(-event.deltaY * .0015));
  }, { passive: false });
  svg.addEventListener('keydown', event => {
    const moves = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
    if (moves[event.key]) rotate(...moves[event.key]);
    else if (event.key === '+' || event.key === '=') changeZoom(zoom + .2);
    else if (event.key === '-') changeZoom(zoom - .2);
    else if (event.key === 'Home') focusLocation();
    else return;
    event.preventDefault();
  });

  const pointers = new Map();
  let gesture = null;
  function getGesture() {
    const points = [...pointers.values()];
    if (!points.length) return null;
    if (points.length === 1) return { x: points[0].x, y: points[0].y, distance: 0 };
    return {
      x: (points[0].x + points[1].x) / 2,
      y: (points[0].y + points[1].y) / 2,
      distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
    };
  }
  svg.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    svg.setPointerCapture(event.pointerId);
    gesture = getGesture();
  });
  svg.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const next = getGesture();
    const ratio = 240 / svg.getBoundingClientRect().width;
    rotate((next.x - gesture.x) * ratio * .6 / zoom, (next.y - gesture.y) * ratio * .6 / zoom);
    if (gesture.distance > 0 && next.distance > 0) changeZoom(zoom * next.distance / gesture.distance);
    gesture = next;
  });
  function releasePointer(event) {
    pointers.delete(event.pointerId);
    gesture = getGesture();
  }
  svg.addEventListener('pointerup', releasePointer);
  svg.addEventListener('pointercancel', releasePointer);
  svg.addEventListener('lostpointercapture', releasePointer);
  render();
  if (context) {
    const image = new Image();
    image.onload = () => {
      const source = document.createElement('canvas');
      source.width = image.naturalWidth;
      source.height = image.naturalHeight;
      const sourceContext = source.getContext('2d');
      if (!sourceContext) return;
      try {
        sourceContext.drawImage(image, 0, 0);
        texture = sourceContext.getImageData(0, 0, source.width, source.height);
        frame = context.createImageData(canvas.width, canvas.height);
      } catch (_) {
        texture = null;
        return;
      }
      svg.classList.add('has-texture');
      render();
    };
    image.src = new URL('../img/blue-marble.webp', document.currentScript.src).href;
  }
  updateLabels();
  widget.querySelector('.globe-controls').hidden = false;
  locate();
})();
