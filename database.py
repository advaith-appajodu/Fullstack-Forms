# database file - handles all the database stuff using sqlite
# sqlite stores everything in a file, super simple

import sqlite3
import json
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash
from flask_login import UserMixin

# where the database file is
DATABASE = 'instance/forms.db'

# get a connection to the database
def get_db():
    conn = sqlite3.connect(DATABASE)
    # make it return rows as dicts instead of tuples (easier to use)
    conn.row_factory = sqlite3.Row
    return conn

# create all the tables when app starts
def init_db():
    conn = get_db()
    cursor = conn.cursor()
    
    # users table - stores all the user accounts
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # forms table - stores all the forms i create
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS forms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            creator_id INTEGER NOT NULL,
            date_created TEXT DEFAULT CURRENT_TIMESTAMP,
            is_active INTEGER DEFAULT 1,
            FOREIGN KEY (creator_id) REFERENCES users(id)
        )
    ''')
    
    # fields table - stores all the questions/fields in each form
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS fields (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            form_id INTEGER NOT NULL,
            field_type TEXT NOT NULL,
            label TEXT NOT NULL,
            required INTEGER DEFAULT 0,
            options TEXT,
            "order" INTEGER DEFAULT 0,
            conditional_logic TEXT,
            FOREIGN KEY (form_id) REFERENCES forms(id)
        )
    ''')
    
    # responses table - stores each time someone submits a form
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS responses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            form_id INTEGER NOT NULL,
            submission_date TEXT DEFAULT CURRENT_TIMESTAMP,
            ip_address TEXT,
            FOREIGN KEY (form_id) REFERENCES forms(id)
        )
    ''')
    
    # response_data table - stores the actual answers people gave
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS response_data (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            response_id INTEGER NOT NULL,
            field_id INTEGER NOT NULL,
            value TEXT NOT NULL,
            FOREIGN KEY (response_id) REFERENCES responses(id),
            FOREIGN KEY (field_id) REFERENCES fields(id)
        )
    ''')
    
    conn.commit()
    conn.close()

# User class - needed for flask-login to work
class User(UserMixin):
    def __init__(self, id, username, email, password_hash):
        self.id = id
        self.username = username
        self.email = email
        self.password_hash = password_hash
    
    def check_password(self, password):
        # check if password matches
        return check_password_hash(self.password_hash, password)
    
    @staticmethod
    def get(user_id):
        # get user by id
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM users WHERE id = ?', (user_id,))
        row = cursor.fetchone()
        conn.close()
        
        if row:
            return User(row['id'], row['username'], row['email'], row['password_hash'])
        return None
    
    @staticmethod
    def get_by_username(username):
        # get user by username
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM users WHERE username = ?', (username,))
        row = cursor.fetchone()
        conn.close()
        
        if row:
            return User(row['id'], row['username'], row['email'], row['password_hash'])
        return None
    
    @staticmethod
    def create(username, email, password):
        # create a new user
        password_hash = generate_password_hash(password)
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
            (username, email, password_hash)
        )
        user_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return User(user_id, username, email, password_hash)
    
    @staticmethod
    def username_exists(username):
        # check if username is already taken
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT id FROM users WHERE username = ?', (username,))
        result = cursor.fetchone()
        conn.close()
        return result is not None
    
    @staticmethod
    def email_exists(email):
        # check if email is already taken
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT id FROM users WHERE email = ?', (email,))
        result = cursor.fetchone()
        conn.close()
        return result is not None
