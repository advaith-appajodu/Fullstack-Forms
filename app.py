# my main app file - this is where all the pages and stuff happen

from flask import Flask, render_template, request, jsonify, redirect, url_for, send_file
from flask_login import LoginManager, login_user, logout_user, login_required, current_user
from database import get_db, init_db, User
from datetime import datetime
import json
import csv
import io

# make the flask app
app = Flask(__name__)
app.config['SECRET_KEY'] = 'your-secret-key-change-in-production'  # TODO: change this later

# setup login stuff
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

@login_manager.user_loader
def load_user(user_id):
    return User.get(int(user_id))

# home page - just redirects to login or dashboard
@app.route('/')
def index():
    if current_user.is_authenticated:
        return redirect(url_for('dashboard'))
    return redirect(url_for('login'))

# login page
@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        # check if user exists and password is right
        user = User.get_by_username(username)
        if user and user.check_password(password):
            login_user(user)
            return jsonify({'success': True, 'redirect': url_for('dashboard')})
        return jsonify({'success': False, 'error': 'Invalid credentials'}), 401
    
    return render_template('login.html')

# register new user
@app.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    
    # check if username already taken
    if User.username_exists(username):
        return jsonify({'success': False, 'error': 'Username already exists'}), 400
    
    # check if email already taken
    if User.email_exists(email):
        return jsonify({'success': False, 'error': 'Email already exists'}), 400
    
    # create the user and log them in
    user = User.create(username, email, password)
    login_user(user)
    return jsonify({'success': True, 'redirect': url_for('dashboard')})

# logout
@app.route('/logout')
@login_required
def logout():
    logout_user()
    return redirect(url_for('login'))

# dashboard - shows all my forms
@app.route('/dashboard')
@login_required
def dashboard():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM forms WHERE creator_id = ? ORDER BY date_created DESC', (current_user.id,))
    rows = cursor.fetchall()
    
    forms = []
    for row in rows:
        cursor.execute('SELECT COUNT(*) as count FROM responses WHERE form_id = ?', (row['id'],))
        response_count = cursor.fetchone()['count']
        
        forms.append({
            'id': row['id'],
            'name': row['name'],
            'description': row['description'],
            'date_created': datetime.fromisoformat(row['date_created']) if row['date_created'] else datetime.now(),
            'is_active': bool(row['is_active']),
            'response_count': response_count
        })
    
    conn.close()
    return render_template('dashboard.html', forms=forms)

# form builder page - where i create/edit forms
@app.route('/builder')
@login_required
def builder():
    form_id = request.args.get('id')
    form = None
    
    # if editing, get the form from database
    if form_id:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM forms WHERE id = ? AND creator_id = ?', (form_id, current_user.id))
        row = cursor.fetchone()
        conn.close()
        
        if row:
            form = {'id': row['id'], 'name': row['name'], 'description': row['description']}
    
    return render_template('builder.html', form=form)

# save form - works for both creating new and updating existing
@app.route('/api/save-form', methods=['POST'])
@login_required
def save_form():
    if not current_user.is_authenticated:
        return jsonify({'success': False, 'error': 'Not logged in'}), 401
    
    data = request.get_json()
    form_id = data.get('form_id')
    
    conn = get_db()
    cursor = conn.cursor()
    
    # if form_id exists, we're updating. otherwise creating new
    if form_id:
        cursor.execute('SELECT id FROM forms WHERE id = ? AND creator_id = ?', (form_id, current_user.id))
        if not cursor.fetchone():
            conn.close()
            return jsonify({'success': False, 'error': 'Form not found'}), 404
        
        # update the form
        cursor.execute('UPDATE forms SET name = ?, description = ? WHERE id = ?', 
                      (data.get('name', ''), data.get('description', ''), form_id))
        cursor.execute('DELETE FROM fields WHERE form_id = ?', (form_id,))
    else:
        # create new form
        cursor.execute('INSERT INTO forms (name, description, creator_id) VALUES (?, ?, ?)',
                      (data.get('name', 'Untitled Form'), data.get('description', ''), current_user.id))
        form_id = cursor.lastrowid
    
    # add all the fields
    fields = data.get('fields', [])
    for idx, field_data in enumerate(fields):
        if not field_data.get('type') or not field_data.get('label'):
            continue
        
        options_json = json.dumps(field_data.get('options', [])) if field_data.get('options') else None
        cursor.execute('''INSERT INTO fields (form_id, field_type, label, required, options, "order") 
                         VALUES (?, ?, ?, ?, ?, ?)''',
                      (form_id, field_data.get('type'), field_data.get('label', ''),
                       1 if field_data.get('required', False) else 0, options_json, idx))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'form_id': form_id, 'redirect': url_for('dashboard')})

# form actions - delete or toggle active/inactive
@app.route('/api/form-action', methods=['POST'])
@login_required
def form_action():
    if not current_user.is_authenticated:
        return jsonify({'success': False, 'error': 'Not logged in'}), 401
    
    data = request.get_json()
    form_id = data.get('form_id')
    action = data.get('action')  # either 'delete' or 'toggle'
    
    conn = get_db()
    cursor = conn.cursor()
    
    # make sure form exists and i own it
    cursor.execute('SELECT id, is_active FROM forms WHERE id = ? AND creator_id = ?', (form_id, current_user.id))
    form_row = cursor.fetchone()
    
    if not form_row:
        conn.close()
        return jsonify({'success': False, 'error': 'Form not found'}), 404
    
    if action == 'delete':
        # delete everything related to this form
        cursor.execute('DELETE FROM response_data WHERE response_id IN (SELECT id FROM responses WHERE form_id = ?)', (form_id,))
        cursor.execute('DELETE FROM responses WHERE form_id = ?', (form_id,))
        cursor.execute('DELETE FROM fields WHERE form_id = ?', (form_id,))
        cursor.execute('DELETE FROM forms WHERE id = ?', (form_id,))
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': 'Form deleted'})
    
    elif action == 'toggle':
        # flip active/inactive
        new_status = 0 if form_row['is_active'] else 1
        cursor.execute('UPDATE forms SET is_active = ? WHERE id = ?', (new_status, form_id))
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'is_active': bool(new_status)})
    
    conn.close()
    return jsonify({'success': False, 'error': 'Invalid action'}), 400

# get form data - used when displaying form for submission
@app.route('/api/forms/<int:form_id>', methods=['GET'])
def get_form(form_id):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM forms WHERE id = ?', (form_id,))
    form_row = cursor.fetchone()
    
    if not form_row:
        conn.close()
        return jsonify({'error': 'Form not found'}), 404
    
    if not form_row['is_active']:
        conn.close()
        return jsonify({'error': 'Form is not active'}), 404
    
    cursor.execute('SELECT * FROM fields WHERE form_id = ? ORDER BY "order"', (form_id,))
    field_rows = cursor.fetchall()
    conn.close()
    
    fields_data = []
    for field_row in field_rows:
        fields_data.append({
            'id': field_row['id'],
            'type': field_row['field_type'],
            'label': field_row['label'],
            'required': bool(field_row['required']),
            'options': json.loads(field_row['options']) if field_row['options'] else None,
            'order': field_row['order']
        })
    
    return jsonify({
        'id': form_row['id'],
        'name': form_row['name'],
        'description': form_row['description'],
        'fields': fields_data
    })

# form submission page - where people fill out the form
@app.route('/form/<int:form_id>')
def view_form(form_id):
    return render_template('form.html', form_id=form_id)

# submit form response - saves what someone filled out
@app.route('/api/submit', methods=['POST'])
def submit_form():
    data = request.get_json()
    form_id = data.get('form_id')
    responses = data.get('responses', {})
    
    conn = get_db()
    cursor = conn.cursor()
    
    # check if form exists and is active
    cursor.execute('SELECT * FROM forms WHERE id = ?', (form_id,))
    form_row = cursor.fetchone()
    
    if not form_row or not form_row['is_active']:
        conn.close()
        return jsonify({'error': 'Form is not active'}), 400
    
    cursor.execute('SELECT * FROM fields WHERE form_id = ?', (form_id,))
    field_rows = cursor.fetchall()
    
    # make sure all required fields are filled
    for field_row in field_rows:
        if field_row['required']:
            field_id_str = str(field_row['id'])
            if field_id_str not in responses or not responses[field_id_str]:
                conn.close()
                return jsonify({'error': f'Field "{field_row["label"]}" is required'}), 400
    
    # save the response
    submission_date = datetime.now().isoformat()
    cursor.execute('INSERT INTO responses (form_id, ip_address, submission_date) VALUES (?, ?, ?)', 
                   (form_id, request.remote_addr, submission_date))
    response_id = cursor.lastrowid
    
    # save each answer
    for field_id_str, value in responses.items():
        field_id = int(field_id_str)
        field_exists = any(f['id'] == field_id for f in field_rows)
        if not field_exists:
            continue
        
        # handle checkboxes (they come as arrays)
        if isinstance(value, list):
            value_str = json.dumps(value) if value else ''
        else:
            value_str = str(value) if value else ''
        
        if value_str:
            cursor.execute('INSERT INTO response_data (response_id, field_id, value) VALUES (?, ?, ?)',
                          (response_id, field_id, value_str))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'Form submitted successfully'})

# get all responses for a form
@app.route('/api/responses/<int:form_id>')
@login_required
def get_responses(form_id):
    if not current_user.is_authenticated:
        return jsonify({'error': 'Not logged in'}), 401
    
    conn = get_db()
    cursor = conn.cursor()
    
    # make sure i own this form
    cursor.execute('SELECT id FROM forms WHERE id = ? AND creator_id = ?', (form_id, current_user.id))
    if not cursor.fetchone():
        conn.close()
        return jsonify({'error': 'Form not found'}), 404
    
    cursor.execute('SELECT * FROM responses WHERE form_id = ? ORDER BY submission_date DESC', (form_id,))
    response_rows = cursor.fetchall()
    
    cursor.execute('SELECT * FROM fields WHERE form_id = ?', (form_id,))
    field_rows = cursor.fetchall()
    field_dict = {f['id']: f for f in field_rows}
    
    result = []
    for response_row in response_rows:
        response_dict = {
            'id': response_row['id'],
            'submission_date': response_row['submission_date'],
            'data': {}
        }
        
        # get all the answers for this response
        cursor.execute('SELECT * FROM response_data WHERE response_id = ?', (response_row['id'],))
        data_rows = cursor.fetchall()
        
        for data_row in data_rows:
            field_id = data_row['field_id']
            if field_id in field_dict:
                field_label = field_dict[field_id]['label']
                value = data_row['value']
                
                # try to parse json (for checkboxes)
                try:
                    parsed_value = json.loads(value)
                    if isinstance(parsed_value, list):
                        response_dict['data'][field_label] = ', '.join(parsed_value)
                    else:
                        response_dict['data'][field_label] = str(parsed_value)
                except:
                    response_dict['data'][field_label] = value
        
        result.append(response_dict)
    
    conn.close()
    return jsonify(result)

# export responses as csv file
@app.route('/api/export/<int:form_id>')
@login_required
def export_responses(form_id):
    if not current_user.is_authenticated:
        return jsonify({'error': 'Not logged in'}), 401
    
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM forms WHERE id = ? AND creator_id = ?', (form_id, current_user.id))
    form_row = cursor.fetchone()
    if not form_row:
        conn.close()
        return jsonify({'error': 'Form not found'}), 404
    
    cursor.execute('SELECT * FROM fields WHERE form_id = ? ORDER BY "order"', (form_id,))
    field_rows = cursor.fetchall()
    
    cursor.execute('SELECT * FROM responses WHERE form_id = ? ORDER BY submission_date DESC', (form_id,))
    response_rows = cursor.fetchall()
    
    # create csv file
    output = io.StringIO()
    writer = csv.writer(output)
    
    # write header row
    headers = ['Submission Date'] + [field['label'] for field in field_rows]
    writer.writerow(headers)
    
    # write each response as a row
    for response_row in response_rows:
        row = [response_row['submission_date']]
        
        for field_row in field_rows:
            cursor.execute('SELECT value FROM response_data WHERE response_id = ? AND field_id = ?',
                          (response_row['id'], field_row['id']))
            data_row = cursor.fetchone()
            
            if data_row:
                try:
                    value = json.loads(data_row['value'])
                    if isinstance(value, list):
                        row.append(', '.join(value))
                    else:
                        row.append(str(value))
                except:
                    row.append(data_row['value'])
            else:
                row.append('')
        
        writer.writerow(row)
    
    conn.close()
    
    # send file for download
    output.seek(0)
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8')),
        mimetype='text/csv',
        as_attachment=True,
        download_name=f'{form_row["name"]}_responses.csv'
    )

# responses page - shows all submissions
@app.route('/responses/<int:form_id>')
@login_required
def view_responses(form_id):
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM forms WHERE id = ? AND creator_id = ?', (form_id, current_user.id))
    form_row = cursor.fetchone()
    conn.close()
    
    if not form_row:
        return redirect(url_for('dashboard'))
    
    form = {'id': form_row['id'], 'name': form_row['name']}
    return render_template('responses.html', form=form)

# start the app
if __name__ == '__main__':
    init_db()
    if not User.username_exists('admin'):
        User.create('admin', 'admin@example.com', 'admin123')
    app.run(debug=True, port=5000)
