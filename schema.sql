-- PayRoll System Database Schema
CREATE DATABASE IF NOT EXISTS payroll_db;
USE payroll_db;

CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS employees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    emp_id VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    department_id INT,
    position VARCHAR(100),
    role ENUM('Manager', 'Senior', 'Junior', 'Intern', 'Director') NOT NULL,
    base_salary DECIMAL(10,2) NOT NULL,
    join_date DATE,
    avatar_color VARCHAR(10) DEFAULT '#4f46e5',
    FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS payroll (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    pay_month INT NOT NULL,
    pay_year INT NOT NULL,
    pay_date DATE NOT NULL,
    basic_salary DECIMAL(10,2) NOT NULL,
    hra DECIMAL(10,2) DEFAULT 0,
    transport DECIMAL(10,2) DEFAULT 0,
    bonus DECIMAL(10,2) DEFAULT 0,
    other_allowances DECIMAL(10,2) DEFAULT 0,
    tax_deduction DECIMAL(10,2) DEFAULT 0,
    pf_deduction DECIMAL(10,2) DEFAULT 0,
    other_deductions DECIMAL(10,2) DEFAULT 0,
    gross_salary DECIMAL(10,2),
    net_salary DECIMAL(10,2),
    status ENUM('Paid', 'Pending') DEFAULT 'Pending',
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id)
);

-- Seed Departments
INSERT INTO departments (name) VALUES
('Engineering'), ('Marketing'), ('Human Resources'), ('Finance'), ('Operations');

-- Seed Employees
INSERT INTO employees (emp_id, name, email, phone, department_id, position, role, base_salary, join_date, avatar_color) VALUES
('EMP001', 'Arjun Sharma',    'arjun@company.com',   '9876543210', 1, 'Senior Software Engineer',  'Senior',   95000, '2021-03-15', '#6366f1'),
('EMP002', 'Priya Mehta',     'priya@company.com',   '9876543211', 2, 'Marketing Manager',          'Manager',  85000, '2020-07-01', '#ec4899'),
('EMP003', 'Rohit Verma',     'rohit@company.com',   '9876543212', 1, 'Junior Developer',            'Junior',   45000, '2023-01-10', '#10b981'),
('EMP004', 'Sneha Iyer',      'sneha@company.com',   '9876543213', 3, 'HR Director',                 'Director', 110000,'2019-05-20', '#f59e0b'),
('EMP005', 'Karan Patel',     'karan@company.com',   '9876543214', 4, 'Finance Lead',                'Senior',   88000, '2022-09-05', '#3b82f6'),
('EMP006', 'Meera Nair',      'meera@company.com',   '9876543215', 1, 'Tech Lead',                   'Manager',  105000,'2020-11-12', '#8b5cf6'),
('EMP007', 'Vikram Singh',    'vikram@company.com',  '9876543216', 5, 'Operations Intern',           'Intern',   20000, '2024-02-01', '#14b8a6'),
('EMP008', 'Ananya Roy',      'ananya@company.com',  '9876543217', 2, 'Content Strategist',          'Junior',   52000, '2023-06-15', '#f97316');