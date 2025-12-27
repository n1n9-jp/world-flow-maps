(function () {
  "use strict";

  function controlPoint(p0, p1, curvature) {
    const mx = (p0[0] + p1[0]) / 2;
    const my = (p0[1] + p1[1]) / 2;
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    return [mx - dy / len * len * curvature, my + dx / len * len * curvature];
  }

  function centerline(p0, p1, curvature) {
    const c = controlPoint(p0, p1, curvature);
    return `M ${p0[0]} ${p0[1]} Q ${c[0]} ${c[1]} ${p1[0]} ${p1[1]}`;
  }

  function ribbonPath(p0, p1, w0, w1, curvature, steps) {
    const c = controlPoint(p0, p1, curvature);
    const left = [];
    const right = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const x = u*u*p0[0] + 2*u*t*c[0] + t*t*p1[0];
      const y = u*u*p0[1] + 2*u*t*c[1] + t*t*p1[1];
      const dx = 2*(1-t)*(c[0]-p0[0]) + 2*t*(p1[0]-c[0]);
      const dy = 2*(1-t)*(c[1]-p0[1]) + 2*t*(p1[1]-c[1]);
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const w = w0 + (w1 - w0) * t;
      left.push([x + nx*w/2, y + ny*w/2]);
      right.push([x - nx*w/2, y - ny*w/2]);
    }

    let d = `M ${left[0][0]} ${left[0][1]}`;
    for (let i = 1; i < left.length; i++) d += ` L ${left[i][0]} ${left[i][1]}`;
    for (let i = right.length - 1; i >= 0; i--) d += ` L ${right[i][0]} ${right[i][1]}`;
    d += " Z";
    return d;
  }

  function createFlowMap(options) {
    const {
      svg,
      cities,
      flows,
      fitExtent = [[20, 20], [1180, 630]],
      worldUrl = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json",
      flowFill = "#6baed6",
      showDots = false,
      curvature = 0.28,
      steps = 80,
      labelOffsetX = 24
    } = options || {};

    if (!svg) throw new Error("createFlowMap: svg is required");
    if (!cities) throw new Error("createFlowMap: cities is required");
    if (!flows) throw new Error("createFlowMap: flows is required");

    const gMap = svg.querySelector("#map");
    const gFlows = svg.querySelector("#flows");
    const gArrows = svg.querySelector("#arrows");
    const gDots = svg.querySelector("#dots");
    const gLabels = svg.querySelector("#labels");
    const defs = svg.querySelector("#defs");

    if (!gMap || !gFlows || !gArrows || !gDots || !gLabels || !defs) {
      throw new Error("createFlowMap: missing required SVG groups");
    }

    const projection = d3.geoNaturalEarth1()
      .fitExtent(fitExtent, { type: "Sphere" });

    const geoPath = d3.geoPath(projection);

    function drawLand(countries) {
      gMap.innerHTML = "";
      const land = document.createElementNS("http://www.w3.org/2000/svg", "path");
      land.setAttribute("class", "land");
      land.setAttribute("d", geoPath(countries));
      gMap.appendChild(land);
    }

    function drawCities() {
      gDots.innerHTML = "";
      gLabels.innerHTML = "";

      for (const [name, c] of Object.entries(cities)) {
        const point = projection([c.lon, c.lat]);
        if (!point) continue;
        const [x, y] = point;

        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("class", "city-dot");
        dot.setAttribute("r", 3);
        dot.setAttribute("cx", x);
        dot.setAttribute("cy", y);
        gDots.appendChild(dot);

        const halo = document.createElementNS("http://www.w3.org/2000/svg", "text");
        halo.setAttribute("class", "label-halo");
        halo.setAttribute("x", x + labelOffsetX);
        halo.setAttribute("y", y);
        halo.textContent = name;
        gLabels.appendChild(halo);

        const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
        label.setAttribute("class", "label");
        label.setAttribute("x", x + labelOffsetX);
        label.setAttribute("y", y);
        label.textContent = name;
        gLabels.appendChild(label);
      }
    }

    function ensureArrowMarker() {
      let marker = defs.querySelector("#arrowhead");
      if (marker) return;

      marker = document.createElementNS("http://www.w3.org/2000/svg", "marker");
      marker.setAttribute("id", "arrowhead");
      marker.setAttribute("viewBox", "0 0 10 10");
      marker.setAttribute("refX", "10");
      marker.setAttribute("refY", "5");
      marker.setAttribute("markerWidth", "6");
      marker.setAttribute("markerHeight", "6");
      marker.setAttribute("orient", "auto");

      const arrowShape = document.createElementNS("http://www.w3.org/2000/svg", "path");
      arrowShape.setAttribute("d", "M 0 0 L 10 5 L 0 10 Z");
      arrowShape.setAttribute("fill", "#111");
      marker.appendChild(arrowShape);
      defs.appendChild(marker);
    }

    function drawFlows() {
      gFlows.innerHTML = "";
      gArrows.innerHTML = "";

      ensureArrowMarker();

      for (const f of flows) {
        const from = cities[f.from];
        const to = cities[f.to];
        if (!from || !to) continue;

        const p0 = projection([from.lon, from.lat]);
        const p1 = projection([to.lon, to.lat]);
        if (!p0 || !p1) continue;

        const ribbon = document.createElementNS("http://www.w3.org/2000/svg", "path");
        ribbon.setAttribute("class", "flow");
        ribbon.setAttribute("fill", flowFill);
        ribbon.setAttribute("d", ribbonPath(p0, p1, f.w0, f.w1, curvature, steps));
        gFlows.appendChild(ribbon);

        const capStart = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        capStart.setAttribute("class", "flow-cap");
        capStart.setAttribute("fill", flowFill);
        capStart.setAttribute("r", f.w0 / 2);
        capStart.setAttribute("cx", p0[0]);
        capStart.setAttribute("cy", p0[1]);
        gFlows.appendChild(capStart);

        const capEnd = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        capEnd.setAttribute("class", "flow-cap");
        capEnd.setAttribute("fill", flowFill);
        capEnd.setAttribute("r", f.w1 / 2);
        capEnd.setAttribute("cx", p1[0]);
        capEnd.setAttribute("cy", p1[1]);
        gFlows.appendChild(capEnd);

        const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
        arrow.setAttribute("class", "inner-arrow");
        arrow.setAttribute("d", centerline(p0, p1, curvature));
        arrow.setAttribute("marker-end", "url(#arrowhead)");
        gArrows.appendChild(arrow);
      }
    }

    function setArrowsVisible(visible) {
      if (visible) {
        gArrows.classList.remove("hidden");
      } else {
        gArrows.classList.add("hidden");
      }
    }

    function setDotsVisible(visible) {
      if (visible) {
        gDots.classList.remove("hidden");
      } else {
        gDots.classList.add("hidden");
      }
    }

    function setArrowMode(enabled) {
      setArrowsVisible(enabled);
      setDotsVisible(!enabled);
    }

    function render(countries) {
      if (countries) drawLand(countries);
      drawCities();
      drawFlows();
      setArrowMode(!showDots);
    }

    async function loadWorldAndRender() {
      const world = await d3.json(worldUrl);
      const countries = topojson.feature(world, world.objects.countries);
      render(countries);
      return countries;
    }

    return {
      render,
      loadWorldAndRender,
      setArrowMode,
      projection
    };
  }

  window.FlowMap = { create: createFlowMap };
})();
