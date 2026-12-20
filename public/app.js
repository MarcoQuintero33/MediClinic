let token = '';

function setStatus(text, isError = false) {
  const el = document.getElementById('status');
  el.textContent = text;
  el.className = isError ? 'msg err' : 'msg';
}

async function api(url, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (token) opts.headers['x-session-token'] = token;
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error en la petición');
  return data;
}

async function login() {
  try {
    const res = await api('/api/login', 'POST', {
      username: document.getElementById('user').value,
      password: document.getElementById('pass').value
    });
    token = res.token;
    document.getElementById('loginCard').classList.add('hidden');
    document.getElementById('appSection').classList.remove('hidden');
    document.getElementById('sessionInfo').textContent = `Sesión: ${res.username} (${res.role}) `;
    setStatus('Sesión iniciada correctamente.');
    refreshAll();
  } catch (e) {
    setStatus(e.message, true);
  }
}

function logout() {
  token = '';
  document.getElementById('appSection').classList.add('hidden');
  document.getElementById('loginCard').classList.remove('hidden');
  setStatus('Sesión cerrada.');
}

async function createPatient() {
  try {
    await api('/api/patients', 'POST', {
      name: document.getElementById('pName').value,
      birthDate: document.getElementById('pBirth').value,
      phone: document.getElementById('pPhone').value,
      emergencyContact: document.getElementById('pEmerg').value,
      bloodType: document.getElementById('pBlood').value
    });
    setStatus('Paciente registrado.');
    loadPatients();
  } catch (e) { setStatus(e.message, true); }
}

async function loadPatients() {
  try {
    const q = encodeURIComponent(document.getElementById('pSearch').value);
    const list = await api(`/api/patients?q=${q}`);
    document.getElementById('patientsOut').textContent = JSON.stringify(list, null, 2);
  } catch (e) { setStatus(e.message, true); }
}

async function createAppointment() {
  try {
    await api('/api/appointments', 'POST', {
      patientFolio: document.getElementById('aFolio').value,
      doctor: document.getElementById('aDoctor').value,
      date: document.getElementById('aDate').value,
      time: document.getElementById('aTime').value
    });
    setStatus('Cita agendada.');
    loadAppointments();
  } catch (e) { setStatus(e.message, true); }
}

async function loadAppointments() {
  try {
    const list = await api('/api/appointments');
    document.getElementById('apptsOut').textContent = JSON.stringify(list, null, 2);
  } catch (e) { setStatus(e.message, true); }
}

async function createConsultation() {
  try {
    await api('/api/consultations', 'POST', {
      patientFolio: document.getElementById('cFolio').value,
      vitals: document.getElementById('cVitals').value,
      diagnosis: document.getElementById('cDiag').value,
      prescription: document.getElementById('cRx').value
    });
    setStatus('Consulta guardada.');
    loadConsultations();
  } catch (e) { setStatus(e.message, true); }
}

async function closeConsultation() {
  try {
    const id = document.getElementById('cId').value;
    await api(`/api/consultations/${id}/close`, 'POST');
    setStatus('Expediente cerrado (RN-02 activa).');
    loadConsultations();
  } catch (e) { setStatus(e.message, true); }
}

async function loadConsultations() {
  try {
    const list = await api('/api/consultations');
    document.getElementById('consOut').textContent = JSON.stringify(list, null, 2);
  } catch (e) { setStatus(e.message, true); }
}

async function loadReport() {
  try {
    const month = document.getElementById('rMonth').value;
    const data = await api(`/api/reports/monthly?month=${encodeURIComponent(month)}`);
    document.getElementById('reportOut').textContent = JSON.stringify(data, null, 2);
  } catch (e) { setStatus(e.message, true); }
}

function refreshAll() {
  loadPatients().catch(() => {});
  loadAppointments().catch(() => {});
  loadConsultations().catch(() => {});
}