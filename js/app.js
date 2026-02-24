const API = {
  register: '/api/auth/register',
  login: '/api/auth/login',
  refresh: '/api/auth/refresh',
  me: '/api/auth/me',
  csrf: '/api/auth/csrf',
  logout: '/api/auth/logout',
  requests: '/api/requests',
  admin: '/api/admin/requests',
  adminMetrics: '/api/admin/metrics'
};

const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

async function fetchJson(url, options = {}) {
  const opts = { credentials: 'include', headers: {}, ...options };
  if (!(opts.body instanceof FormData)) {
    opts.headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Error');
  return data;
}

function getCsrf() {
  const match = document.cookie.match(/csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function ensureCsrf() {
  if (getCsrf()) return;
  try { await fetchJson(API.csrf); } catch (e) { console.warn('csrf fetch', e); }
}
ensureCsrf();

function statusBadge(status) {
  const map = {
    AWAITING_PAYMENT: { cls: 'status awaiting', label: 'Pendiente de pago' },
    UNDER_REVIEW: { cls: 'status review', label: 'En revisión' },
    APPROVED: { cls: 'status approved', label: 'Aprobado' },
    REJECTED: { cls: 'status rejected', label: 'Rechazado' }
  };
  const item = map[status] || map.AWAITING_PAYMENT;
  return `<span class="${item.cls}">${item.label}</span>`;
}

(function initYear() {
  const node = document.getElementById('year');
  if (node) node.textContent = new Date().getFullYear();
})();

// Landing KPIs
(async function initKpis() {
  const kpiA = document.getElementById('kpiToday');
  if (!kpiA) return;
  try {
    const data = await fetchJson(API.adminMetrics, { method: 'GET' });
    const byStatus = Object.fromEntries(data.data.byStatus.map((i) => [i.status, i._count]));
    kpiA.textContent = data.data.lastWeek.length;
    const approved = byStatus.APPROVED || 0;
    const review = byStatus.UNDER_REVIEW || 0;
    document.getElementById('kpiApproved').textContent = approved;
    document.getElementById('kpiReview').textContent = review;
    document.getElementById('kpiAmount').textContent = currency.format((data.data.totalAmount || 0) / 100);
  } catch (err) {
    if (kpiA) kpiA.textContent = '—';
  }
})();

// Auth: register
(function initRegister() {
  const form = document.getElementById('registerForm');
  if (!form) return;
  const msg = document.getElementById('registerMessage');
  const btn = document.getElementById('registerSubmit');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; btn.textContent = 'Creando...';
    msg.style.display = 'none';
    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      const res = await fetchJson(API.register, { method: 'POST', body: JSON.stringify(payload) });
      msg.textContent = 'Cuenta creada';
      msg.className = 'alert success'; msg.style.display = 'block';
      setTimeout(() => location.href = 'dashboard.html', 600);
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'alert error'; msg.style.display = 'block';
    } finally { btn.disabled = false; btn.textContent = 'Crear cuenta'; }
  });
})();

// Auth: login
(function initLogin() {
  const form = document.getElementById('loginForm');
  if (!form) return;
  const msg = document.getElementById('loginMessage');
  const btn = document.getElementById('loginSubmit');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; btn.textContent = 'Ingresando...';
    msg.style.display = 'none';
    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      await fetchJson(API.login, { method: 'POST', body: JSON.stringify(payload) });
      msg.textContent = 'Ingreso exitoso'; msg.className = 'alert success'; msg.style.display = 'block';
      setTimeout(() => location.href = 'dashboard.html', 500);
    } catch (err) {
      msg.textContent = err.message; msg.className = 'alert error'; msg.style.display = 'block';
    } finally { btn.disabled = false; btn.textContent = 'Entrar'; }
  });
})();

// Logout buttons
(function initLogout() {
  document.querySelectorAll('#logoutBtn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await fetchJson(API.logout ?? '/api/auth/logout', { method: 'POST' }).catch(() => {});
      location.href = 'login.html';
    });
  });
})();

// Dashboard me + list
(async function initDashboard() {
  const welcome = document.getElementById('userWelcome');
  if (!welcome) return;
  try {
    const me = await fetchJson(API.me);
    welcome.textContent = `Bienvenido, ${me.data.fullName}`;
    const email = document.getElementById('userEmail');
    if (email) email.textContent = me.data.email;
  } catch {
    location.href = 'login.html?next=dashboard.html';
    return;
  }
  try {
    const resp = await fetchJson(`${API.requests}/me`);
    const body = document.getElementById('myRequestsBody');
    if (!resp.data || resp.data.length === 0) {
      body.innerHTML = '<tr><td colspan="4">Sin solicitudes.</td></tr>';
      return;
    }
    body.innerHTML = resp.data.map((r) => {
      const date = new Date(r.createdAt).toLocaleString('es-MX');
      const voucher = r.voucherPath ? `<a href="${r.voucherPath}" target="_blank">Ver</a>` : '—';
      return `<tr><td>${r.docType}</td><td>${statusBadge(r.status)}</td><td>${date}</td><td>${voucher}</td></tr>`;
    }).join('');
  } catch (err) {
    document.getElementById('myRequestsBody').innerHTML = `<tr><td colspan="4">Error: ${err.message}</td></tr>`;
  }
})();

// Document form dynamic fields
(function initDocForm() {
  const form = document.getElementById('documentForm');
  if (!form) return;
  const docType = new URLSearchParams(location.search).get('doc') || 'ACTA';
  const fields = document.getElementById('docFields');
  const docConfigs = {
    ACTA: [
      { name: 'contactEmail', label: 'Correo de contacto', type: 'email', required: true },
      { name: 'contactPhone', label: 'Teléfono', type: 'tel', required: true, pattern: '[0-9]{8,15}' }
    ],
    CURP: [
      { name: 'contactEmail', label: 'Correo de contacto', type: 'email', required: true },
      { name: 'contactPhone', label: 'Teléfono', type: 'tel', required: true, pattern: '[0-9]{8,15}' }
    ]
  };
  fields.innerHTML = docConfigs[docType].map((f) => `
    <div>
      <label for="${f.name}">${f.label}</label>
      <input id="${f.name}" name="${f.name}" type="${f.type}" ${f.required ? 'required' : ''} ${f.pattern ? `pattern="${f.pattern}"` : ''} />
    </div>
  `).join('');

  const message = document.getElementById('docMessage');
  const btn = document.getElementById('docSubmit');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; btn.textContent = 'Enviando...';
    message.style.display = 'none';
    const payload = Object.fromEntries(new FormData(form).entries());
    payload.docType = docType;
    payload.summary = document.getElementById('summary').value;
    try {
      await fetchJson(API.requests, {
        method: 'POST',
        headers: { 'x-csrf-token': getCsrf() },
        body: JSON.stringify(payload)
      });
      message.textContent = 'Solicitud creada. Revisa el admin para seguimiento.';
      message.className = 'alert success'; message.style.display = 'block';
      form.reset();
    } catch (err) {
      message.textContent = err.message; message.className = 'alert error'; message.style.display = 'block';
    } finally { btn.disabled = false; btn.textContent = 'Enviar solicitud'; }
  });
})();

// Admin list
(function initAdmin() {
  const body = document.getElementById('adminRequestsBody');
  if (!body) return;
  let page = 1;
  const statusSel = document.getElementById('filterStatus');
  const docSel = document.getElementById('filterDoc');
  const emailInput = document.getElementById('filterEmail');
  const pageInfo = document.getElementById('pageInfo');

  async function load() {
    body.innerHTML = '<tr><td colspan="7">Cargando...</td></tr>';
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (statusSel.value) params.set('status', statusSel.value);
      if (docSel.value) params.set('docType', docSel.value);
      if (emailInput.value) params.set('email', emailInput.value);
      const data = await fetchJson(`${API.admin}?${params.toString()}`);
      pageInfo.textContent = `Página ${data.page}`;
      if (!data.data.length) { body.innerHTML = '<tr><td colspan="7">Sin resultados.</td></tr>'; return; }
      body.innerHTML = data.data.map((r) => {
        const date = new Date(r.createdAt).toLocaleString('es-MX');
        const voucher = r.voucherPath ? `<a href="${r.voucherPath}" target="_blank">Ver</a>` : '—';
        const select = `
          <select data-id="${r.id}" class="status-select">
            <option value="AWAITING_PAYMENT" ${r.status==='AWAITING_PAYMENT'?'selected':''}>Pendiente</option>
            <option value="UNDER_REVIEW" ${r.status==='UNDER_REVIEW'?'selected':''}>Revisión</option>
            <option value="APPROVED" ${r.status==='APPROVED'?'selected':''}>Aprobado</option>
            <option value="REJECTED" ${r.status==='REJECTED'?'selected':''}>Rechazado</option>
          </select>`;
        return `<tr>
          <td>${r.docType}</td>
          <td>${r.contactEmail}</td>
          <td>${statusBadge(r.status)}</td>
          <td>${currency.format(r.amountCents/100)}</td>
          <td>${date}</td>
          <td>${voucher}</td>
          <td>${select} <button class="btn btn-outline" data-save="${r.id}">Guardar</button></td>
        </tr>`;
      }).join('');
    } catch (err) {
      body.innerHTML = `<tr><td colspan="7">Error: ${err.message}</td></tr>`;
    }
  }

  body.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-save]');
    if (!btn) return;
    const id = btn.dataset.save;
    const select = body.querySelector(`select[data-id="${id}"]`);
    const status = select?.value;
    if (!status) return;
    btn.disabled = true; btn.textContent = '...';
    try {
      await fetchJson(`${API.requests}/${id}/status`, {
        method: 'PATCH',
        headers: { 'x-csrf-token': getCsrf() },
        body: JSON.stringify({ status })
      });
      await load();
    } catch (err) {
      alert(err.message);
    } finally { btn.disabled = false; btn.textContent = 'Guardar'; }
  });

  document.getElementById('prevPage').addEventListener('click', () => { page = Math.max(1, page-1); load(); });
  document.getElementById('nextPage').addEventListener('click', () => { page += 1; load(); });
  statusSel.addEventListener('change', () => { page=1; load(); });
  docSel.addEventListener('change', () => { page=1; load(); });
  emailInput.addEventListener('input', () => { page=1; load(); });

  load();
})();
