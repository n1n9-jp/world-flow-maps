(async function () {
  const svg = document.getElementById("viz");

  const cities = {};
  await d3.csv("cities.csv", (d) => {
    cities[d.name] = { lon: Number(d.lon), lat: Number(d.lat) };
  });

  const flows = await d3.csv("flows.csv", (d) => ({
    id: d.id,
    from: d.from,
    to: d.to,
    w0: Number(d.w0),
    w1: Number(d.w1)
  }));

  const map = FlowMap.create({
    svg,
    cities,
    flows
  });

  await map.loadWorldAndRender();

  const toggle = document.getElementById("toggleArrow");
  function update() {
    map.setArrowMode(toggle.checked);
  }
  toggle.addEventListener("change", update);
  update();
})();
