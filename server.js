const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const SEED_DATA = {
  users: [
    { id: 1, username: 'admin', passwordHash: hashPass('admin123'), role: 'Administrador', active: true },
    { id: 2, username: 'medico', passwordHash: hashPass('med123'), role: 'Médico', active: true },
    { id: 3, username: 'recepcion', passwordHash: hashPass('rec123'), role: 'Recepcionista', active: true }
  ],
  patients: [],
  appointments: [],
  consultations: []
};

function hashPass(pass) {
  return crypto.createHash('sha256').update(pass).digest('hex');
}

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_DATA, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Sesiones simples en memoria para el prototipo
const sessions = new Map();

function authMiddleware(roles = []) {
  return (req, res, next) => {
    const token = req.headers['x-session-token'];
    const session = token && sessions.get(token);
    if (!session) return res.status(401).json({ error: 'No autorizado: inicie sesión.' });
    if (roles.length && !roles.includes(session.role)) {
      return res.status(403).json({ error: 'Acceso denegado para su rol.' });
    }
    req.user = session;
    next();
  };
}

// RF-09 / RNF-01: Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const data = loadData();
  const user = data.users.find(
    u => u.username === username && u.passwordHash === hashPass(password || '') && u.active
  );
  if (!user) return res.status(401).json({ error: 'Credenciales inválidas.' });
  const token = crypto.randomBytes(16).toString('hex');
  sessions.set(token, { id: user.id, username: user.username, role: user.role });
  res.json({ token, username: user.username, role: user.role });
});

// RF-09: Listar y crear usuarios (Administrador)
app.get('/api/users', authMiddleware(['Administrador']), (req, res) => {
  const data = loadData();
  res.json(data.users.map(({ passwordHash, ...rest }) => rest));
});

app.post('/api/users', authMiddleware(['Administrador']), (req, res) => {
  const { username, password, role } = req.body || {};
  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Usuario, contraseña y rol son obligatorios.' });
  }
  const data = loadData();
  if (data.users.some(u => u.username === username)) {
    return res.status(409).json({ error: 'El usuario ya existe.' });
  }
  const nuevo = {
    id: Date.now(),
    username,
    passwordHash: hashPass(password),
    role,
    active: true
  };
  data.users.push(nuevo);
  saveData(data);
  res.status(201).json({ id: nuevo.id, username: nuevo.username, role: nuevo.role, active: nuevo.active });
});

// RF-01, RF-02, RN-03: Pacientes
app.get('/api/patients', authMiddleware(['Administrador', 'Médico', 'Recepcionista']), (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  const data = loadData();
  const list = q
    ? data.patients.filter(p => p.name.toLowerCase().includes(q) || String(p.folio).toLowerCase().includes(q))
    : data.patients;
  res.json(list);
});

app.post('/api/patients', authMiddleware(['Administrador', 'Recepcionista']), (req, res) => {
  const { name, birthDate, phone, emergencyContact, bloodType, allergies } = req.body || {};
  // RN-03: teléfono y contacto de emergencia obligatorios
  if (!name || !birthDate || !phone || !emergencyContact) {
    return res.status(400).json({
      error: 'RN-03: Nombre, fecha de nacimiento, teléfono y contacto de emergencia son obligatorios.'
    });
  }
  const data = loadData();
  const patient = {
    id: Date.now(),
    folio: `EXP-${String(data.patients.length + 1).padStart(4, '0')}`,
    name,
    birthDate,
    phone,
    emergencyContact,
    bloodType: bloodType || 'No especificado',
    allergies: allergies || 'Ninguna reportada'
  };
  data.patients.push(patient);
  saveData(data);
  res.status(201).json(patient);
});

// RF-03, RF-04, RN-01: Agenda sin empalmes por médico
app.get('/api/appointments', authMiddleware(['Administrador', 'Médico', 'Recepcionista']), (req, res) => {
  const data = loadData();
  res.json(data.appointments);
});

app.post('/api/appointments', authMiddleware(['Administrador', 'Recepcionista', 'Médico']), (req, res) => {
  const { patientFolio, doctor, date, time } = req.body || {};
  if (!patientFolio || !doctor || !date || !time) {
    return res.status(400).json({ error: 'Complete expediente, médico, fecha y hora.' });
  }
  const data = loadData();
  const conflict = data.appointments.some(
    a => a.doctor === doctor && a.date === date && a.time === time && a.status !== 'Cancelada'
  );
  if (conflict) {
    return res.status(409).json({ error: 'RN-01: El médico ya tiene una cita en ese horario.' });
  }
  const appt = { id: Date.now(), patientFolio, doctor, date, time, status: 'Programada' };
  data.appointments.push(appt);
  saveData(data);
  res.status(201).json(appt);
});

// RF-05 a RF-08, RN-02: Consultas, receta y bloqueo al cerrar
app.get('/api/consultations', authMiddleware(['Administrador', 'Médico', 'Recepcionista']), (req, res) => {
  const folio = (req.query.folio || '').trim();
  const data = loadData();
  const list = folio
    ? data.consultations.filter(c => c.patientFolio === folio).sort((a, b) => b.id - a.id)
    : data.consultations.slice().sort((a, b) => b.id - a.id);
  res.json(list);
});

app.post('/api/consultations', authMiddleware(['Médico']), (req, res) => {
  const { patientFolio, doctor, vitals, diagnosis, notes, prescription } = req.body || {};
  if (!patientFolio || !diagnosis) {
    return res.status(400).json({ error: 'Indique expediente y diagnóstico.' });
  }
  const data = loadData();
  const consultation = {
    id: Date.now(),
    patientFolio,
    doctor: doctor || req.user.username,
    vitals: vitals || '',
    diagnosis,
    notes: notes || '',
    prescription: prescription || '',
    closed: false,
    createdAt: new Date().toISOString()
  };
  data.consultations.push(consultation);
  saveData(data);
  res.status(201).json(consultation);
});

app.put('/api/consultations/:id', authMiddleware(['Médico']), (req, res) => {
  const id = Number(req.params.id);
  const data = loadData();
  const idx = data.consultations.findIndex(c => c.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Consulta no encontrada.' });
  // RN-02: expediente cerrado no editable
  if (data.consultations[idx].closed) {
    return res.status(423).json({ error: 'RN-02: El expediente está cerrado y no puede modificarse.' });
  }
  data.consultations[idx] = { ...data.consultations[idx], ...req.body, id };
  saveData(data);
  res.json(data.consultations[idx]);
});

app.post('/api/consultations/:id/close', authMiddleware(['Médico']), (req, res) => {
  const id = Number(req.params.id);
  const data = loadData();
  const c = data.consultations.find(item => item.id === id);
  if (!c) return res.status(404).json({ error: 'Consulta no encontrada.' });
  c.closed = true;
  c.closedAt = new Date().toISOString();
  saveData(data);
  res.json(c);
});

// RF-10: Reporte mensual por médico
app.get('/api/reports/monthly', authMiddleware(['Administrador']), (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const data = loadData();
  const counts = {};
  for (const c of data.consultations) {
    if (c.createdAt.startsWith(month)) {
      counts[c.doctor] = (counts[c.doctor] || 0) + 1;
    }
  }
  res.json({ month, totalByDoctor: counts });
});

app.listen(PORT, () => {
  console.log(`MediClinic corriendo en http://localhost:${PORT}`);
});