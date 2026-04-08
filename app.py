from flask_cors import CORS
import mysql.connector
from mysql.connector import Error
import os
from datetime import datetime, date
import json
from dotenv import load_dotenv  
from flask import Flask, request, jsonify, render_template, send_from_directory
load_dotenv()                  

app = Flask(__name__, static_folder='static', template_folder='templates')
CORS(app)

#  DB Config 
DB_CONFIG = {
    'host':     os.getenv('DB_HOST', 'localhost'),
    'user':     os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'payroll_db'),
    'port':     int(os.getenv('DB_PORT', 3306)),
}

def get_db():
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        return conn
    except Error as e:
        print(f"DB connection error: {e}")
        return None

from decimal import Decimal

def serialize(obj):
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Type {type(obj)} not serializable")

#  Pages 
@app.route('/')
def index():
    return render_template('index.html')

#  API: Employees 
@app.route('/api/employees', methods=['GET'])
def get_employees():
    conn = get_db()
    if not conn:
        return jsonify({'error': 'DB connection failed'}), 500
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT e.*, d.name AS department_name
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        ORDER BY e.name
    """)
    rows = cur.fetchall()
    cur.close(); conn.close()
    return json.dumps(rows, default=serialize), 200, {'Content-Type': 'application/json'}

@app.route('/api/employees/<int:emp_id>', methods=['GET'])
def get_employee(emp_id):
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT e.*, d.name AS department_name
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE e.id = %s
    """, (emp_id,))
    row = cur.fetchone()
    cur.close(); conn.close()
    if not row:
        return jsonify({'error': 'Employee not found'}), 404
    return json.dumps(row, default=serialize), 200, {'Content-Type': 'application/json'}

#  API: Payroll 
@app.route('/api/payroll', methods=['POST'])
def create_payroll():
    data = request.get_json()
    required = ['employee_id','pay_month','pay_year','pay_date','basic_salary']
    for f in required:
        if f not in data:
            return jsonify({'error': f'Missing field: {f}'}), 400

    hra             = float(data.get('hra', 0))
    transport       = float(data.get('transport', 0))
    bonus           = float(data.get('bonus', 0))
    other_allowances= float(data.get('other_allowances', 0))
    tax_ded         = float(data.get('tax_deduction', 0))
    pf_ded          = float(data.get('pf_deduction', 0))
    other_ded       = float(data.get('other_deductions', 0))
    basic           = float(data['basic_salary'])

    gross   = basic + hra + transport + bonus + other_allowances
    net     = gross - tax_ded - pf_ded - other_ded

    conn = get_db()
    cur = conn.cursor()
    # prevent duplicate pay for same month/year
    cur.execute("""
        SELECT id FROM payroll
        WHERE employee_id=%s AND pay_month=%s AND pay_year=%s
    """, (data['employee_id'], data['pay_month'], data['pay_year']))
    if cur.fetchone():
        cur.close(); conn.close()
        return jsonify({'error': 'Payroll already processed for this month'}), 409

    cur.execute("""
        INSERT INTO payroll
        (employee_id, pay_month, pay_year, pay_date,
         basic_salary, hra, transport, bonus, other_allowances,
         tax_deduction, pf_deduction, other_deductions,
         gross_salary, net_salary, status, remarks)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'Paid',%s)
    """, (
        data['employee_id'], data['pay_month'], data['pay_year'], data['pay_date'],
        basic, hra, transport, bonus, other_allowances,
        tax_ded, pf_ded, other_ded,
        round(gross,2), round(net,2),
        data.get('remarks','')
    ))
    payroll_id = cur.lastrowid
    conn.commit(); cur.close(); conn.close()
    return jsonify({'success': True, 'payroll_id': payroll_id}), 201

@app.route('/api/payroll', methods=['GET'])
def get_payrolls():
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    emp_id = request.args.get('employee_id')
    if emp_id:
        cur.execute("""
            SELECT p.*, e.name AS emp_name, e.emp_id AS emp_code,
                   e.position, e.role, e.avatar_color,
                   d.name AS department_name
            FROM payroll p
            JOIN employees e ON p.employee_id = e.id
            LEFT JOIN departments d ON e.department_id = d.id
            WHERE p.employee_id = %s
            ORDER BY p.pay_year DESC, p.pay_month DESC
        """, (emp_id,))
    else:
        cur.execute("""
            SELECT p.*, e.name AS emp_name, e.emp_id AS emp_code,
                   e.position, e.role, e.avatar_color,
                   d.name AS department_name
            FROM payroll p
            JOIN employees e ON p.employee_id = e.id
            LEFT JOIN departments d ON e.department_id = d.id
            ORDER BY p.pay_year DESC, p.pay_month DESC
        """)
    rows = cur.fetchall()
    cur.close(); conn.close()
    return json.dumps(rows, default=serialize), 200, {'Content-Type': 'application/json'}

@app.route('/api/payroll/<int:payroll_id>', methods=['GET'])
def get_payroll(payroll_id):
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT p.*, e.name AS emp_name, e.emp_id AS emp_code,
               e.email, e.phone, e.position, e.role, e.join_date, e.avatar_color,
               d.name AS department_name
        FROM payroll p
        JOIN employees e ON p.employee_id = e.id
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE p.id = %s
    """, (payroll_id,))
    row = cur.fetchone()
    cur.close(); conn.close()
    if not row:
        return jsonify({'error': 'Record not found'}), 404
    return json.dumps(row, default=serialize), 200, {'Content-Type': 'application/json'}

@app.route('/api/stats', methods=['GET'])
def stats():
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT COUNT(*) AS total_employees FROM employees")
    emp_count = cur.fetchone()['total_employees']
    cur.execute("SELECT COUNT(*) AS total_payrolls, IFNULL(SUM(net_salary),0) AS total_paid FROM payroll WHERE status='Paid'")
    pay_data = cur.fetchone()
    cur.execute("""
        SELECT IFNULL(SUM(net_salary),0) AS this_month
        FROM payroll
        WHERE pay_month=MONTH(CURDATE()) AND pay_year=YEAR(CURDATE())
    """)
    this_month = cur.fetchone()['this_month']
    cur.close(); conn.close()
    return jsonify({
        'total_employees': emp_count,
        'total_payrolls':  pay_data['total_payrolls'],
        'total_paid':      float(pay_data['total_paid']),
        'this_month':      float(this_month)
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)