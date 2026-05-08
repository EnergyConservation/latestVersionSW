const STORAGE_KEY = 'barangay_water_access_records_v1';
const THEME_KEY = 'barangay_water_access_theme_v1';
let records = [];
let currentPhotoData = '';
let deferredPrompt = null;

const osmMapState = {
  centerLat: 10.7202,
  centerLng: 122.5621,
  zoom: 14,
  minZoom: 2,
  maxZoom: 19,
  initialized: false,
  dragging: false,
  startX: 0,
  startY: 0,
  startCenterWorld: null
};
const OSM_TILE_SIZE = 256;
const OSM_TILE_HOSTS = [
  'https://a.tile.openstreetmap.org',
  'https://b.tile.openstreetmap.org',
  'https://c.tile.openstreetmap.org'
];
const OSM_DEFAULT_CENTER = {lat: 10.7202, lng: 122.5621};

const BARANGAYS_BY_DISTRICT = {
  "City Proper": [
    "Arsenal Aduana", "Baybay Tanza", "Bonifacio Tanza", "Concepcion-Montes", "Danao",
    "Delgado-Jalandoni-Bagumbayan", "Edganzon", "Flores", "General Hughes-Montes", "Gloria",
    "Hipodromo", "Inday", "Jalandoni-Wilson", "Kahirupan", "Kauswagan", "Legaspi dela Rama",
    "Liberation", "Mabolo-Delgado", "Magsaysay", "Malipayon-Delgado", "Maria Clara",
    "Monica Blumentritt", "Muelle Loney-Montes", "Nonoy", "Ortiz", "Osmeña",
    "President Roxas", "Rima-Rizal", "Rizal Estanzuela", "Rizal Ibarra", "Rizal Palapala I",
    "Rizal Palapala II", "Roxas Village", "Sampaguita", "San Agustin", "San Felix",
    "San Jose", "Santo Rosario-Duran", "Tanza-Esperanza", "Timawa Tanza I",
    "Timawa Tanza II", "Veterans Village", "Villa Anita", "Yulo-Arroyo", "Zamora-Melliza"
  ],
  "Arevalo": [
    "Bonifacio", "Calaparan", "Dulonan", "Mohon", "Quezon", "San Jose", "San Vicente",
    "Santa Filomina", "Santo Domingo", "Santo Niño Norte", "Santo Niño Sur", "So-oc",
    "Yulo Drive"
  ],
  "Mandurriao": [
    "Abeto Mirasol Taft South (Quirico Abeto)", "Airport (Tabucan Airport)", "Bakhaw",
    "Bolilao", "Buhang Taft North", "Calahunan", "Dungon C", "Guzman-Jesena",
    "Hibao-an Norte", "Hibao-an Sur", "Navais", "Oñate de Leon", "Pale Benedicto Rizal",
    "PHHC Block 17", "PHHC Block 22 NHA", "San Rafael", "Santa Rosa", "Tabucan"
  ],
  "La Paz": [
    "Aguinaldo", "Baldoza", "Bantud", "Banuyao", "Burgos-Mabini-Plaza", "Caingin",
    "Divinagracia", "Gustilo", "Hinactacan", "Ingore", "Jereos", "Laguda",
    "Lopez Jaena Norte", "Lopez Jaena Sur", "Luna", "MacArthur", "Magdalo",
    "Magsaysay Village", "Nabitasan", "Railway", "Rizal", "San Isidro", "San Nicolas",
    "Tabuc Suba", "Ticud"
  ],
  "Jaro": [
    "Arguelles", "Balabago", "Balantang", "Benedicto", "Bito-on", "Buhang", "Buntatala",
    "Camalig", "Cuartero", "Cubay", "Democracia", "Desamparados", "Dungon A", "Dungon B",
    "Fajardo", "Javellana", "Lanit", "Libertad", "Lopez Jaena", "Luna", "M.H. del Pilar",
    "M.V. Hechanova", "Ma. Cristina", "Montinola", "Our Lady of Fatima", "Our Lady of Lourdes",
    "San Vicente", "Sambag", "San Isidro", "San Jose", "San Pedro", "San Roque",
    "Simon Ledesma", "Tabuc Suba", "Tacas", "Tagbac", "Taytay Zone II", "Ungka"
  ],
  "Lapuz": [
    "Alalasan", "Bo. Obrero", "Don Esteban", "Jalandoni Estate", "Lapuz Norte", "Lapuz Sur",
    "Libertad", "Loboc", "Mansaya", "Progreso", "Punong", "Sinikway"
  ],
  "Molo": [
    "Calumpang", "Cochero", "Compania", "East Baluarte", "East Timawa",
    "Habog-Habog Salvacion", "Infante", "Kasingkasing", "Katilingban", "Molo Boulevard",
    "North Avanceña", "North Baluarte", "North Fundidor", "North San Jose", "Poblacion",
    "San Antonio", "San Juan", "San Pedro", "South Baluarte", "South Fundidor",
    "South San Jose", "Taal", "Tap-oc", "West Habog-Habog", "West Timawa"
  ]
};

function getAllBarangays(){
  return [...new Set(Object.values(BARANGAYS_BY_DISTRICT).flat())].sort((a,b)=>a.localeCompare(b));
}

function toggleBarangayOther(){
  const select = byId('barangay');
  const wrap = byId('barangayOtherWrap');
  if(!select || !wrap) return;
  wrap.classList.toggle('hidden', select.value !== '__OTHER__');
}

function barangaysForCurrentDistrict(){
  const district = getValue('district');
  return BARANGAYS_BY_DISTRICT[district] || getAllBarangays();
}

function populateBarangayList(){
  const select = byId('barangay');
  if(!select) return;
  const current = getValue('barangay');
  const barangays = barangaysForCurrentDistrict();
  select.innerHTML = [
    '<option value="">Select barangay</option>',
    ...barangays.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`),
    '<option value="__OTHER__">Other / Type manually</option>'
  ].join('');

  if(current && barangays.includes(current)){
    select.value = current;
    const other = byId('barangayOther');
    if(other) other.value = '';
  }else if(current){
    select.value = '__OTHER__';
    const other = byId('barangayOther');
    if(other) other.value = current;
  }
  toggleBarangayOther();
}

function setBarangayValue(value){
  const select = byId('barangay');
  const other = byId('barangayOther');
  if(!select) return;
  const text = String(value ?? '').trim();
  const barangays = barangaysForCurrentDistrict();
  if(!text){
    select.value = '';
    if(other) other.value = '';
  }else if(barangays.includes(text)){
    select.value = text;
    if(other) other.value = '';
  }else{
    select.value = '__OTHER__';
    if(other) other.value = text;
  }
  toggleBarangayOther();
}

function handleDistrictChange(){
  const select = byId('barangay');
  const currentBarangay = getValue('barangay');
  populateBarangayList();
  const district = getValue('district');
  if(select && district && currentBarangay && !(BARANGAYS_BY_DISTRICT[district] || []).includes(currentBarangay)){
    setBarangayValue('');
  }
}




const fieldIds = [
  'name','surveyDate','district','barangay','barangayOther','zone','drinkingSource','cookingSource',
  'hygieneBathing','hygieneHandwashing','hygieneLaundry','numberOfTabay','normalLevel','presentLevel',
  'householdCount','familyCount','remarks','interviewer','gpsLat','gpsLng','photoName'
];

const tableHeaders = [
  ['name','Name'], ['surveyDate','Date/Time'], ['district','District'], ['barangay','Barangay'], ['zone','Zone'],
  ['drinkingSource','Drinking Source'], ['cookingSource','Cooking Source'], ['hygieneBathing','Bathing'],
  ['hygieneHandwashing','Hand Washing'], ['hygieneLaundry','Laundry'], ['wellType','Well Type'],
  ['assessmentStatus','Assessment Status'], ['numberOfTabay','No. of Tabay'], ['normalLevel','Normal Level'],
  ['presentLevel','Present Level'], ['rechargeTabay','Recharge Tabay'], ['rechargeLiters','Recharge Liters'],
  ['aboveGround','Above Ground'], ['openWell','Open'], ['publicAccess','Public Access'],
  ['householdCount','Households'], ['familyCount','Families'], ['activities','Activities'], ['interviewer','Interviewer'], ['gps','GPS of Well'], ['photoName','Photo']
];

function byId(id){ return document.getElementById(id); }
function getValue(id){ const el = byId(id); if(id === 'barangay' && el){ return el.value === '__OTHER__' ? getValue('barangayOther') : el.value.trim(); } return el ? el.value.trim() : ''; }
function setValue(id, value){ if(id === 'barangay'){ setBarangayValue(value); return; } const el = byId(id); if(el) el.value = value ?? ''; }
function getNum(id){ const n = parseFloat(getValue(id)); return Number.isFinite(n) ? n : 0; }
function checkedValues(name){ return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map(el => el.value); }
function radioValue(name){ const el = document.querySelector(`input[name="${name}"]:checked`); return el ? el.value : ''; }
function setCheckedGroup(name, values){
  const list = Array.isArray(values) ? values : [];
  document.querySelectorAll(`input[name="${name}"]`).forEach(el => { el.checked = list.includes(el.value); });
}
function setRadio(name, value){
  document.querySelectorAll(`input[name="${name}"]`).forEach(el => { el.checked = el.value === value; });
}
function escapeHTML(value){ return String(value ?? '').replace(/[&<>'"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[ch])); }
function csvCell(value){
  const v = String(value ?? '');
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g,'""') + '"' : v;
}
function downloadBlob(blob, filename){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function localDateTimeValue(date = new Date()){
  const pad = n => String(n).padStart(2,'0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function formatDateTime(value){
  if(!value) return '';
  const d = new Date(value);
  if(Number.isNaN(d.getTime())) return String(value).replace('T',' ');
  return d.toLocaleString(undefined, {year:'numeric', month:'short', day:'2-digit', hour:'numeric', minute:'2-digit'});
}
function formatNumber(value, decimals = 0){
  const n = Number(value) || 0;
  return n.toLocaleString(undefined, {maximumFractionDigits: decimals, minimumFractionDigits: decimals});
}
function calculate(){
  const normal = getNum('normalLevel');
  const present = getNum('presentLevel');
  const rechargeTabay = Math.max(normal - present, 0);
  const rechargeLiters = rechargeTabay * 200;
  let status = 'No data';
  if(normal > 0 || present > 0){
    if(rechargeTabay <= 0) status = 'Normal / Full';
    else if(present <= 0) status = 'Empty / Needs immediate recharge';
    else status = 'Needs Recharge';
  }
  byId('rechargeTabayDisplay').textContent = `${formatNumber(rechargeTabay, 2)} Tabay`;
  byId('rechargeLitersDisplay').textContent = `${formatNumber(rechargeLiters, 0)} L`;
  byId('levelStatusDisplay').textContent = status;
  return {rechargeTabay, rechargeLiters, levelStatus: status};
}
function collectRecord(){
  const computed = calculate();
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    savedAt: new Date().toISOString(),
    name: getValue('name'),
    surveyDate: getValue('surveyDate'),
    district: getValue('district'),
    barangay: getValue('barangay'),
    zone: getValue('zone'),
    drinkingSource: getValue('drinkingSource'),
    cookingSource: getValue('cookingSource'),
    hygieneBathing: getValue('hygieneBathing'),
    hygieneHandwashing: getValue('hygieneHandwashing'),
    hygieneLaundry: getValue('hygieneLaundry'),
    wellType: checkedValues('wellType'),
    assessmentStatus: checkedValues('assessmentStatus'),
    numberOfTabay: getNum('numberOfTabay'),
    normalLevel: getNum('normalLevel'),
    presentLevel: getNum('presentLevel'),
    rechargeTabay: computed.rechargeTabay,
    rechargeLiters: computed.rechargeLiters,
    levelStatus: computed.levelStatus,
    aboveGround: radioValue('aboveGround'),
    openWell: radioValue('openWell'),
    publicAccess: radioValue('publicAccess'),
    householdCount: getNum('householdCount'),
    familyCount: getNum('familyCount'),
    activities: checkedValues('activities'),
    remarks: getValue('remarks'),
    interviewer: getValue('interviewer'),
    gpsLat: getValue('gpsLat'),
    gpsLng: getValue('gpsLng'),
    photoName: getValue('photoName'),
    photoData: currentPhotoData
  };
}
function saveRecords(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  renderAll();
}
function loadRecords(){
  try{ records = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch(e){ records = []; }
  renderAll();
}
function saveRecord(){
  const rec = collectRecord();
  records.unshift(rec);
  saveRecords();
  alert('Record saved offline on this device.');
  showTab('recordsPane');
}
function deleteRecord(id){
  if(!confirm('Delete this record?')) return;
  records = records.filter(r => r.id !== id);
  saveRecords();
}
function deleteAll(){
  if(!records.length) return alert('No records to delete.');
  if(confirm('Delete all saved records?')){ records = []; saveRecords(); }
}
function clearForm(){
  fieldIds.forEach(id => setValue(id,''));
  populateBarangayList();
  ['wellType','assessmentStatus','activities'].forEach(name => setCheckedGroup(name, []));
  ['aboveGround','openWell','publicAccess'].forEach(name => setRadio(name, ''));
  currentPhotoData = '';
  byId('photoPreview').removeAttribute('src');
  calculate();
}
function recordValue(rec, key){
  if(key === 'surveyDate') return formatDateTime(rec.surveyDate);
  if(key === 'wellType' || key === 'assessmentStatus' || key === 'activities') return (rec[key] || []).join(', ');
  if(key === 'gps') return rec.gpsLat && rec.gpsLng ? `${rec.gpsLat}, ${rec.gpsLng}` : '';
  if(key === 'photoName') return rec.photoName || (rec.photoData ? 'Photo attached' : '');
  if(key === 'rechargeTabay') return `${formatNumber(rec.rechargeTabay, 2)} Tabay`;
  if(key === 'rechargeLiters') return `${formatNumber(rec.rechargeLiters, 0)} L`;
  return rec[key] ?? '';
}
function renderRecords(){
  const cards = byId('recordCards');
  const thead = document.querySelector('#recordsTable thead');
  const tbody = document.querySelector('#recordsTable tbody');
  if(!records.length){
    cards.innerHTML = '<div class="notice">No saved records yet.</div>';
    thead.innerHTML = '';
    tbody.innerHTML = '';
    return;
  }
  cards.innerHTML = records.map(rec => `
    <article class="record-card">
      <h3>${escapeHTML(rec.name || 'Unnamed respondent')}</h3>
      <p class="sub">${escapeHTML(formatDateTime(rec.surveyDate))} • ${escapeHTML(rec.barangay || 'No barangay')}</p>
      <div class="record-meta">
        <div class="record-item"><span>District</span><strong>${escapeHTML(rec.district || '—')}</strong></div>
        <div class="record-item"><span>Zone</span><strong>${escapeHTML(rec.zone || '—')}</strong></div>
        <div class="record-item"><span>Well Type</span><strong>${escapeHTML((rec.wellType || []).join(', ') || '—')}</strong></div>
        <div class="record-item"><span>Recharge</span><strong>${formatNumber(rec.rechargeTabay,2)} Tabay</strong></div>
        <div class="record-item"><span>Households</span><strong>${formatNumber(rec.householdCount)}</strong></div>
        <div class="record-item"><span>Families</span><strong>${formatNumber(rec.familyCount)}</strong></div>
        <div class="record-item"><span>Interviewer</span><strong>${escapeHTML(rec.interviewer || '—')}</strong></div>
        <div class="record-item"><span>GPS of Well</span><strong>${escapeHTML(rec.gpsLat && rec.gpsLng ? `${rec.gpsLat}, ${rec.gpsLng}` : '—')}</strong></div>
        <div class="record-item"><span>Photo</span><strong>${escapeHTML(rec.photoName || (rec.photoData ? 'Photo attached' : '—'))}</strong></div>
      </div>
      <div class="record-actions">
        <button type="button" onclick="printRecord('${rec.id}')">Print</button>
        <button type="button" class="secondary" onclick="copyGps('${rec.id}')">GPS</button>
        <button type="button" class="danger" onclick="deleteRecord('${rec.id}')">Delete</button>
      </div>
    </article>
  `).join('');
  thead.innerHTML = '<tr>' + tableHeaders.map(([,label]) => `<th>${escapeHTML(label)}</th>`).join('') + '<th>Action</th></tr>';
  tbody.innerHTML = records.map(rec => '<tr>' + tableHeaders.map(([key]) => `<td>${escapeHTML(recordValue(rec,key))}</td>`).join('') + `<td><button type="button" class="danger small-btn" onclick="deleteRecord('${rec.id}')">Delete</button></td></tr>`).join('');
}
function renderDashboard(){
  const totalHouseholds = records.reduce((sum,r) => sum + (+r.householdCount || 0), 0);
  const totalFamilies = records.reduce((sum,r) => sum + (+r.familyCount || 0), 0);
  const shallow = records.filter(r => (r.wellType || []).includes('Shallow well')).length;
  const deep = records.filter(r => (r.wellType || []).includes('Deep well')).length;
  const recharge = records.reduce((sum,r) => sum + (+r.rechargeTabay || 0), 0);
  byId('dashRecords').textContent = formatNumber(records.length);
  byId('dashHouseholds').textContent = formatNumber(totalHouseholds);
  byId('dashFamilies').textContent = formatNumber(totalFamilies);
  byId('dashShallow').textContent = formatNumber(shallow);
  byId('dashDeep').textContent = formatNumber(deep);
  byId('dashRecharge').textContent = `${formatNumber(recharge,2)} Tabay`;
  renderDashboardMap();
}

function clamp(value, min, max){
  return Math.max(min, Math.min(max, value));
}
function normalizeLng(lng){
  let x = Number(lng);
  while(x < -180) x += 360;
  while(x > 180) x -= 360;
  return x;
}
function latLngToWorld(lat, lng, zoom = osmMapState.zoom){
  const safeLat = clamp(Number(lat) || 0, -85.05112878, 85.05112878);
  const safeLng = normalizeLng(Number(lng) || 0);
  const scale = OSM_TILE_SIZE * Math.pow(2, zoom);
  const sin = Math.sin(safeLat * Math.PI / 180);
  return {
    x: ((safeLng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale
  };
}
function worldToLatLng(x, y, zoom = osmMapState.zoom){
  const scale = OSM_TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - 2 * Math.PI * y / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {lat: clamp(lat, -85.05112878, 85.05112878), lng: normalizeLng(lng)};
}
function getCurrentGpsPoint(){
  const lat = parseFloat(getValue('gpsLat'));
  const lng = parseFloat(getValue('gpsLng'));
  if(!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat,
    lng,
    type: 'current',
    label: 'Current GPS',
    title: `Current GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
  };
}
function getSavedGpsPoints(){
  return records.map((rec, index) => {
    const lat = parseFloat(rec.gpsLat);
    const lng = parseFloat(rec.gpsLng);
    if(!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const label = rec.barangay || rec.name || `Record ${index + 1}`;
    return {
      lat,
      lng,
      type: 'saved',
      label,
      title: `${label}: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
    };
  }).filter(Boolean);
}
function getDashboardMapPoints(){
  const saved = getSavedGpsPoints();
  const current = getCurrentGpsPoint();
  return current ? [...saved, current] : saved;
}
function fitMapToPoints(points){
  if(!points.length){
    osmMapState.centerLat = OSM_DEFAULT_CENTER.lat;
    osmMapState.centerLng = OSM_DEFAULT_CENTER.lng;
    osmMapState.zoom = 13;
    return;
  }
  const avgLat = points.reduce((sum,p) => sum + p.lat, 0) / points.length;
  const avgLng = points.reduce((sum,p) => sum + p.lng, 0) / points.length;
  osmMapState.centerLat = clamp(avgLat, -85.05112878, 85.05112878);
  osmMapState.centerLng = normalizeLng(avgLng);
  if(points.length === 1){
    osmMapState.zoom = 17;
    return;
  }
  const latRange = Math.max(...points.map(p => p.lat)) - Math.min(...points.map(p => p.lat));
  const lngRange = Math.max(...points.map(p => p.lng)) - Math.min(...points.map(p => p.lng));
  const spread = Math.max(latRange, lngRange);
  if(spread > 0.20) osmMapState.zoom = 11;
  else if(spread > 0.08) osmMapState.zoom = 12;
  else if(spread > 0.03) osmMapState.zoom = 13;
  else if(spread > 0.01) osmMapState.zoom = 14;
  else osmMapState.zoom = 16;
}
function createOsmTileSrc(z, x, y, hostIndex = 0){
  return `${OSM_TILE_HOSTS[hostIndex]}/${z}/${x}/${y}.png`;
}
function setMapMessage(text, warning = false){
  const msg = byId('osmMapMessage');
  if(!msg) return;
  msg.textContent = text;
  msg.style.borderColor = warning ? '#fed7aa' : '#bfdbfe';
  msg.style.color = warning ? '#9a3412' : '#1e3a8a';
  msg.style.background = warning ? 'rgba(255,247,237,.96)' : 'rgba(255,255,255,.94)';
  if(document.body.classList.contains('dark-mode')){
    msg.style.background = warning ? 'rgba(59,39,16,.94)' : 'rgba(15,23,42,.94)';
    msg.style.borderColor = warning ? '#7c4a12' : '#334155';
    msg.style.color = warning ? '#fdba74' : '#dbeafe';
  }
}
function renderDashboardMap(){
  const map = byId('dashboardOsmMap');
  const tileLayer = byId('osmTileLayer');
  const pinLayer = byId('osmPinLayer');
  const pinCount = byId('dashboardMapPinCount');
  if(!map || !tileLayer || !pinLayer) return;
  const width = map.clientWidth;
  const height = map.clientHeight;
  if(!width || !height){
    setTimeout(renderDashboardMap, 120);
    return;
  }

  const points = getDashboardMapPoints();
  if(pinCount) pinCount.textContent = `Pins: ${points.length}`;
  if(!osmMapState.initialized){
    fitMapToPoints(points);
    osmMapState.initialized = true;
  }

  const zoom = clamp(Math.round(osmMapState.zoom), osmMapState.minZoom, osmMapState.maxZoom);
  osmMapState.zoom = zoom;
  const tilesPerSide = Math.pow(2, zoom);
  const worldSize = OSM_TILE_SIZE * tilesPerSide;
  const center = latLngToWorld(osmMapState.centerLat, osmMapState.centerLng, zoom);
  let topLeftX = center.x - width / 2;
  let topLeftY = center.y - height / 2;
  topLeftY = clamp(topLeftY, 0, Math.max(0, worldSize - height));
  const correctedCenter = worldToLatLng(topLeftX + width / 2, topLeftY + height / 2, zoom);
  osmMapState.centerLat = correctedCenter.lat;
  osmMapState.centerLng = correctedCenter.lng;

  const minTileX = Math.floor(topLeftX / OSM_TILE_SIZE) - 1;
  const maxTileX = Math.floor((topLeftX + width) / OSM_TILE_SIZE) + 1;
  const minTileY = Math.max(0, Math.floor(topLeftY / OSM_TILE_SIZE) - 1);
  const maxTileY = Math.min(tilesPerSide - 1, Math.floor((topLeftY + height) / OSM_TILE_SIZE) + 1);

  const tileHtml = [];
  for(let tx = minTileX; tx <= maxTileX; tx++){
    const wrappedX = ((tx % tilesPerSide) + tilesPerSide) % tilesPerSide;
    for(let ty = minTileY; ty <= maxTileY; ty++){
      const left = Math.round(tx * OSM_TILE_SIZE - topLeftX);
      const top = Math.round(ty * OSM_TILE_SIZE - topLeftY);
      tileHtml.push(`<img class="osm-tile" alt="" draggable="false" data-z="${zoom}" data-x="${wrappedX}" data-y="${ty}" data-host="0" style="left:${left}px;top:${top}px" src="${createOsmTileSrc(zoom, wrappedX, ty, 0)}">`);
    }
  }
  tileLayer.innerHTML = tileHtml.join('');
  tileLayer.querySelectorAll('.osm-tile').forEach(img => {
    img.onerror = function(){
      const nextHost = Number(this.dataset.host || 0) + 1;
      if(nextHost < OSM_TILE_HOSTS.length){
        this.dataset.host = String(nextHost);
        this.src = createOsmTileSrc(this.dataset.z, this.dataset.x, this.dataset.y, nextHost);
      }else{
        this.style.display = 'none';
        setMapMessage('Some map tiles did not load. Pins remain fixed to their saved GPS coordinates.', true);
      }
    };
  });

  pinLayer.innerHTML = points.map((point, index) => {
    const world = latLngToWorld(point.lat, point.lng, zoom);
    let x = world.x - topLeftX;
    // Handle wrap-around when map is dragged across the anti-meridian.
    if(x < -width / 2) x += worldSize;
    if(x > width * 1.5) x -= worldSize;
    const y = world.y - topLeftY;
    if(x < -60 || x > width + 60 || y < -60 || y > height + 60) return '';
    const label = escapeHTML(point.label || (point.type === 'current' ? 'Current GPS' : `Pin ${index + 1}`));
    const title = escapeHTML(point.title || label);
    return `<div class="osm-pin ${point.type}" title="${title}" style="left:${x}px;top:${y}px"></div><div class="osm-pin-label" title="${title}" style="left:${x}px;top:${y}px">${label}</div>`;
  }).join('');

  if(points.length){
    setMapMessage(navigator.onLine ? 'OpenStreetMap loaded. Drag/zoom the map; pins stay locked to GPS coordinates.' : 'Offline mode: cached map tiles may appear. Pins stay locked to GPS coordinates.', !navigator.onLine);
  }else{
    setMapMessage('No GPS pins yet. Detect GPS or enter latitude/longitude, then save a record to show pins here.', false);
  }
}
function recenterDashboardMap(){
  osmMapState.initialized = false;
  renderDashboardMap();
}
function zoomDashboardMap(delta){
  const oldZoom = osmMapState.zoom;
  osmMapState.zoom = clamp(osmMapState.zoom + delta, osmMapState.minZoom, osmMapState.maxZoom);
  if(osmMapState.zoom !== oldZoom) renderDashboardMap();
}
function initDashboardMap(){
  const map = byId('dashboardOsmMap');
  if(!map) return;
  map.addEventListener('pointerdown', event => {
    osmMapState.dragging = true;
    map.classList.add('dragging');
    osmMapState.startX = event.clientX;
    osmMapState.startY = event.clientY;
    osmMapState.startCenterWorld = latLngToWorld(osmMapState.centerLat, osmMapState.centerLng, osmMapState.zoom);
    map.setPointerCapture?.(event.pointerId);
  });
  map.addEventListener('pointermove', event => {
    if(!osmMapState.dragging || !osmMapState.startCenterWorld) return;
    const dx = event.clientX - osmMapState.startX;
    const dy = event.clientY - osmMapState.startY;
    const newWorld = {
      x: osmMapState.startCenterWorld.x - dx,
      y: osmMapState.startCenterWorld.y - dy
    };
    const center = worldToLatLng(newWorld.x, newWorld.y, osmMapState.zoom);
    osmMapState.centerLat = center.lat;
    osmMapState.centerLng = center.lng;
    renderDashboardMap();
  });
  ['pointerup','pointercancel','pointerleave'].forEach(type => {
    map.addEventListener(type, event => {
      osmMapState.dragging = false;
      map.classList.remove('dragging');
      if(event.pointerId !== undefined) map.releasePointerCapture?.(event.pointerId);
    });
  });
  map.addEventListener('wheel', event => {
    event.preventDefault();
    zoomDashboardMap(event.deltaY < 0 ? 1 : -1);
  }, {passive:false});
  byId('mapZoomInBtn')?.addEventListener('click', () => zoomDashboardMap(1));
  byId('mapZoomOutBtn')?.addEventListener('click', () => zoomDashboardMap(-1));
  byId('mapRecenterBtn')?.addEventListener('click', recenterDashboardMap);
  window.addEventListener('resize', () => renderDashboardMap());
}
function renderAll(){ renderRecords(); renderDashboard(); updateOfflineStatus(); }
function exportCSV(){
  if(!records.length) return alert('No records to export.');
  const header = tableHeaders.map(([,label]) => label);
  const rows = records.map(rec => tableHeaders.map(([key]) => recordValue(rec,key)));
  const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\n');
  downloadBlob(new Blob(['\ufeff' + csv], {type:'text/csv;charset=utf-8;'}), 'barangay-water-access-survey.csv');
}
function exportExcel(){
  if(!records.length) return alert('No records to export.');
  const headerHtml = tableHeaders.map(([,label]) => `<th>${escapeHTML(label)}</th>`).join('');
  const rowHtml = records.map(rec => '<tr>' + tableHeaders.map(([key]) => `<td>${escapeHTML(recordValue(rec,key))}</td>`).join('') + '</tr>').join('');
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:Arial}table{border-collapse:collapse}th,td{border:1px solid #777;padding:6px;white-space:nowrap}th{background:#dcfce7}.title{font-size:18px;font-weight:bold;background:#bbf7d0}</style></head><body><table><tr><td class="title" colspan="${tableHeaders.length}">Barangay Survey on Water Access</td></tr><tr>${headerHtml}</tr>${rowHtml}</table></body></html>`;
  const dateCode = new Date().toISOString().slice(0,10);
  downloadBlob(new Blob(['\ufeff' + html], {type:'application/vnd.ms-excel;charset=utf-8;'}), `barangay-water-access-${dateCode}.xls`);
}
function tickClock(){
  const now = new Date();
  byId('digitalClock').textContent = now.toLocaleTimeString(undefined, {hour:'2-digit', minute:'2-digit', second:'2-digit'});
  byId('digitalDate').textContent = now.toLocaleDateString(undefined, {weekday:'long', year:'numeric', month:'long', day:'numeric'});
}
function updateOfflineStatus(){
  const el = byId('offlineStatus');
  if(!el) return;
  el.textContent = navigator.onLine ? 'Online mode. Records still save offline first on this device.' : 'Offline mode. You can keep saving records and export later.';
}
function showTab(id){
  document.querySelectorAll('.tab').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === id));
  document.querySelectorAll('.tabpane').forEach(pane => pane.classList.toggle('active', pane.id === id));
  if(id === 'dashboardPane') setTimeout(renderDashboardMap, 80);
}
function resizeImageFile(file, maxWidth = 900, maxHeight = 900, quality = 0.78){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unable to load image.'));
      img.onload = () => {
        const ratio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
        const width = Math.round(img.width * ratio);
        const height = Math.round(img.height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
async function handlePhoto(event){
  const file = event.target.files[0];
  if(!file) return;
  setValue('photoName', file.name);
  try{ currentPhotoData = await resizeImageFile(file); }
  catch(e){ currentPhotoData = ''; }
  if(currentPhotoData) byId('photoPreview').src = currentPhotoData;
}
function detectGPS(){
  if(!navigator.geolocation) return alert('GPS is not supported on this device.');
  byId('gpsBtn').disabled = true;
  byId('gpsBtn').textContent = 'Detecting...';
  navigator.geolocation.getCurrentPosition(pos => {
    setValue('gpsLat', pos.coords.latitude.toFixed(6));
    setValue('gpsLng', pos.coords.longitude.toFixed(6));
    byId('gpsBtn').disabled = false;
    byId('gpsBtn').textContent = 'Detect GPS of Well';
    osmMapState.initialized = false;
    renderDashboardMap();
  }, err => {
    alert('Unable to detect GPS. You can enter coordinates manually.');
    byId('gpsBtn').disabled = false;
    byId('gpsBtn').textContent = 'Detect GPS of Well';
  }, {enableHighAccuracy:true, timeout:15000, maximumAge:600000});
}
function copyGps(id){
  const rec = records.find(r => r.id === id);
  if(!rec || !rec.gpsLat || !rec.gpsLng) return alert('No GPS coordinate saved for this record.');
  const text = `${rec.gpsLat}, ${rec.gpsLng}`;
  navigator.clipboard?.writeText(text).then(() => alert('GPS copied: ' + text)).catch(() => alert(text));
}
function buildPrintHTML(rec){
  const box = val => val ? '☑' : '☐';
  const has = (arr, value) => (arr || []).includes(value);
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Barangay Survey on Water Access</title><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#111;padding:24px;background:#fff}.page{max-width:820px;margin:0 auto;border:2px solid #111;padding:24px}.head{text-align:center;line-height:1.25}.seal{width:74px;height:74px;border-radius:50%;object-fit:contain;display:block;margin:0 auto 8px;background:#fff}.banner{background:#166534;color:#fff;text-align:center;font-weight:900;font-size:28px;padding:10px;margin:22px -24px 22px}.line{border-bottom:1px solid #111;min-width:120px;display:inline-block;padding:0 8px}.row{display:flex;gap:18px;flex-wrap:wrap;margin:14px 0;font-size:20px}.item{flex:1}.label{font-weight:bold}.checkrow{text-align:center;font-size:22px;margin:16px 0}.remarks{min-height:90px;border-bottom:1px solid #111;white-space:pre-wrap}.survey-photo{display:block;max-width:260px;max-height:190px;border:1px solid #111;margin-top:8px;object-fit:contain}.right{text-align:right}.small{font-size:14px}@media print{body{padding:0}.page{border:0}}
  </style></head><body><div class="page">
    <div class="head"><img class="seal" src="iloilo_city_logo.png" alt="City of Iloilo official seal"><div>Republic of the Philippines</div><strong>CITY GOVERNMENT OF ILOILO</strong><br><strong>OFFICE OF THE CITY ENVIRONMENT AND NATURAL RESOURCES OFFICER</strong><br><span class="small">4/F, City Hall Bldg., Plaza Libertad, Iloilo City</span></div>
    <div class="banner">BARANGAY SURVEY ON WATER ACCESS</div>
    <div class="row"><div class="item"><span class="label">Name:</span> <span class="line">${escapeHTML(rec.name)}</span></div><div><span class="label">Date:</span> <span class="line">${escapeHTML(formatDateTime(rec.surveyDate))}</span></div></div>
    <div class="row"><div class="item"><span class="label">District:</span> <span class="line">${escapeHTML(rec.district)}</span></div><div class="item"><span class="label">Barangay:</span> <span class="line">${escapeHTML(rec.barangay)}</span></div><div><span class="label">Zone:</span> <span class="line">${escapeHTML(rec.zone)}</span></div></div>
    <div class="row"><div><span class="label">Water Source:</span></div><div class="item">Drinking <span class="line">${escapeHTML(rec.drinkingSource)}</span></div><div class="item">Cooking <span class="line">${escapeHTML(rec.cookingSource)}</span></div></div>
    <div class="row"><span class="label">Hygiene Practices:</span> Bathing <span class="line">${escapeHTML(rec.hygieneBathing)}</span> Hand washing <span class="line">${escapeHTML(rec.hygieneHandwashing)}</span> Laundry <span class="line">${escapeHTML(rec.hygieneLaundry)}</span></div>
    <div class="checkrow"><span class="label">Water Assessment:</span><br>Shallow well: ${box(has(rec.wellType,'Shallow well'))} &nbsp;&nbsp;&nbsp; Deep well: ${box(has(rec.wellType,'Deep well'))}</div>
    <div class="checkrow">Public: ${box(has(rec.assessmentStatus,'Public'))} &nbsp;&nbsp;&nbsp; Private: ${box(has(rec.assessmentStatus,'Private'))} &nbsp;&nbsp;&nbsp; Condemned: ${box(has(rec.assessmentStatus,'Condemned'))}</div>
    <div class="row"><div>No. of Tabay: <span class="line">${escapeHTML(rec.numberOfTabay)}</span></div><div>Normal level: <span class="line">${escapeHTML(rec.normalLevel)}</span></div><div>Present level: <span class="line">${escapeHTML(rec.presentLevel)}</span></div></div>
    <div class="row"><div>Recharge Needed: <span class="line">${formatNumber(rec.rechargeTabay,2)} Tabay / ${formatNumber(rec.rechargeLiters,0)} L</span></div></div>
    <div class="checkrow">Above Ground: Yes ${box(rec.aboveGround==='Yes')} &nbsp; No ${box(rec.aboveGround==='No')}<br>Open: Yes ${box(rec.openWell==='Yes')} &nbsp; No ${box(rec.openWell==='No')}<br>Public access: Yes ${box(rec.publicAccess==='Yes')} &nbsp; No ${box(rec.publicAccess==='No')}</div>
    <div class="row"><div>No. of Household: <span class="line">${escapeHTML(rec.householdCount)}</span></div><div>No. of Family: <span class="line">${escapeHTML(rec.familyCount)}</span></div></div>
    <div class="checkrow"><span class="label">Activities on Site:</span> Laundry ${box(has(rec.activities,'Laundry'))} &nbsp;&nbsp; Washing ${box(has(rec.activities,'Washing'))} &nbsp;&nbsp; Bathing ${box(has(rec.activities,'Bathing'))}</div>
    <div><span class="label">Remarks:</span><div class="remarks">${escapeHTML(rec.remarks)}</div></div>
    <div class="row"><div class="item"><span class="label">GPS of Well:</span> <span class="line">${escapeHTML(rec.gpsLat && rec.gpsLng ? `${rec.gpsLat}, ${rec.gpsLng}` : '')}</span></div><div class="item"><span class="label">Photo:</span> <span class="line">${escapeHTML(rec.photoName || (rec.photoData ? 'Photo attached' : ''))}</span>${rec.photoData ? `<img class="survey-photo" src="${rec.photoData}" alt="Well Photo">` : ''}</div></div>
    <div class="right"><span class="label">Name of Interviewer:</span> <span class="line">${escapeHTML(rec.interviewer)}</span></div>
  </div><script>window.onload=function(){setTimeout(function(){window.print();},250);};<\/script></body></html>`;
}
function printRecord(id){
  const rec = records.find(r => r.id === id);
  if(!rec) return;
  const win = window.open('', '_blank', 'width=900,height=800');
  if(!win) return alert('Popup blocked. Please allow popups to print.');
  win.document.write(buildPrintHTML(rec));
  win.document.close();
}
function printCurrent(){
  const rec = collectRecord();
  const win = window.open('', '_blank', 'width=900,height=800');
  if(!win) return alert('Popup blocked. Please allow popups to print.');
  win.document.write(buildPrintHTML(rec));
  win.document.close();
}

function applyTheme(isDark){
  document.body.classList.toggle('dark-mode', !!isDark);
  byId('themeBtn').textContent = isDark ? '☀️ Light' : '🌙 Dark';
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
}
function showUpdateNotice(message, isWarning=false){
  const target = byId('offlineStatus');
  if(target){
    target.textContent = message;
    target.className = isWarning ? 'notice warning' : 'notice';
  }
}
function registerServiceWorker(){
  if(!('serviceWorker' in navigator)) return;
  const APP_VERSION = '20260508-v12-no-signature';
  const REFRESH_KEY = 'barangay-water-access-auto-refresh-' + APP_VERSION;
  window.addEventListener('load', async () => {
    try{
      const registration = await navigator.serviceWorker.register('./sw.js?v=' + encodeURIComponent(APP_VERSION));
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if(refreshing) return;
        refreshing = true;
        if(!sessionStorage.getItem(REFRESH_KEY)){
          sessionStorage.setItem(REFRESH_KEY, '1');
          showUpdateNotice('App updated. Reloading latest version...', false);
          setTimeout(() => window.location.reload(), 350);
        }
      });
      function activateWaitingWorker(){
        if(registration.waiting) registration.waiting.postMessage({type:'SKIP_WAITING'});
      }
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if(!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if(newWorker.state === 'installed' && navigator.serviceWorker.controller){
            showUpdateNotice('New app update found. Applying update...', false);
            newWorker.postMessage({type:'SKIP_WAITING'});
          }
        });
      });
      activateWaitingWorker();
      setInterval(() => registration.update().catch(() => {}), 30 * 60 * 1000);
    }catch(error){
      showUpdateNotice('Offline app cache is not active yet. Open this page in Chrome/Edge/Safari and reload once.', true);
    }
  });
}

function init(){
  document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', () => showTab(btn.dataset.tab)));
  fieldIds.forEach(id => {
    const el = byId(id);
    if(el){
      el.addEventListener('input', calculate);
      el.addEventListener('change', calculate);
    }
  });
  const districtInput = byId('district');
  if(districtInput){
    districtInput.addEventListener('change', handleDistrictChange);
  }
  const barangaySelect = byId('barangay');
  if(barangaySelect){
    barangaySelect.addEventListener('change', toggleBarangayOther);
  }
  ['wellType','assessmentStatus','activities','aboveGround','openWell','publicAccess'].forEach(name => {
    document.querySelectorAll(`input[name="${name}"]`).forEach(el => el.addEventListener('change', calculate));
  });
  byId('dateNowBtn').addEventListener('click', () => setValue('surveyDate', localDateTimeValue()));
  byId('saveBtn').addEventListener('click', saveRecord);
  byId('clearBtn').addEventListener('click', clearForm);
  byId('printCurrentBtn').addEventListener('click', printCurrent);
  byId('gpsBtn').addEventListener('click', detectGPS);
  byId('photoBtn').addEventListener('click', () => byId('photoInput').click());
  byId('photoInput').addEventListener('change', handlePhoto);
  byId('exportCsvBtn').addEventListener('click', exportCSV);
  byId('exportExcelBtn').addEventListener('click', exportExcel);
  byId('deleteAllBtn').addEventListener('click', deleteAll);
  byId('themeBtn').addEventListener('click', () => applyTheme(!document.body.classList.contains('dark-mode')));
  byId('installBtn').addEventListener('click', async () => {
    if(deferredPrompt){ deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; }
    else alert('To install: open in Chrome/Edge and choose Add to Home Screen or Install App.');
  });
  window.addEventListener('online', updateOfflineStatus);
  window.addEventListener('offline', updateOfflineStatus);
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredPrompt = event; });
  registerServiceWorker();
  initDashboardMap();
  applyTheme(localStorage.getItem(THEME_KEY) === 'dark');
  setInterval(tickClock, 1000);
  tickClock();
  populateBarangayList();
  calculate();
  loadRecords();
}
init();
