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
  function render() {
    projection.rotate([-longitude, -latitude, 0]).scale(98 * zoom);
    const outline = path(sphere);
    svg.querySelector('.globe-ocean').setAttribute('d', outline);
    svg.querySelector('.globe-shade').setAttribute('d', outline);
    svg.querySelector('.globe-grid').setAttribute('d', path(grid));
    svg.querySelector('.globe-land').setAttribute('d', path(window.homepageLand));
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
  updateLabels();
  widget.querySelector('.globe-controls').hidden = false;
  locate();
})();
