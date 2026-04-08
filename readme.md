# 💰 PayRoll Pro — Employee Payroll Management System

A full-stack payroll system with Flask backend, MySQL database, and a sharp HTML/CSS/JS frontend.

---

## 📁 Project Structure

```
payroll/
├── app.py                  # Flask backend (all API routes)
├── requirements.txt        # Python dependencies
├── schema.sql              # MySQL DB schema + seed data
├── templates/
│   └── index.html          # Main HTML frontend
└── static/
    ├── style.css           # All styles
    └── main.js             # Frontend logic
```

---

## ⚙️ Setup Instructions

### 1. MySQL Setup

```bash
mysql -u root -p < schema.sql
```

This creates the `payroll_db` database with:
- 5 departments
- 8 pre-seeded employees with roles, positions, salaries

### 2. Python Setup

```bash
cd payroll
pip install -r requirements.txt
```

### 3. Configure DB credentials

Edit the `DB_CONFIG` in `app.py`:

```python
DB_CONFIG = {
    'host':     'localhost',
    'user':     'root',
    'password': 'your_password',   # ← change this
    'database': 'payroll_db',
    'port':     3306,
}
```

Or use environment variables:

```bash
export DB_PASSWORD=your_password
```

### 4. Run the app

```bash
python app.py
```

Open **http://localhost:5000** in your browser.

---

## 🚀 Features

| Feature | Description |
|---|---|
| **Dashboard** | Stats overview, recent payroll, quick pay shortcut |
| **Employee Directory** | All 8 employees with role, department, base salary cards |
| **Process Pay** | Full payroll form: earnings + deductions + live calculator |
| **Pay History** | Filter by employee / month / year |
| **Salary Slip** | Auto-generated printable slip on every pay |

---

## 🔌 API Endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/api/employees` | List all employees |
| GET | `/api/employees/:id` | Single employee |
| POST | `/api/payroll` | Create payroll entry |
| GET | `/api/payroll` | List all payroll (filter by employee_id) |
| GET | `/api/payroll/:id` | Single payroll + slip data |
| GET | `/api/stats` | Dashboard stats |

---

## 📌 Notes

- Auto-fills HRA (40% of basic) and PF (12% of basic) when an employee is selected
- Prevents duplicate pay for same employee + month + year
- Salary slip is printable via the browser print dialog