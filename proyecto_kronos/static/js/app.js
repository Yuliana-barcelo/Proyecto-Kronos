// =============================================================================
// app.js — KRONOS Frontend
// Proyecto KRONOS, Subred Norte E.S.E., Bogotá D.C.
// =============================================================================

const PAGE_SIZE = 50;

let allData      = [];
let filteredData = [];
let displayData  = [];
let currentPage  = 0;
let minRisk      = 0;
let sortCol      = null;
let sortDir      = 1;
let editingId    = null;
let deletingId   = null;

const $ = id => document.getElementById(id);

// =============================================================================
// INIT
// =============================================================================
window.addEventListener('DOMContentLoaded', () => {
  cargarLocal();

  $('risk-btns').addEventListener('click', e => {
    const btn = e.target.closest('.rbtn');
    if (!btn) return;
    document.querySelectorAll('.rbtn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    minRisk = parseInt(btn.dataset.v);
  });

  document.querySelector('thead').addEventListener('click', e => {
    const th = e.target.closest('th[data-col]');
    if (!th) return;
    const col = th.dataset.col;
    if (sortCol === col) sortDir *= -1;
    else { sortCol = col; sortDir = 1; }
    document.querySelectorAll('thead th').forEach(t => t.classList.remove('asc','desc'));
    th.classList.add(sortDir === 1 ? 'asc' : 'desc');
    displayData = [...displayData].sort((a,b) => sortPor(a, b, col));
    renderPage();
  });

  document.querySelectorAll('.modal-bg').forEach(m => {
    m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open'); });
  });
});

// =============================================================================
// VIEWS
// =============================================================================
function showView(name, btn) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  $('view-' + name).classList.add('active');
  if (btn) btn.classList.add('active');
  if (name === 'resumen') cargarResumen();
}

// =============================================================================
// CONSULTAR API (llama a api_client.py via server.py)
// =============================================================================
async function consultarAPI() {
  const limit = parseInt($('inp-limit').value) || 500;
  $('btn-api').disabled = true;
  setStatus('load', 'Consultando API…');
  try {
    const res  = await fetch('/api/consultar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit })
    });
    const data = await res.json();
    if (data.ok) {
      toast(data.mensaje, 'ok');
      setStatus('ok', data.mensaje);
      await cargarLocal();
    } else {
      toast(data.mensaje || 'Error al consultar', 'err');
      setStatus('err', 'Error API');
    }
  } catch {
    toast('No se puede conectar al servidor. ¿Corriste python server.py?', 'err');
    setStatus('err', 'Sin servidor');
  }
  $('btn-api').disabled = false;
}

// =============================================================================
// READ — cargar todos los registros locales
// =============================================================================
async function cargarLocal() {
  setStatus('load', 'Cargando…');
  $('err-area').style.display = 'none';
  try {
    const res = await fetch('/api/registros');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    allData = await res.json();
    $('sidebar-info').innerHTML =
      `Registros locales: <b>${allData.length}</b><br>Fuente: data/datos_local.json`;
    aplicarFiltros();
    setStatus('ok', `${allData.length} registros`);
  } catch {
    $('sidebar-info').textContent = 'Error al conectar con el servidor.';
    $('err-area').innerHTML =
      'No se puede conectar al servidor Flask en <b>localhost:5000</b>.<br>' +
      'Ejecuta: <code>python server.py</code>';
    $('err-area').style.display = 'block';
    setStatus('err', 'Sin servidor');
  }
}

// =============================================================================
// FILTROS — todos locales sobre allData
// Comparación insensible a mayúsculas/minúsculas y espacios
// =============================================================================
function norm(v) {
  return (v || '').toString().trim().toLowerCase();
}

function aplicarFiltros() {
  const plan    = norm($('f-plan').value);
  const disnea  = norm($('f-disnea').value);
  const imcCl   = norm($('f-imc').value);
  const cCardio = $('f-cardio').checked;
  const cPulm   = $('f-pulm').checked;
  const cNeuro  = $('f-neuro').checked;
  const cMental = $('f-mental').checked;
  const cOsteo  = $('f-osteo').checked;
  const cMay    = $('f-mayores').checked;

  filteredData = allData.filter(r => {
    if (plan   && norm(r.plan_beneficios) !== plan)  return false;
    if (disnea && norm(r.escala_disnea)   !== disnea) return false;
    if (imcCl  && norm(r.resultado_imc)   !== imcCl)  return false;

    // Checkboxes clínicos: buscar que contenga "anormal"
    if (cCardio && !norm(r.cardiovascular).includes('anormal'))  return false;
    if (cPulm   && !norm(r.pulmonar).includes('anormal'))        return false;
    if (cNeuro  && !norm(r.neurologico).includes('anormal'))     return false;
    if (cMental && !norm(r.mental).includes('anormal'))          return false;
    if (cOsteo  && !norm(r.osteomuscular).includes('anormal'))   return false;

    if (cMay && !r.adulto_mayor) return false;

    if (minRisk === 4 && r.riesgo !== 4) return false;
    if (minRisk < 4  && r.riesgo < minRisk) return false;

    return true;
  });

  $('inp-search').value = '';
  displayData = filteredData;
  currentPage = 0;
  actualizarStats();
  renderPage();
  setStatus('ok', `${filteredData.length} / ${allData.length}`);
}

function limpiarFiltros() {
  ['f-plan','f-disnea','f-imc'].forEach(id => $(id).value = '');
  ['f-cardio','f-pulm','f-neuro','f-mental','f-osteo','f-mayores']
    .forEach(id => $(id).checked = false);
  document.querySelectorAll('.rbtn').forEach(b => b.classList.remove('active'));
  document.querySelector('.rbtn[data-v="0"]').classList.add('active');
  minRisk = 0;
  aplicarFiltros();
}

function buscarTexto() {
  const q = norm($('inp-search').value);
  displayData = q
    ? filteredData.filter(r =>
        norm(r.nombre_diag).includes(q) ||
        norm(r.sede).includes(q) ||
        norm(r.plan_beneficios).includes(q) ||
        String(r.id_registro).includes(q)
      )
    : filteredData;
  currentPage = 0;
  renderPage();
  $('badge-count').textContent = displayData.length;
}

// =============================================================================
// STATS
// =============================================================================
function actualizarStats() {
  $('st-total').textContent    = filteredData.length;
  $('st-riesgo').textContent   = filteredData.filter(r => r.riesgo >= 3).length;
  $('st-obesidad').textContent = filteredData.filter(r => r.tiene_obesidad).length;
  $('st-mayores').textContent  = filteredData.filter(r => r.adulto_mayor).length;
  $('badge-count').textContent = filteredData.length;
}

// =============================================================================
// RENDER TABLA
// =============================================================================
function renderPage() {
  const total = displayData.length;
  $('badge-count').textContent = total;
  const pages = Math.ceil(total / PAGE_SIZE) || 1;
  currentPage = Math.max(0, Math.min(currentPage, pages - 1));
  const slice = displayData.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  if (!slice.length) {
    $('tabla-body').innerHTML = `
      <tr><td colspan="16">
        <div class="empty-state">
          <span class="ico">🔍</span>
          Sin resultados. Prueba limpiar filtros o traer más registros de la API.
        </div>
      </td></tr>`;
    $('pagination').style.display = 'none';
    return;
  }

  $('tabla-body').innerHTML = slice.map(r => {
    const plan    = norm(r.plan_beneficios);
    const planTag = plan.includes('particular') ? 't-con' : 't-sub';
    const planLbl = plan.includes('particular') ? 'PART.' : 'CAP.S';
    const imc     = r.imc > 0 ? Number(r.imc).toFixed(1) : '—';
    return `<tr>
      <td class="muted" style="font-family:var(--mono)">${r.id_registro}</td>
      <td style="font-family:var(--mono)">${r.edad || '—'}</td>
      <td><span class="tag ${planTag}" title="${r.plan_beneficios}">${planLbl}</span></td>
      <td style="font-size:.76rem">${(r.sede||'—').substring(0,16)}</td>
      <td style="font-size:.76rem;max-width:200px;overflow:hidden;text-overflow:ellipsis"
          title="${r.nombre_diag||''}">${(r.nombre_diag||'—').substring(0,32)}</td>
      <td>${tE(r.cardiovascular)}</td>
      <td>${tE(r.pulmonar)}</td>
      <td>${tE(r.neurologico)}</td>
      <td>${tE(r.mental)}</td>
      <td>${tE(r.osteomuscular)}</td>
      <td style="font-family:var(--mono);font-size:.76rem">${imc}</td>
      <td><span class="tag t-imc" style="font-size:.68rem"
               title="${r.resultado_imc||''}">${(r.resultado_imc||'—').substring(0,12)}</span></td>
      <td style="font-size:.76rem">${r.escala_disnea||'—'}</td>
      <td style="font-family:var(--mono);font-size:.76rem">${r.bodex||'—'}</td>
      <td><span class="rb rb${r.riesgo}">${r.riesgo}</span></td>
      <td class="tbl-actions">
        <button onclick="openEdit(${r.id_registro})">✏ Editar</button>
        <button class="del-btn" onclick="openDelete(${r.id_registro})">🗑 Eliminar</button>
      </td>
    </tr>`;
  }).join('');

  if (pages > 1) {
    $('pagination').style.display = 'flex';
    $('page-info').textContent = `Pág. ${currentPage + 1} / ${pages}`;
    $('btn-prev').disabled = currentPage === 0;
    $('btn-next').disabled = currentPage >= pages - 1;
  } else {
    $('pagination').style.display = 'none';
  }
}

function prevPage() { currentPage--; renderPage(); }
function nextPage() { currentPage++; renderPage(); }

function sortPor(a, b, col) {
  const map = {
    id:'id_registro', edad:'edad', plan:'plan_beneficios', sede:'sede',
    diag:'nombre_diag', imc:'imc', imc_cl:'resultado_imc',
    disnea:'escala_disnea', riesgo:'riesgo'
  };
  const k  = map[col] || col;
  const va = a[k] || 0, vb = b[k] || 0;
  return va < vb ? -sortDir : va > vb ? sortDir : 0;
}

// =============================================================================
// CREATE
// =============================================================================
async function agregarRegistro() {
  const datos = {
    edad:            $('n-edad').value,
    peso:            $('n-peso').value,
    talla:           $('n-talla').value,
    plan_beneficios: $('n-plan').value,
    sede:            $('n-sede').value.toUpperCase(),
    nombre_diag:     $('n-diag').value.toUpperCase(),
    codigo_cie10:    $('n-cie10').value.toUpperCase(),
    cardiovascular:  $('n-cardio').value,
    pulmonar:        $('n-pulm').value,
    neurologico:     $('n-neuro').value,
    mental:          $('n-mental').value,
    osteomuscular:   $('n-osteo').value,
    imc:             $('n-imc').value,
    resultado_imc:   $('n-imc-cl').value,
    escala_disnea:   $('n-disnea').value,
    bodex:           $('n-bodex').value || null,
  };

  if (!datos.edad || !datos.nombre_diag) {
    toast('Edad y Diagnóstico son obligatorios.', 'err'); return;
  }

  try {
    const res = await fetch('/api/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    });
    if (res.ok) {
      toast('✓ Registro creado exitosamente.', 'ok');
      limpiarFormNuevo();
      await cargarLocal();
      showView('consulta', document.querySelector('.nav-tab'));
    } else {
      const err = await res.json();
      toast(err.error || 'Error al crear.', 'err');
    }
  } catch { toast('Sin conexión al servidor.', 'err'); }
}

function limpiarFormNuevo() {
  ['n-edad','n-peso','n-talla','n-sede','n-diag','n-cie10','n-imc'].forEach(id => $(id).value = '');
  ['n-plan','n-imc-cl','n-cardio','n-pulm','n-neuro','n-mental','n-osteo','n-disnea','n-bodex']
    .forEach(id => $(id).value = '');
}

// =============================================================================
// UPDATE
// =============================================================================
function openEdit(id) {
  editingId = id;
  $('modal-edit-id').textContent = '#' + id;
  $('modal-valor').value = '';
  $('modal-edit').classList.add('open');
}

async function guardarEdicion() {
  const campo = $('modal-campo').value;
  const valor = $('modal-valor').value.trim();
  if (!valor) { toast('Ingresa un valor.', 'err'); return; }
  try {
    const res = await fetch(`/api/registros/${editingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campo, valor })
    });
    if (res.ok) {
      toast(`✓ Campo '${campo}' actualizado.`, 'ok');
      closeModal('modal-edit');
      await cargarLocal();
    } else {
      const err = await res.json();
      toast(err.error || 'Error al actualizar.', 'err');
    }
  } catch { toast('Sin conexión al servidor.', 'err'); }
}

// =============================================================================
// DELETE
// =============================================================================
function openDelete(id) {
  deletingId = id;
  $('modal-del-id').textContent = '#' + id;
  $('modal-del').classList.add('open');
}

async function confirmarEliminar() {
  try {
    const res = await fetch(`/api/registros/${deletingId}`, { method: 'DELETE' });
    if (res.ok) {
      toast(`✓ Registro #${deletingId} eliminado.`, 'ok');
      closeModal('modal-del');
      await cargarLocal();
    } else {
      const err = await res.json();
      toast(err.error || 'Error al eliminar.', 'err');
    }
  } catch { toast('Sin conexión al servidor.', 'err'); }
}

function closeModal(id) { $(id).classList.remove('open'); }

// =============================================================================
// RESUMEN
// =============================================================================
async function cargarResumen() {
  $('resumen-content').innerHTML =
    '<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px;font-family:var(--mono)">Cargando resumen…</div>';
  try {
    const res = await fetch('/api/resumen');
    if (!res.ok) {
      $('resumen-content').innerHTML =
        '<div class="err-box" style="grid-column:1/-1">No hay datos locales. Consulta la API primero.</div>';
      return;
    }
    const d = await res.json();
    const maxSede  = Math.max(...Object.values(d.por_sede), 1);
    const maxRiesg = Math.max(...Object.values(d.por_puntaje_riesgo), 1);
    const colores  = ['c0','c1','c2','c3','c4'];

    $('resumen-content').innerHTML = `
      <div class="res-card">
        <h3>Estadísticas Generales</h3>
        ${rr('Total de registros',   d.total)}
        ${rr('Adultos mayores ≥60',  d.adultos_mayores)}
        ${rr('Con obesidad',         d.con_obesidad)}
        ${rr('Riesgo alto ≥3/4',    d.riesgo_alto)}
        ${rr('Promedio de edad',     d.promedio_edad + ' años')}
        ${rr('Promedio de IMC',      d.promedio_imc)}
      </div>
      <div class="res-card">
        <h3>Distribución de Riesgo (0–4)</h3>
        ${Object.entries(d.por_puntaje_riesgo).map(([p,c]) => `
          <div class="bar-row">
            <span class="bar-label">${p}/4</span>
            <div class="bar-track">
              <div class="bar-fill ${colores[p]||''}"
                   style="width:${(c/maxRiesg*100).toFixed(1)}%"></div>
            </div>
            <span class="bar-count">${c}</span>
          </div>`).join('')}
      </div>
      <div class="res-card" style="grid-column:1/-1">
        <h3>Pacientes por Sede</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 24px">
          ${Object.entries(d.por_sede).map(([s,c]) => `
            <div class="bar-row">
              <span style="width:200px;font-size:.75rem;flex-shrink:0;overflow:hidden;
                           text-overflow:ellipsis;white-space:nowrap" title="${s}">${s}</span>
              <div class="bar-track">
                <div class="bar-fill c1" style="width:${(c/maxSede*100).toFixed(1)}%"></div>
              </div>
              <span class="bar-count">${c}</span>
            </div>`).join('')}
        </div>
      </div>`;
  } catch {
    $('resumen-content').innerHTML =
      '<div class="err-box" style="grid-column:1/-1">Sin conexión al servidor Flask.</div>';
  }
}

function rr(label, val) {
  return `<div class="res-row"><span>${label}</span><span>${val}</span></div>`;
}

// =============================================================================
// HELPERS
// =============================================================================
function tE(v) {
  const n = norm(v);
  if (n.includes('anormal'))     return `<span class="tag t-anorm">Anorm.</span>`;
  if (n === 'normal')            return `<span class="tag t-norm">Normal</span>`;
  if (n === 'no registra' || n === '') return `<span class="muted">—</span>`;
  return `<span class="muted" style="font-size:.72rem">${v}</span>`;
}

function setStatus(type, msg) {
  $('status-dot').className    = type;
  $('status-text').textContent = msg;
}

function toast(msg, type = 'ok') {
  const t = $('toast');
  t.textContent = msg;
  t.className = `toast show ${type}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 3500);
}
