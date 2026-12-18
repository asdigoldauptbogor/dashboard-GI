/* Peta dasar tanpa API key: Esri (gelap/terang/satelit) dan OpenStreetMap */
window.addBaseLayers = function (map) {
  const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  const at = 'Tiles © Esri';
  const dark = document.documentElement.dataset.theme !== 'light';
  const mk = (base, ref) => L.layerGroup([
    L.tileLayer(esri + base + '/MapServer/tile/{z}/{y}/{x}', { attribution: at, maxZoom: 16 }),
    ...(ref ? [L.tileLayer(esri + ref + '/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 })] : [])
  ]);
  const layers = {
    'Gelap': mk('Canvas/World_Dark_Gray_Base', 'Canvas/World_Dark_Gray_Reference'),
    'Terang': mk('Canvas/World_Light_Gray_Base', 'Canvas/World_Light_Gray_Reference'),
    'Jalan (OSM)': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }),
    'Satelit': mk('World_Imagery', 'Reference/World_Boundaries_and_Places')
  };
  const saved = localStorage.getItem('asdig-basemap');
  (layers[saved] || layers[dark ? 'Gelap' : 'Terang']).addTo(map);
  L.control.layers(layers, null, { position: 'topright' }).addTo(map);
  map.on('baselayerchange', (e) => localStorage.setItem('asdig-basemap', e.name));
  return layers;
};
