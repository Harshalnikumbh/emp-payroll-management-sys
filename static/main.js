/* ═══════════════════════════════════════
   PayRoll Pro — main.js
═══════════════════════════════════════ */

const API = '';   // same origin; change if Flask runs on different port
const MONTHS = ['','January','February','March','April','May','June',
                 'July','August','September','October','November','December'];

let employees = [];

// ── Init ──────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setTodayDate();
  setupNav();
  loadStats();
  loadEmployees().then(() => {
    renderEmployeeGrid();
    populateEmpSelects();
    loadRecentPayroll();
    loadHistory();
  });
});

function setTodayDate() {
  const d = new Date();
  document.getElementById('topbarDate').textContent =
    d.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short', year:'numeric' });

  // default pay date to today
  const iso = d.toISOString().split('T')[0];
  ['quickPayDate','formPayDate'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = iso;
  });

  // default month/year selects
  const m = d.getMonth() + 1, y = d.getFullYear();
  ['quickMonth','formMonth'].forEach(id => setSelectVal(id, m));
  ['quickYear','formYear'].forEach(id => { const el = document.getElementById(id); if(el) el.value = y; });
}

function setSelectVal(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  [...el.options].forEach(o => { o.selected = o.value == val; });
}

// ── Navigation ────────────────────────────
function setupNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const page = item.dataset.page;
      navigate(page);
    });
  });
}

function navigate(page) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === page));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
  const titles = { 'dashboard':'Dashboard', 'employees':'Employees', 'process-pay':'Process Pay', 'history':'Pay History' };
  document.getElementById('pageTitle').textContent = titles[page] || page;
  // close sidebar on mobile
  document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ── Stats ─────────────────────────────────
async function loadStats() {
  try {
    const r = await fetch(`${API}/api/stats`);
    const d = await r.json();
    document.getElementById('stat-employees').textContent  = d.total_employees;
    document.getElementById('stat-total-paid').textContent = fmtINR(d.total_paid);
    document.getElementById('stat-this-month').textContent = fmtINR(d.this_month);
    document.getElementById('stat-slips').textContent      = d.total_payrolls;
  } catch(e) { console.error(e); }
}

// ── Employees ─────────────────────────────
async function loadEmployees() {
  try {
    const r = await fetch(`${API}/api/employees`);
    employees = await r.json();
  } catch(e) { console.error(e); }
}

function renderEmployeeGrid() {
  const grid = document.getElementById('employeeGrid');
  if (!employees.length) { grid.innerHTML = '<div class="loading-state">No employees found.</div>'; return; }
  grid.innerHTML = employees.map(e => `
    <div class="emp-card">
      <div class="emp-card-top">
        <div class="emp-avatar" style="background:${e.avatar_color}">${initials(e.name)}</div>
        <div>
          <div class="emp-name">${e.name}</div>
          <div class="emp-id">${e.emp_id}</div>
        </div>
      </div>
      <div class="emp-tags">
        <span class="tag role-${e.role}">${e.role}</span>
        <span class="tag">${e.department_name || 'N/A'}</span>
      </div>
      <div style="font-size:.8rem;color:var(--muted);margin-bottom:.25rem">${e.position}</div>
      <div class="emp-salary-label">Base Salary</div>
      <div class="emp-salary">${fmtINR(e.base_salary)}</div>
      <button class="emp-pay-btn" onclick="openPayForm(${e.id})">+ Process Pay</button>
    </div>
  `).join('');
}

function populateEmpSelects() {
  const opts = employees.map(e => `<option value="${e.id}">${e.name} (${e.emp_id})</option>`).join('');
  ['quickEmpSelect','formEmpSelect','historyEmpFilter'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === 'historyEmpFilter') {
      el.innerHTML = '<option value="">All Employees</option>' + opts;
    } else {
      el.innerHTML = '<option value="">-- Select Employee --</option>' + opts;
    }
  });
}

function openPayForm(empId) {
  navigate('process-pay');
  setSelectVal('formEmpSelect', empId);
  onEmpChange();
}

function onEmpChange() {
  const id = parseInt(document.getElementById('formEmpSelect').value);
  const emp = employees.find(e => e.id === id);
  const box = document.getElementById('selectedEmpInfo');
  if (!emp) { box.style.display = 'none'; return; }
  box.style.display = 'flex';
  box.innerHTML = `
    <div class="emp-avatar" style="background:${emp.avatar_color}">${initials(emp.name)}</div>
    <div>
      <div class="sname">${emp.name}</div>
      <div class="sdetail">${emp.position} · ${emp.department_name || ''} · Base: ${fmtINR(emp.base_salary)}</div>
    </div>`;
  // auto-fill basic salary
  document.getElementById('formBasic').value = emp.base_salary;
  // auto HRA = 40% of basic, PF = 12%
  document.getElementById('formHRA').value    = Math.round(emp.base_salary * 0.4);
  document.getElementById('formPF').value     = Math.round(emp.base_salary * 0.12);
  calcTotal();
}

function quickFillSalary() {}

function goToProcessPay() {
  const id = document.getElementById('quickEmpSelect').value;
  if (id) openPayForm(parseInt(id));
  else navigate('process-pay');
}

// ── Payroll Form ──────────────────────────
function calcTotal() {
  const val = id => parseFloat(document.getElementById(id)?.value) || 0;
  const basic        = val('formBasic');
  const hra          = val('formHRA');
  const transport    = val('formTransport');
  const bonus        = val('formBonus');
  const otherAllow   = val('formOtherAllow');
  const tax          = val('formTax');
  const pf           = val('formPF');
  const otherDed     = val('formOtherDed');

  const gross = basic + hra + transport + bonus + otherAllow;
  const net   = gross - tax - pf - otherDed;

  setText('c-basic',      fmtINR(basic));
  setText('c-hra',        fmtINR(hra));
  setText('c-transport',  fmtINR(transport));
  setText('c-bonus',      fmtINR(bonus));
  setText('c-other-allow',fmtINR(otherAllow));
  setText('c-gross',      fmtINR(gross));
  setText('c-tax',        `- ${fmtINR(tax)}`);
  setText('c-pf',         `- ${fmtINR(pf)}`);
  setText('c-other-ded',  `- ${fmtINR(otherDed)}`);
  setText('c-net',        fmtINR(net));
}

async function submitPayroll(e) {
  e.preventDefault();
  const msg  = document.getElementById('formMsg');
  const empId = document.getElementById('formEmpSelect').value;
  if (!empId) { showMsg(msg, 'Please select an employee.', 'err'); return; }

  const payload = {
    employee_id:      parseInt(empId),
    pay_month:        parseInt(document.getElementById('formMonth').value),
    pay_year:         parseInt(document.getElementById('formYear').value),
    pay_date:         document.getElementById('formPayDate').value,
    basic_salary:     parseFloat(document.getElementById('formBasic').value) || 0,
    hra:              parseFloat(document.getElementById('formHRA').value) || 0,
    transport:        parseFloat(document.getElementById('formTransport').value) || 0,
    bonus:            parseFloat(document.getElementById('formBonus').value) || 0,
    other_allowances: parseFloat(document.getElementById('formOtherAllow').value) || 0,
    tax_deduction:    parseFloat(document.getElementById('formTax').value) || 0,
    pf_deduction:     parseFloat(document.getElementById('formPF').value) || 0,
    other_deductions: parseFloat(document.getElementById('formOtherDed').value) || 0,
    remarks:          document.getElementById('formRemarks').value,
  };

  try {
    const r = await fetch(`${API}/api/payroll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const d = await r.json();
    if (!r.ok) { showMsg(msg, d.error || 'Error processing payroll.', 'err'); return; }
    showMsg(msg, 'Payroll processed successfully! Generating slip…', 'ok');
    loadStats();
    setTimeout(() => openSlip(d.payroll_id), 600);
  } catch(err) {
    showMsg(msg, 'Network error. Is Flask running?', 'err');
  }
}

// ── History ───────────────────────────────
async function loadHistory() {
  const empId = document.getElementById('historyEmpFilter')?.value;
  const month = document.getElementById('historyMonthFilter')?.value;
  const year  = document.getElementById('historyYearFilter')?.value;
  const tbody = document.getElementById('historyBody');
  tbody.innerHTML = '<tr><td colspan="8" class="loading-row">Loading…</td></tr>';

  try {
    let url = `${API}/api/payroll`;
    if (empId) url += `?employee_id=${empId}`;
    const r = await fetch(url);
    let rows = await r.json();
    if (month) rows = rows.filter(p => p.pay_month == month);
    if (year)  rows = rows.filter(p => p.pay_year  == year);

    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="loading-row">No records found.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(p => `
      <tr>
        <td>
          <div class="emp-cell">
            <div class="emp-avatar" style="background:${p.avatar_color}">${initials(p.emp_name)}</div>
            <div>
              <div style="font-weight:600">${p.emp_name}</div>
              <div style="font-size:.75rem;color:var(--muted)">${p.emp_code}</div>
            </div>
          </div>
        </td>
        <td style="color:var(--muted)">${p.department_name || '–'}</td>
        <td>${MONTHS[p.pay_month]} ${p.pay_year}</td>
        <td style="color:var(--muted)">${p.pay_date}</td>
        <td>${fmtINR(p.gross_salary)}</td>
        <td style="font-weight:700;color:var(--green)">${fmtINR(p.net_salary)}</td>
        <td><span class="badge badge-${p.status.toLowerCase()}">${p.status}</span></td>
        <td><button class="link-btn" onclick="openSlip(${p.id})">View Slip</button></td>
      </tr>
    `).join('');
  } catch(e) {
    tbody.innerHTML = '<tr><td colspan="8" class="loading-row">Error loading data.</td></tr>';
  }
}

async function loadRecentPayroll() {
  try {
    const r = await fetch(`${API}/api/payroll`);
    const rows = (await r.json()).slice(0, 6);
    const tbody = document.getElementById('dashRecentBody');
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="loading-row">No payroll records yet.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(p => `
      <tr>
        <td>
          <div class="emp-cell">
            <div class="emp-avatar" style="background:${p.avatar_color};width:28px;height:28px;font-size:.68rem">${initials(p.emp_name)}</div>
            ${p.emp_name}
          </div>
        </td>
        <td style="color:var(--muted)">${MONTHS[p.pay_month].slice(0,3)} ${p.pay_year}</td>
        <td style="font-weight:600">${fmtINR(p.net_salary)}</td>
        <td><span class="badge badge-${p.status.toLowerCase()}">${p.status}</span></td>
      </tr>
    `).join('');
  } catch(e) {}
}

// ── Salary Slip ───────────────────────────
async function openSlip(payrollId) {
  const modal = document.getElementById('slipModal');
  const box   = document.getElementById('slipContent');
  box.innerHTML = '<div class="loading-state" style="padding:2rem">Loading slip…</div>';
  modal.classList.add('open');

  try {
    const r = await fetch(`${API}/api/payroll/${payrollId}`);
    const p = await r.json();
    box.innerHTML = buildSlip(p);
  } catch(e) {
    box.innerHTML = '<div class="loading-state" style="color:var(--red)">Failed to load slip.</div>';
  }
}

function buildSlip(p) {
  const earnings = [
    ['Basic Salary',      p.basic_salary],
    ['House Rent Allowance (HRA)', p.hra],
    ['Transport Allowance', p.transport],
    ['Bonus',             p.bonus],
    ['Other Allowances',  p.other_allowances],
  ].filter(r => r[1] > 0);

  const deductions = [
    ['Income Tax',        p.tax_deduction],
    ['Provident Fund (PF)', p.pf_deduction],
    ['Other Deductions',  p.other_deductions],
  ].filter(r => r[1] > 0);

  const maxRows = Math.max(earnings.length, deductions.length);
  let tableRows = '';
  for (let i = 0; i < maxRows; i++) {
    const e = earnings[i]    || ['', ''];
    const d = deductions[i]  || ['', ''];
    tableRows += `
      <tr>
        <td>${e[0]}</td>
        <td style="text-align:right;color:var(--green)">${e[1] ? fmtINR(e[1]) : ''}</td>
        <td style="padding-left:2rem">${d[0]}</td>
        <td style="text-align:right;color:var(--red)">${d[1] ? fmtINR(d[1]) : ''}</td>
      </tr>`;
  }

  return `
  <div class="salary-slip">
    <div class="slip-header">
      <div>
        <div class="slip-company">Acme Corp <span>Ltd.</span></div>
        <div class="slip-title">SALARY SLIP — CONFIDENTIAL</div>
      </div>
      <div class="slip-period">
        <strong>${MONTHS[p.pay_month]} ${p.pay_year}</strong>
        Pay Date: ${p.pay_date}
      </div>
    </div>

    <div class="slip-emp-info">
      <div><label>Employee Name</label>${p.emp_name}</div>
      <div><label>Employee ID</label>${p.emp_code}</div>
      <div><label>Designation</label>${p.position}</div>
      <div><label>Department</label>${p.department_name || '—'}</div>
      <div><label>Email</label>${p.email || '—'}</div>
      <div><label>Date of Joining</label>${p.join_date || '—'}</div>
    </div>

    <table class="slip-pay-table">
      <thead>
        <tr>
          <th colspan="2">Earnings</th>
          <th colspan="2">Deductions</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
        <tr class="total-row">
          <td>Total Earnings</td>
          <td style="text-align:right;color:var(--green)">${fmtINR(p.gross_salary)}</td>
          <td style="padding-left:2rem">Total Deductions</td>
          <td style="text-align:right;color:var(--red)">${fmtINR((p.tax_deduction||0)+(p.pf_deduction||0)+(p.other_deductions||0))}</td>
        </tr>
      </tbody>
    </table>

    <div class="slip-net-box">
      <div>
        <div class="label">Net Pay (Take Home)</div>
        <div style="font-size:.78rem;color:var(--muted);margin-top:.15rem">
          ${p.remarks ? 'Note: ' + p.remarks : 'Gross – All Deductions'}
        </div>
      </div>
      <div class="amount">${fmtINR(p.net_salary)}</div>
    </div>

    <div class="slip-footer">
      This is a system-generated salary slip and does not require a signature.<br/>
      Acme Corp Ltd. · payroll@acmecorp.in · Generated on ${new Date().toLocaleDateString('en-IN')}
    </div>
  </div>`;
}

function closeModal() {
  document.getElementById('slipModal').classList.remove('open');
}
function printSlip() { window.print(); }

// ── Helpers ───────────────────────────────
function fmtINR(n) {
  return '₹ ' + (parseFloat(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
function initials(name) {
  return name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();
}
function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}
function showMsg(el, text, type) {
  el.textContent = text;
  el.className = 'form-msg ' + type;
}