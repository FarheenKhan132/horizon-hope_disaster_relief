from flask import Flask, render_template, request, redirect, session, url_for, flash
import mysql.connector
from mysql.connector import Error
from werkzeug.security import generate_password_hash, check_password_hash
import re
from flask import jsonify
from flask import jsonify, request
from datetime import datetime
from contextlib import contextmanager
import json
import secrets
import smtplib
from email.mime.text import MIMEText


app = Flask(__name__)
app.secret_key = 'your_secret_key_here'  # Change this to something secure

# MySQL configuration

# MySQL configuration
@contextmanager
def get_db_connection():
    connection = None
    try:
        connection = mysql.connector.connect(
            host="localhost",
            user="root",
            password="farheen2004",
            database="horizonhope"
        )
        yield connection
    except mysql.connector.Error as e:
        raise
    finally:
        if connection and connection.is_connected():
            connection.close()

@contextmanager
def get_cursor(connection):
    cursor = None
    try:
        cursor = connection.cursor(dictionary=True)
        yield cursor
    except mysql.connector.Error as e:
        raise
    finally:
        if cursor:
            cursor.close()

#index route
@app.route('/')
def home():
    return render_template('index.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        name = request.form['full-name']
        email = request.form['email'].strip().lower()
        password = request.form['reg-password']
        confirm_password = request.form['reg-confirm-password']
        role = request.form['user-type']
        address = request.form['address']

        # Check: passwords match
        if password != confirm_password:
            flash("Passwords do not match!", "error")
            return redirect('/register')

        # Check: name contains only letters
        if not name.replace(" ", "").isalpha():
            flash("Name must contain only letters (no numbers or symbols).", "error")
            return redirect('/register')

        # Check: password strength
        if len(password) < 8:
            flash("Password must be at least 8 characters long.", "error")
            return redirect('/register')

        if not re.search(r"[A-Z]", password):
            flash("Password must contain at least one uppercase letter.", "error")
            return redirect('/register')

        if not re.search(r"[a-z]", password):
            flash("Password must contain at least one lowercase letter.", "error")
            return redirect('/register')

        if not re.search(r"[0-9]", password):
            flash("Password must contain at least one digit.", "error")
            return redirect('/register')

        if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
            flash("Password must contain at least one special character.", "error")
            return redirect('/register')

        try:
            # Check for existing email
            with get_db_connection() as connection:
                with get_cursor(connection) as cursor:
                    cursor.execute("SELECT * FROM user WHERE email = %s", (email,))
                    existing_user = cursor.fetchone()
                    if existing_user:
                        flash("Email already registered. Please use a different one or log in.", "error")
                        return redirect('/register')

                    hashed_pw = password

                    # Insert into DB
                    cursor.execute("""
                        INSERT INTO user (name, email, password, role, address)
                        VALUES (%s, %s, %s, %s, %s)
                    """, (name, email, hashed_pw, role, address))
                    connection.commit()

                    cursor.execute("SELECT U_id FROM user WHERE email = %s", (email,))
                    user = cursor.fetchone()

                    # Start session
                    session['U_id'] = user['U_id']
                    session['email'] = email
                    session['name'] = name
                    session['role'] = role
                    session['address'] = address
                    flash("Registration successful!", "success")

                    # Redirect to role-specific dashboard
                    if role == 'victim':
                        return redirect(url_for('victim_dashboard'))
                    elif role == 'volunteer':
                        return redirect(url_for('volunteer_dashboard'))
                    elif role == 'donor':
                        return redirect(url_for('donor_dashboard'))
                    elif role == 'admin':
                        return redirect(url_for('admin_dashboard'))
                    else:
                        return redirect('/login')

        except mysql.connector.Error as err:
            connection.rollback()
            print(f"Database Error: {err}")
            flash("Something went wrong during registration. Please try again.", "error")
            return redirect('/register')

    return render_template('register.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form['email'].strip().lower()
        password = request.form['password']
        role = request.form['user-type']
        
        print(f"Login attempt - Email: {email}, Role: {role}")
        
        if not email or not role:
            flash("Please fill in all fields.", "error")
            return redirect('/login')
        
        try:
            with get_db_connection() as connection:
                with get_cursor(connection) as cursor:
                    if role == 'admin':
                         # Regular user login
                        print("Trying login for email:", email)
                        cursor.execute("SELECT email FROM user")
                        print("All emails in DB:", [row['email'] for row in cursor.fetchall()])
                        cursor.execute("SELECT A_id, name, email, password FROM admin WHERE email = %s", (email,))
                        admin = cursor.fetchone()
                        
                        if admin:
                            if admin['password'] == password:  # Direct comparison since password is not hashed in admin table
                                session['A_id'] = admin['A_id']
                                session['email'] = admin['email']
                                session['name'] = admin['name']
                                session['role'] = 'admin'
                                print("Session after login:", dict(session))
                                flash("Admin login successful!", "success")
                                return redirect(url_for('admin_dashboard'))
                            else:
                                flash("Incorrect password. Please try again.", "error")
                        else:
                            flash("No admin account found with that email.", "error")
                        return redirect('/login')

                    # Regular user login
                    cursor.execute("SELECT U_id, email, name, password, role, address FROM user WHERE email = %s", (email,))
                    user = cursor.fetchone()

                    if user:
                        if user['role'] != role:
                            flash(f"You have selected the wrong role. This email is registered as a {user['role']}.", "error")
                            return redirect('/login')

                        if check_password_hash(user['password'], password):
                            session['U_id'] = user['U_id']
                            session['email'] = user['email']
                            session['name'] = user['name']
                            session['role'] = user['role']
                            session['address'] = user['address']
                            flash("Login successful!", "success")
                            
                            if role == 'victim':
                                return redirect(url_for('victim_dashboard'))
                            elif role == 'volunteer':
                                return redirect(url_for('volunteer_dashboard'))
                            elif role == 'donor':
                                return redirect(url_for('donor_dashboard'))
                        else:
                            flash("Incorrect password. Please try again.", "error")
                    else:
                        flash("No account found with that email.", "error")
        except Exception as e:
            print(f"Login error: {e}")
            flash("Error during login.", "error")
        
        return redirect('/login')
    
    return render_template('login.html')

@app.route('/session_check')
def session_check():
    return jsonify(dict(session))


@app.route('/logout') 
def logout():
    session.clear()
    flash("Logged out successfully.", "info")
    return redirect('/login')

@app.route('/forgot-password')
def forgot_password():
    return render_template('forgotpwd.html')


@app.route('/submit_request', methods=['POST'])
def submit_request():
    if 'U_id' not in session:
        return jsonify({"success": False, "message": "User not logged in"}), 401

    try:
        data = request.get_json()  # Get JSON data from the frontend
        request_type = data['type']
        request_details = data['des']
        location = data['loc']
        urgency = data['urgency']
        user_id = session.get('U_id')  

        # Insert into database
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    INSERT INTO helprequests (U_id, type, des, loc, urgency, status)
                    VALUES (%s, %s, %s, %s, %s, 'pending')
                """, (user_id, request_type, request_details, location, urgency))   
                connection.commit()

        return jsonify({'success': True})
    except Exception as e:
        print("Error in /submit_request:", e)
        return jsonify({"success": False, "message": "Error submitting request"}), 500   
     
@app.route('/get_notifications', methods=['GET'])
def get_notifications():
    print("Session contents:", dict(session))
    try:
        user_id = session.get('U_id')
        if not user_id:
            return jsonify({'error': 'Not logged in'}), 401

        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT msg, time FROM notifications
                    WHERE U_id = %s AND status = 'unread'           
                """, (user_id,))
                notifications = cursor.fetchall()

        notifications_list = []
        for row in notifications:
            notifications_list.append({
                "msg": row['msg'],  # msg
                "time": row['time'].strftime('%Y-%m-%d %H:%M'),  # formatted time
            })


        return jsonify(notifications_list)
    except Exception as e:
        print(f"Error in /get_notifications: {e}")
        return jsonify({"error": "Failed to retrieve notifications"}), 500


@app.route('/admin/notifications')
def fetch_notifications():
    if 'A_id' not in session:
        return jsonify({'error': 'Admin not logged in'}), 401

    admin_id = session['A_id']

    with get_db_connection() as connection:
        with get_cursor(connection) as cursor:
            # Assuming admin notifications are also stored with U_id = admin_id
            cursor.execute("SELECT * FROM notifications WHERE U_id = %s ORDER BY time DESC", (admin_id,))
            notifications = cursor.fetchall()

    unread_exists = any(n['status'] == 'unread' for n in notifications)

    return jsonify({
        "notifications": notifications,
        "has_unread": unread_exists
    })

@app.route('/get_requests')
def get_requests():
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT hr.R_id, hr.type, hr.time, hr.status, hr.urgency, hr.loc, hr.des, u.name as submitted_by,
                           a2.name as assigned_to_name, a.status as approval_status
                    FROM helprequests hr
                    JOIN user u ON hr.U_id = u.U_id
                    LEFT JOIN assignment a ON hr.R_id = a.R_id
                    LEFT JOIN user a2 ON a.U_id = a2.U_id
                    WHERE hr.U_id = %s
                    ORDER BY hr.time DESC
                """, (session['U_id'],))
                rows = cursor.fetchall()

        request_list = []
        for row in rows:
            request_list.append({
                'id': row['R_id'],
                'type': row['type'],
                'time': row['time'].strftime('%Y-%m-%d %H:%M:%S'),
                'status': row['status'],
                'assigned_to': row['assigned_to_name'] if row['assigned_to_name'] else 'Not Assigned',
                'urgency': row['urgency'],
                'loc': row['loc'],
                'details': row['des'],
                'submitted_by': row['submitted_by'],
                'approval_status': row['approval_status'] if row['approval_status'] else 'Pending'
            })

        return jsonify(request_list)
    except Exception as e:
        print("Error in /get_requests:", e)
        return jsonify({"error": "Error fetching requests"}), 500
        
@app.route('/admindb')
def admin_dashboard():
    print("Session data:", dict(session)) 
    if 'A_id' not in session or session['role'] != 'admin':
        flash("Unauthorized access", "error")
        return redirect('/login')
    
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Get total help requests count
                cursor.execute("SELECT COUNT(*) as count FROM helprequests")
                total_requests = cursor.fetchone()['count']
                print(f"Total requests: {total_requests}")

                # Get assigned requests count
                cursor.execute("""
                    SELECT COUNT(DISTINCT hr.R_id) as count 
                    FROM helprequests hr
                    INNER JOIN assignment a ON hr.R_id = a.R_id
                """)
                assigned_requests = cursor.fetchone()['count']
                print(f"Assigned requests: {assigned_requests}")

                # Get unassigned requests count
                cursor.execute("""
                    SELECT COUNT(*) as count 
                    FROM helprequests hr
                    LEFT JOIN assignment a ON hr.R_id = a.R_id
                    WHERE a.R_id IS NULL
                """)
                unassigned_requests = cursor.fetchone()['count']
                print(f"Unassigned requests: {unassigned_requests}")

                # Get pending requests count
                cursor.execute("SELECT COUNT(*) as count FROM helprequests WHERE status = 'pending'")
                pending_approvals = cursor.fetchone()['count']
                print(f"Pending approvals: {pending_approvals}")

                # Get all users data
                cursor.execute("""
                    SELECT U_id, name, email, role, 
                           'active' as status
                    FROM user
                    ORDER BY name
                """)
                users = cursor.fetchall()

                # Convert to list of dictionaries
                users_list = []
                for user in users:
                    users_list.append({
                        'U_id': user['U_id'],
                        'name': user['name'],
                        'email': user['email'],
                        'role': user['role'],
                        'status': user['status']
                    })

                # Get all requests with details
                cursor.execute("""
                    SELECT DISTINCT 
                        hr.R_id, 
                        hr.type, 
                        hr.time, 
                        CASE 
                            WHEN hr.status = 'completed' THEN 'completed'
                            WHEN a.status = 'in-progress' THEN 'in-progress'
                            WHEN hr.status = 'approved' OR a.status = 'approved' THEN 'approved'
                            WHEN a.U_id IS NOT NULL THEN 'assigned'
                            ELSE 'pending'
                        END as status,
                        hr.A_id,
                        hr.urgency, 
                        hr.loc, 
                        hr.des, 
                        u.name as requester_name,
                        CASE 
                            WHEN a.U_id IS NOT NULL THEN u2.name
                            ELSE 'Not Assigned'
                        END as assignee_name
                    FROM helprequests hr
                    LEFT JOIN user u ON hr.U_id = u.U_id
                    LEFT JOIN (
                            SELECT a1.*
                            FROM assignment a1
                            INNER JOIN (
                                SELECT R_id, MAX(Ass_id) as max_ass_id
                                FROM assignment
                                GROUP BY R_id
                            ) a2 ON a1.R_id = a2.R_id AND a1.Ass_id = a2.max_ass_id
                        ) a ON hr.R_id = a.R_id
                        LEFT JOIN user u2 ON a.U_id = u2.U_id
                        ORDER BY hr.time DESC               
                             """)
                rows = cursor.fetchall()

                requests = []
                for row in rows:
                    requests.append({
                        'id': row['R_id'],
                        'type': row['type'],
                        'time': row['time'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': row['status'],
                        'assigned_to': row['assignee_name'],
                        'urgency': row['urgency'],
                        'location': row['loc'],
                        'description': row['des'],
                        'submitted_by': row['requester_name'] or "Unknown",
                        'createdAt': row['time'].strftime('%Y-%m-%d %H:%M:%S')      
                    })
                    
                # ADD THIS BLOCK
                completed_requests = [r for r in requests if r['status'] == 'completed']
                active_requests = [r for r in requests if r['status'] != 'completed']
                rejected_requests = [r for r in requests if r['status'] == 'rejected']
                # Get recent notifications related to donors
                cursor.execute("""
                    SELECT n.*, u.name as user_name, u.role as user_role
                    FROM notifications n
                    LEFT JOIN user u ON n.U_id = u.U_id
                    WHERE n.U_id IS NULL OR u.role IN ('donor', 'volunteer', 'victim')
                    ORDER BY n.time DESC
                    LIMIT 20
                """)
                notifications = cursor.fetchall()
                
                # Format notifications
                notifications_list = []
                for notification in notifications:
                    notifications_list.append({
                        'id': notification['N_id'],
                        'message': notification['msg'],
                        'time': notification['time'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': notification['status'],
                        'user_name': notification['user_name'],
                        'user_role': notification['user_role']
                    })

                return render_template('admindb.html', 
                    total_requests=total_requests,
                    assigned_requests=assigned_requests,
                    unassigned_requests=unassigned_requests,
                    pending_approvals=pending_approvals,
                    requests=active_requests,  # Only active requests
                    completed_requests=completed_requests,  # Add this line
                    rejected_requests=rejected_requests, 
                    users=users_list,
                    notifications=notifications_list
                )
    except Exception as e:
        print("Error in admin_dashboard:", str(e))
        flash("Error loading dashboard data", "error")
        return redirect('/login')

@app.route('/debug')
def debug():
    return jsonify(dict(session))

@app.route('/favicon.ico')
def favicon():
    return '', 204  # No Content


@app.route('/dashboard')
def dashboard():
    if 'U_id' not in session:
        flash("Please log in to access the dashboard.", "error")
        return redirect('/login')
    
    user_id = session['U_id']

    # Query to fetch requests for the logged-in user
    with get_db_connection() as connection:
        with get_cursor(connection) as cursor:
            cursor.execute("""
                SELECT R_id, type, time, status, A_id, urgency, loc
                FROM helprequests
                WHERE U_id = %s
                ORDER BY time DESC
            """, (user_id,))

            requests = cursor.fetchall()

    # Prepare a list of requests for rendering in the template
    request_list = []
    for row in requests:
        request_list.append({
            'id': row['R_id'],
            'type': row['type'],
            'time': row['time'],  # Assuming this is a datetime object
            'status': row['status'],
            'assigned_to': row['A_id'] if row['A_id'] else 'Not Assigned',
            'urgency': row['urgency'],
            'loc': row['loc'],
        })

    return render_template('dashboard.html', requests=request_list)

@app.route('/debug_login', methods=['POST'])
def debug_login():
    print("Form data received:")
    print(f"Email: {request.form.get('email')}")
    print(f"Password: {request.form.get('password')}")
    print(f"Role: {request.form.get('user-type')}")
    return "Check your console for form data"

@app.route('/admin/get_users_by_role')
def get_users_by_role():
    role = request.args.get('role')
    if not role:
        return jsonify({'error': 'Role not provided'}), 400

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("SELECT U_id, name, email, role FROM user WHERE role = %s", (role,))
                users = cursor.fetchall()
                return jsonify(users)
    except Exception as e:
        print("Error fetching users by role:", e)
        return jsonify({'error': 'Database error', 'message': str(e)}), 500

@app.route('/admin/assign_request', methods=['POST'])
def admin_assign_request():
    print("\n=== Starting Assignment Request ===")
    if 'A_id' not in session:
        print("Admin not logged in")
        return jsonify({'success': False, 'message': 'Admin not logged in'}), 401

    try:
        data = request.get_json()
        print("Received data:", data)
        print("Session data:", dict(session))
        
        if not data:
            print("No data provided")
            return jsonify({'success': False, 'message': 'No data provided'}), 400

        # Validate required fields
        required_fields = ['request_id', 'user_id', 'role', 'due_date']
        missing_fields = [field for field in required_fields if not data.get(field)]
        if missing_fields:
            print(f"Missing fields: {missing_fields}")
            return jsonify({
                'success': False, 
                'message': f'Missing required fields: {", ".join(missing_fields)}'
            }), 400

        request_id = data['request_id']
        user_id = data['user_id']
        role = data['role']
        due_date = data['due_date']
        notes = data.get('notes', '')

        print(f"Processing assignment: Request ID: {request_id}, User ID: {user_id}, Role: {role}, Due Date: {due_date}")

        # Validate role
        if role not in ['volunteer', 'donor', 'emergency-contact']:
            print(f"Invalid role: {role}")
            return jsonify({
                'success': False,
                'message': 'Invalid role. Must be "volunteer", "donor", or "emergency-contact"'
            }), 400
        # Validate due date format
        try:
            datetime.strptime(due_date, '%Y-%m-%d')
        except ValueError as e:
            print(f"Due date validation error: {str(e)}")
            return jsonify({
                'success': False,
                'message': 'Invalid due date format. Expected YYYY-MM-DD'
            }), 400

            

        connection = None
        try:
            print("Establishing database connection...")
            connection = mysql.connector.connect(
                host="localhost",
                user="root",
                password="farheen2004",
                database="horizonhope"
            )
            cursor = connection.cursor(dictionary=True)
            
            # 1. Check if request exists
            print(f"Checking if request {request_id} exists...")
            cursor.execute("SELECT 1 FROM helprequests WHERE R_id = %s", (request_id,))
            if not cursor.fetchone():
                print(f"Request {request_id} not found")
                return jsonify({'success': False, 'message': 'Request not found'}), 404

            # --- Emergency Contact Assignment Block ---
            if role == 'emergency-contact':
                # Check if emergency contact exists
                cursor.execute("SELECT 1 FROM emergencycontact WHERE U_id = %s", (user_id,))
                if not cursor.fetchone():
                    print(f"Emergency contact {user_id} not found")
                    return jsonify({'success': False, 'message': 'Emergency contact not found'}), 404

                # Update help request status
                cursor.execute("""
                    UPDATE helprequests 
                    SET status = 'assigned', A_id = %s 
                    WHERE R_id = %s
                """, (session['A_id'], request_id))

                # Insert into assignment table (store C_id in U_id field)
                cursor.execute("""
                    INSERT INTO assignment (R_id, U_id, A_id, role, status, notes, due_date)
                    VALUES (%s, %s, %s, %s, 'assigned', %s, %s)
                """, (request_id, user_id, session['A_id'], role, notes, due_date))

                connection.commit()
                print("Assignment to emergency contact created successfully")
                return jsonify({
                    'success': True,
                    'message': 'Assignment to emergency contact created'
                })
            # --- End Emergency Contact Block ---

            # 2. Check if user exists (for volunteer/donor)
            print(f"Checking if user {user_id} exists...")
            cursor.execute("SELECT 1 FROM user WHERE U_id = %s", (user_id,))
            if not cursor.fetchone():
                print(f"User {user_id} not found")
                return jsonify({'success': False, 'message': 'User not found'}), 404
            # 3. Check for existing assignment
            print("Checking for existing assignment...")
            cursor.execute("SELECT 1 FROM assignment WHERE R_id = %s AND U_id = %s", 
                          (request_id, user_id))
            if cursor.fetchone():
                print(f"Assignment already exists for request {request_id} and user {user_id}")
                return jsonify({'success': False, 'message': 'Assignment already exists'})

            # 4. Get request details for notification
            print("Getting request details...")
            cursor.execute("""
                SELECT hr.type, hr.loc, hr.urgency, u.name AS requester_name 
                FROM helprequests hr
                JOIN user u ON hr.U_id = u.U_id
                WHERE hr.R_id = %s
            """, (request_id,))
            request_details = cursor.fetchone()

            if not request_details:
                print(f"Request details not found for request {request_id}")
                return jsonify({'success': False, 'message': 'Request not found'})

            print("Creating assignment record...")
            # 5. Update help request status
            cursor.execute("""
                UPDATE helprequests 
                SET status = 'assigned', A_id = %s 
                WHERE R_id = %s
            """, (session['A_id'], request_id))

            # 6. Create assignment record
            cursor.execute("""
                INSERT INTO assignment (R_id, U_id, A_id, role, status, notes, due_date)
                VALUES (%s, %s, %s, %s, 'assigned', %s, %s)
            """, (request_id, user_id, session['A_id'], role, notes, due_date))

            # 7. Create notification
            notification_msg = f"""
            You've been assigned to help with:
            - Request: {request_details['type']}
            - Location: {request_details['loc']}
            - Urgency: {request_details['urgency']}
            - Due by: {due_date}
            - Notes: {notes or 'None provided'}
            """.strip()

            cursor.execute("""
                INSERT INTO notifications (U_id, R_id, msg, status)
                VALUES (%s, %s, %s, 'unread')
            """, (user_id, request_id, notification_msg))

            connection.commit()
            print("Assignment created successfully")
            print("=== End Assignment Request ===")

            return jsonify({
                'success': True,
                'message': 'Assignment created and notification sent',
                'notification_sent': True
            })

        except mysql.connector.Error as e:
            if connection:
                connection.rollback()
            print(f"MySQL Error: {str(e)}")
            return jsonify({
                'success': False,
                'message': f'Database error: {str(e)}'
            }), 500
        except Exception as e:
            if connection:
                connection.rollback()
            print(f"Assignment error: {str(e)}")
            import traceback
            print("Full traceback:", traceback.format_exc())
            return jsonify({
                'success': False,
                'message': f'Failed to create assignment: {str(e)}'
            }), 500
        finally:
            if connection:
                connection.close()

    except Exception as e:
        print(f"Unexpected error in assign_request: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({
            'success': False,
            'message': 'An unexpected error occurred'
        }), 500

@app.route('/admin/get_assignments')
def get_assignments():
    if 'A_id' not in session:
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT 
                        a.Ass_id as id,
                        hr.type as request_title,
                        u.name as assignee_name,
                        a.role,
                        admin.name as assigned_by,
                        a.Ass_at as assigned_date,
                        a.status
                    FROM assignment a
                    JOIN helprequests hr ON a.R_id = hr.R_id
                    JOIN user u ON a.U_id = u.U_id
                    LEFT JOIN admin ON a.A_id = admin.A_id
                    ORDER BY a.Ass_at DESC
                """)
                assignments = cursor.fetchall()

                assignment_list = []
                for row in assignments:
                    assignment_list.append({
                        'id': row['id'],
                        'request_title': row['request_title'],
                        'assignee_name': row['assignee_name'],
                        'role': row['role'],
                        'assigned_by': row['assigned_by'],
                        'assigned_date': row['assigned_date'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': row['status']
                    })

                return jsonify(assignment_list)
    except Exception as e:
        print("Error fetching assignments:", e)
        return jsonify({'error': str(e)}), 500

@app.route('/victim-dashboard')
def victim_dashboard():
    if 'U_id' not in session:
        flash("Please log in to access your dashboard.", "error")
        return redirect('/login')

    victim_id = session['U_id']
    with get_db_connection() as connection:
        with get_cursor(connection) as cursor:
            # Fetch help requests with more complete information
            cursor.execute("""
                SELECT 
                    r.R_id as id,
                    r.type,
                    r.time,
                    r.status,
                    r.urgency,
                    r.loc,
                    r.des as details,
                    COALESCE(u.name, 'Not Assigned') AS assigned_to,
                    a.status as assignment_status,
                            CASE 
                                WHEN r.status = 'completed' THEN 'completed'
                                WHEN a.status = 'in-progress' THEN 'in-progress'
                                WHEN r.status = 'approved' OR a.status = 'approved' THEN 'approved'
                                WHEN r.status = 'assigned' OR a.status = 'assigned' THEN 'assigned'
                                ELSE 'pending'
                            END as approval_status
                        FROM helprequests r
                        LEFT JOIN (
                            SELECT a1.*
                            FROM assignment a1
                            INNER JOIN (
                                SELECT R_id, MAX(Ass_id) as max_ass_id
                                FROM assignment
                                GROUP BY R_id
                            ) a2 ON a1.R_id = a2.R_id AND a1.Ass_id = a2.max_ass_id
                        ) a ON r.R_id = a.R_id
                        LEFT JOIN user u ON a.U_id = u.U_id
                        WHERE r.U_id = %s
                        ORDER BY r.time DESC
                    """, (victim_id,))
            requests = cursor.fetchall()
            
            # Convert datetime objects to strings
            for request in requests:
                request['time'] = request['time'].strftime("%Y-%m-%d %H:%M:%S")

            # Fetch notifications with more details
            cursor.execute("""
                SELECT 
                    msg, 
                    time, 
                    status,
                    R_id as request_id
                FROM notifications
                WHERE U_id = %s
                ORDER BY time DESC
            """, (victim_id,))
            notifications = cursor.fetchall()
            
            for notification in notifications:
                notification['time'] = notification['time'].strftime("%Y-%m-%d %H:%M:%S")

    return render_template('victimdb.html', 
                         requests=requests, 
                         notifications=notifications,
                         user_name=session.get('name', 'User'))

@app.route('/volunteer_dashboard')
def volunteer_dashboard():
    if 'U_id' not in session or session.get('role') != 'volunteer':
        flash("Unauthorized access. Please log in as a volunteer.", "error")
        return redirect('/login')

    volunteer_id = session['U_id']

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # First check if the volunteer exists
                cursor.execute("SELECT * FROM user WHERE U_id = %s", (volunteer_id,))
                volunteer = cursor.fetchone()

                # Check all assignments for this volunteer
                cursor.execute("""
                    SELECT a.*, hr.type, hr.urgency, hr.loc, u.name as requester_name
                    FROM assignment a
                    JOIN helprequests hr ON a.R_id = hr.R_id
                    JOIN user u ON hr.U_id = u.U_id
                    WHERE a.U_id = %s
                """, (volunteer_id,))
                all_assignments = cursor.fetchall()

                # Get assigned requests
                cursor.execute("""
                    SELECT 
                        hr.R_id,
                        hr.type,
                        hr.time,
                        hr.status,
                        hr.urgency,
                        hr.loc,
                        hr.des,
                        u.name as requester_name,
                        a.Ass_at as assigned_date,
                        a.notes as assignment_notes,
                        a.status as assignment_status
                    FROM helprequests hr
                    JOIN assignment a ON hr.R_id = a.R_id
                    JOIN user u ON hr.U_id = u.U_id
                    WHERE a.U_id = %s
                    ORDER BY hr.time DESC
                """, (volunteer_id,))
                assigned_requests = cursor.fetchall()

                requests = [r for r in assigned_requests if r['assignment_status'] not in ('in-progress', 'completed')]

                # Get pending approval requests
                cursor.execute("""
                    SELECT 
                        hr.R_id,
                        hr.type,
                        hr.time,
                        hr.urgency,
                        hr.loc,
                        hr.des,
                        u.name as requester_name,
                        a.Ass_at as assigned_date,
                        a.notes as assignment_notes,
                        a.status as assignment_status
                    FROM helprequests hr
                    JOIN assignment a ON hr.R_id = a.R_id
                    JOIN user u ON hr.U_id = u.U_id
                    WHERE a.U_id = %s 
                    AND (a.status = 'in-progress' OR a.status = 'completed')                    
                    ORDER BY a.Ass_at DESC
                """, (volunteer_id,))
                pending_approvals = cursor.fetchall()

                approvals = []
                for row in pending_approvals:
                    approval_data = {
                        'id': row['R_id'],
                        'type': row['type'],
                        'time': row['time'].strftime("%Y-%m-%d %H:%M:%S"),
                        'urgency': row['urgency'],
                        'location': row['loc'],
                        'description': row['des'],
                        'requester_name': row['requester_name'],
                        'assigned_date': row['assigned_date'].strftime("%Y-%m-%d %H:%M:%S") if row['assigned_date'] else None,
                        'assignment_notes': row['assignment_notes'],
                        'assignment_status': row['assignment_status']
                    }
                    approvals.append(approval_data)

                # Check all possible status values
                cursor.execute("SELECT DISTINCT status FROM assignment")
                all_statuses = cursor.fetchall()
                print(f"All possible assignment statuses: {all_statuses}")

                # Check if there are any help requests at all
                cursor.execute("SELECT COUNT(*) as count FROM helprequests")
                total_requests = cursor.fetchone()['count']
                print(f"Total help requests in system: {total_requests}")

                # Check if there are any assignments at all
                cursor.execute("SELECT COUNT(*) as count FROM assignment")
                total_assignments = cursor.fetchone()['count']
                print(f"Total assignments in system: {total_assignments}")

                print("=== End Debug ===\n")

                # Process the data as before
                requests = []
                for row in assigned_requests:
                    request_data = {
                        'id': row['R_id'],
                        'type': row['type'],
                        'time': row['time'].strftime("%Y-%m-%d %H:%M:%S"),
                        'status': row['status'],
                        'urgency': row['urgency'],
                        'location': row['loc'],
                        'description': row['des'],
                        'requester_name': row['requester_name'],
                        'assigned_date': row['assigned_date'].strftime("%Y-%m-%d %H:%M:%S") if row['assigned_date'] else None,
                        'assignment_notes': row['assignment_notes'],
                        'assignment_status': row['assignment_status']
                    }
                    requests.append(request_data)

                requests = [r for r in requests if r['assignment_status'] not in ('in-progress', 'completed')]

                approvals = []
                for row in pending_approvals:
                    approval_data = {
                        'id': row['R_id'],
                        'type': row['type'],
                        'time': row['time'].strftime("%Y-%m-%d %H:%M:%S"),
                        'urgency': row['urgency'],
                        'location': row['loc'],
                        'description': row['des'],
                        'requester_name': row['requester_name'],
                        'assigned_date': row['assigned_date'].strftime("%Y-%m-%d %H:%M:%S") if row['assigned_date'] else None,
                        'assignment_notes': row['assignment_notes'],
                        'assignment_status': row['assignment_status']
                    }
                    approvals.append(approval_data)

                # Fetch notifications
                cursor.execute("""
                    SELECT n.msg, n.time, n.status
                    FROM notifications n
                    JOIN assignment a ON n.R_id = a.R_id
                    WHERE n.U_id = %s AND a.U_id = %s
                    ORDER BY n.time DESC
                """, (volunteer_id, volunteer_id))
                raw_notifications = cursor.fetchall()

                notifications = []
                for row in raw_notifications:
                    notification_data = {
                        'msg': row['msg'],
                        'time': row['time'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': row['status']
                    }
                    notifications.append(notification_data)

                return render_template('voldb.html', 
                                    requests=requests, 
                                    approvals=approvals,
                                    notifications=notifications,
                                    user_name=session.get('name', 'User'))

    except Exception as e:
        print(f"Error in volunteer_dashboard: {str(e)}")
        import traceback
        print(traceback.format_exc())
        flash("Error loading dashboard data", "error")
        return redirect('/login')

@app.route('/debug_session')
def debug_session():
    return jsonify({
        'session': dict(session),
        'is_admin': 'A_id' in session,
        'admin_id': session.get('A_id'),
        'role': session.get('role')
    })

@app.route('/admin/get_all_users')
def get_all_users():
    if 'A_id' not in session:
        print("Admin not logged in - Session:", dict(session))
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                print("Attempting to fetch users...")
                # First check if the user table exists
                cursor.execute("SHOW TABLES LIKE 'user'")
                if not cursor.fetchone():
                    return jsonify({'error': 'User table does not exist'}), 500

                # Check table structure
                cursor.execute("DESCRIBE user")
                columns = [col['Field'] for col in cursor.fetchall()]
                print("User table columns:", columns)

                # Fetch users with error handling for each field
                cursor.execute("""
                    SELECT 
                        U_id,
                        name,
                        email,
                        role,
                        address
                    FROM user
                    ORDER BY name
                """)
                users = cursor.fetchall()
                print(f"Successfully fetched {len(users)} users")
                
                # Convert the results to a list of dictionaries
                users_list = []
                for user in users:
                    try:
                        user_dict = {
                            'id': user['U_id'],
                            'name': user['name'],
                            'email': user['email'],
                            'role': user['role'],
                            'address': user['address'] if user['address'] else '',
                            'status': 'active',
                            'last_active': 'Never'  # Default value since we don't have last_login
                        }
                        users_list.append(user_dict)
                    except Exception as e:
                        print(f"Error processing user {user.get('U_id', 'unknown')}: {str(e)}")
                        print("User data:", user)
                        continue
                
                print(f"Successfully processed {len(users_list)} users")
                return jsonify(users_list)
    except mysql.connector.Error as e:
        error_msg = f"MySQL Error: {str(e)} (Error code: {e.errno}, SQL state: {e.sqlstate})"
        print(error_msg)
        return jsonify({'error': error_msg}), 500
    except Exception as e:
        error_msg = f"Unexpected error: {str(e)}"
        print(error_msg)
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'error': error_msg}), 500

@app.route('/donor_dashboard')
def donor_dashboard():
    if 'U_id' not in session or session.get('role') != 'donor':
        flash("Unauthorized access. Please log in as a donor.", "error")
        return redirect('/login')

    donor_id = session['U_id']

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Fetch assigned requests for this donor
                cursor.execute("""
                    SELECT 
                        hr.R_id as id,
                        hr.type,
                        hr.time,
                        hr.status,
                        hr.urgency,
                        hr.loc as location,
                        hr.des as description,
                        u.name as requester_name,
                        a.Ass_at as assigned_date,
                        a.notes as assignment_notes,
                        a.status as assignment_status,
                        a.due_date
                    FROM helprequests hr
                    JOIN assignment a ON hr.R_id = a.R_id
                    JOIN user u ON hr.U_id = u.U_id
                    WHERE a.U_id = %s AND hr.status != 'completed'
                    ORDER BY hr.time DESC
                """, (donor_id,))
                assigned_requests = cursor.fetchall()
                
                # Format the requests data
                requests_list = []
                for request in assigned_requests:
                    requests_list.append({
                        'id': request['id'],
                        'type': request['type'],
                        'time': request['time'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': request['status'],
                        'urgency': request['urgency'],
                        'location': request['location'],
                        'description': request['description'],
                        'requester_name': request['requester_name'],
                        'assigned_date': request['assigned_date'].strftime('%Y-%m-%d %H:%M:%S') if request['assigned_date'] else None,
                        'assignment_notes': request['assignment_notes'],
                        'assignment_status': request['assignment_status'],
                        'due_date': request['due_date'].strftime('%Y-%m-%d') if request['due_date'] else None
                    })

                # Fetch notifications for this donor
                cursor.execute("""
                    SELECT 
                        n.N_id as id,
                        n.msg as message,
                        n.time,
                        n.status,
                        n.R_id as request_id,
                        u.name as user_name,
                        u.role as user_role
                    FROM notifications n
                    JOIN user u ON n.U_id = u.U_id
                    WHERE n.U_id = %s
                    ORDER BY n.time DESC
                    LIMIT 10
                """, (donor_id,))
                notifications = cursor.fetchall()
                
                # Format notifications
                notifications_list = []
                for notification in notifications:
                    notifications_list.append({
                        'id': notification['id'],
                        'message': notification['message'],
                        'time': notification['time'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': notification['status'],
                        'request_id': notification['request_id'],
                        'user_name': notification['user_name'],
                        'user_role': notification['user_role']
                    })

                return render_template('donordb.html', 
                                    requests=requests_list,
                                    notifications=notifications_list,
                                    user_name=session.get('name', 'User'))

    except Exception as e:
        print(f"Error in donor_dashboard: {str(e)}")
        import traceback
        print(traceback.format_exc())
        flash("Error loading dashboard data", "error")
        return redirect('/login')

@app.route('/admin/get_user_details/<int:user_id>')
def get_user_details(user_id):
    print("=== Starting get_user_details ===")
    print(f"Session data: {dict(session)}")
    print(f"Requested user_id: {user_id}")
    
    if 'A_id' not in session:
        print("Admin not logged in - Session:", dict(session))
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                print(f"Fetching details for user ID: {user_id}")
                
                # First verify the user table structure
                cursor.execute("DESCRIBE user")
                columns = [col['Field'] for col in cursor.fetchall()]
                print(f"User table columns: {columns}")
                
                # Then fetch the user data
                cursor.execute("""
                    SELECT 
                        U_id,
                        name,
                        email,
                        role,
                        COALESCE(address, '') as address,
                        'active' as status
                    FROM user
                    WHERE U_id = %s
                """, (user_id,))
                
                user = cursor.fetchone()
                print(f"Raw user data found: {user}")
                
                if not user:
                    print(f"No user found with ID: {user_id}")
                    return jsonify({'error': 'User not found'}), 404
                
                # Format the response
                user_data = {
                    'id': user['U_id'],
                    'name': user['name'],
                    'email': user['email'],
                    'role': user['role'],
                    'address': user['address'],
                    'status': user['status']
                }
                
                print(f"Formatted user data: {user_data}")
                return jsonify(user_data)
                
    except mysql.connector.Error as e:
        error_msg = f"MySQL Error: {str(e)} (Error code: {e.errno}, SQL state: {e.sqlstate})"
        print(error_msg)
        return jsonify({'error': error_msg}), 500
    except Exception as e:
        error_msg = f"Unexpected error: {str(e)}"
        print(error_msg)
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'error': error_msg}), 500
    finally:
        print("=== Ending get_user_details ===")

@app.route('/admin/update_user/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    if 'A_id' not in session:
        return jsonify({'error': 'Not authorized'}), 401

    try:
        data = request.get_json()
        required_fields = ['name', 'email', 'role', 'status']
        if not all(field in data for field in required_fields):
            return jsonify({'error': 'Missing required fields'}), 400

        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    UPDATE user
                    SET name = %s, email = %s, role = %s, status = %s
                    WHERE U_id = %s
                """, (data['name'], data['email'], data['role'], data['status'], user_id))
                connection.commit()

                if cursor.rowcount == 0:
                    return jsonify({'error': 'User not found'}), 404

                return jsonify({'success': True, 'message': 'User updated successfully'})
    except Exception as e:
        print(f"Error updating user: {str(e)}")
        return jsonify({'error': 'Database error'}), 500

@app.route('/admin/create_user', methods=['POST'])
def create_user():
    if 'A_id' not in session:
        return jsonify({'error': 'Not authorized'}), 401

    try:
        data = request.get_json()
        required_fields = ['name', 'email', 'role', 'status']
        if not all(field in data for field in required_fields):
            return jsonify({'error': 'Missing required fields'}), 400

        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Check if email already exists
                cursor.execute("SELECT 1 FROM user WHERE email = %s", (data['email'],))
                if cursor.fetchone():
                    return jsonify({'error': 'Email already registered'}), 400

                # Insert new user
                cursor.execute("""
                    INSERT INTO user (name, email, role, status)
                    VALUES (%s, %s, %s, %s)
                """, (data['name'], data['email'], data['role'], data['status']))
                connection.commit()

                return jsonify({
                    'success': True,
                    'message': 'User created successfully',
                    'user_id': cursor.lastrowid
                })
    except Exception as e:
        print(f"Error creating user: {str(e)}")
        return jsonify({'error': 'Database error'}), 500

@app.route('/admin/approve_request/<int:request_id>', methods=['POST'])
def approve_request(request_id):
    if 'A_id' not in session:
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Update both helprequests and assignment tables
                cursor.execute("""
                    UPDATE helprequests 
                    SET status = 'approved' 
                    WHERE R_id = %s
                """, (request_id,))

                cursor.execute("""
                    UPDATE assignment 
                    SET status = 'approved' 
                    WHERE R_id = %s
                """, (request_id,))

                connection.commit()
                return jsonify({'success': True, 'message': 'Request approved successfully'})
    except Exception as e:
        print(f"Error approving request: {str(e)}")
        return jsonify({'error': 'Failed to approve request'}), 500

@app.route('/admin/approve_help_request/<int:request_id>', methods=['POST'])
def approve_help_request(request_id):
    if 'A_id' not in session:
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Update help request status to approved
                cursor.execute("""
                    UPDATE helprequests 
                    SET status = 'approved' 
                    WHERE R_id = %s
                """, (request_id,))
                
                connection.commit()
                return jsonify({'success': True, 'message': 'Request approved successfully'})
    except Exception as e:
        print(f"Error approving request: {str(e)}")
        return jsonify({'error': 'Failed to approve request'}), 500

@app.route('/admin/get_volunteers_donors')
def get_volunteers_donors():
    if 'A_id' not in session:
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Fetch users with role volunteer or donor
                cursor.execute("""
                    SELECT 
                        u.U_id as id,
                        u.name,
                        u.email,
                        u.role,
                        u.address,
                        'active' as status,
                        COUNT(DISTINCT a.R_id) as assigned_requests
                    FROM user u
                    LEFT JOIN assignment a ON u.U_id = a.U_id
                    WHERE u.role IN ('volunteer', 'donor')
                    GROUP BY u.U_id
                    ORDER BY u.name
                """)
                users = cursor.fetchall()
                
                # Convert the results to a list of dictionaries
                users_list = []
                for user in users:
                    user_dict = {
                        'id': user['id'],
                        'name': user['name'],
                        'email': user['email'],
                        'role': user['role'],
                        'address': user['address'] if user['address'] else '',
                        'status': user['status'],
                        'assigned_requests': user['assigned_requests']
                    }
                    users_list.append(user_dict)
                
                return jsonify(users_list)
    except Exception as e:
        print(f"Error fetching volunteers and donors: {str(e)}")
        return jsonify({'error': 'Failed to fetch volunteers and donors'}), 500

@app.route('/admin/get_user_assignments/<int:user_id>')
def get_user_assignments(user_id):
    if 'A_id' not in session:
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT 
                        a.R_id as request_id,
                        hr.type as request_type,
                        a.status,
                        a.Ass_at as assigned_date,
                        a.due_date,
                        a.notes
                    FROM assignment a
                    JOIN helprequests hr ON a.R_id = hr.R_id
                    WHERE a.U_id = %s
                    ORDER BY a.Ass_at DESC
                """, (user_id,))
                assignments = cursor.fetchall()
                
                # Convert datetime objects to strings
                for assignment in assignments:
                    if assignment['assigned_date']:
                        assignment['assigned_date'] = assignment['assigned_date'].strftime('%Y-%m-%d %H:%M:%S')
                    if assignment['due_date']:
                        assignment['due_date'] = assignment['due_date'].strftime('%Y-%m-%d')
                
                return jsonify(assignments)
    except Exception as e:
        print(f"Error fetching user assignments: {str(e)}")
        return jsonify({'error': 'Failed to fetch user assignments'}), 500

@app.route('/admin/get_assignment_details/<int:assignment_id>')
def get_assignment_details(assignment_id):
    print(f"=== Starting get_assignment_details for ID: {assignment_id} ===")
    print(f"Session data: {dict(session)}")
    
    if 'A_id' not in session:
        print("Admin not logged in - Session:", dict(session))
        return jsonify({'error': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            print("Database connection established")
            with get_cursor(connection) as cursor:
                print(f"Executing query for assignment ID: {assignment_id}")
                cursor.execute("""
                    SELECT 
                        a.Ass_id as id,
                        hr.type as request_title,
                        u.name as assignee_name,
                        a.role,
                        admin.name as assigned_by,
                        a.Ass_at as assigned_date,
                        a.status,
                        a.notes,
                        hr.loc as location,
                        hr.urgency
                    FROM assignment a
                    JOIN helprequests hr ON a.R_id = hr.R_id
                    JOIN user u ON a.U_id = u.U_id
                    LEFT JOIN admin ON a.A_id = admin.A_id
                    WHERE a.Ass_id = %s
                """, (assignment_id,))
                assignment = cursor.fetchone()
                
                print(f"Query result: {assignment}")
                
                if not assignment:
                    print(f"No assignment found with ID: {assignment_id}")
                    return jsonify({'error': 'Assignment not found'}), 404
                
                # Convert datetime objects to strings
                if assignment['assigned_date']:
                    assignment['assigned_date'] = assignment['assigned_date'].strftime('%Y-%m-%d %H:%M:%S')
                
                print(f"Formatted assignment data: {assignment}")
                return jsonify(assignment)
    except mysql.connector.Error as e:
        error_msg = f"MySQL Error: {str(e)} (Error code: {e.errno}, SQL state: {e.sqlstate})"
        print(error_msg)
        return jsonify({'error': error_msg}), 500
    except Exception as e:
        error_msg = f"Unexpected error: {str(e)}"
        print(error_msg)
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'error': error_msg}), 500
    finally:
        print("=== Ending get_assignment_details ===")

@app.route('/admin/get_request_details/<int:request_id>')
def admin_get_request_details(request_id):
    if 'A_id' not in session or session.get('role') != 'admin':
        return jsonify(success=False, message="Unauthorized"), 401
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT hr.R_id as id, hr.type, hr.time, hr.status, hr.urgency, hr.loc as location,
                           hr.des as description, u.name as submitted_by
                    FROM helprequests hr
                    LEFT JOIN user u ON hr.U_id = u.U_id
                    WHERE hr.R_id = %s
                """, (request_id,))
                req = cursor.fetchone()
                if not req:
                    return jsonify(success=False, message="Request not found")
                # Format time
                if req['time']:
                    req['createdAt'] = req['time'].strftime('%Y-%m-%d %H:%M:%S')
                return jsonify(success=True, request=req)
    except Exception as e:
        return jsonify(success=False, message=str(e)), 500

@app.route('/volunteer/request/<int:request_id>')
def get_request_details(request_id):
    if 'U_id' not in session or session.get('role') != 'volunteer':
        return jsonify({'success': False, 'message': 'Not authorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT 
                        hr.R_id as id,
                        hr.type,
                        hr.time,
                        hr.status,
                        hr.urgency,
                        hr.loc as location,
                        hr.des as description,
                        u.name as requester_name,
                        a.Ass_at as assigned_date,
                        a.notes as assignment_notes,
                        a.status as assignment_status
                    FROM helprequests hr
                    JOIN assignment a ON hr.R_id = a.R_id
                    JOIN user u ON hr.U_id = u.U_id
                    WHERE a.R_id = %s AND a.U_id = %s
                """, (request_id, session['U_id']))
                request = cursor.fetchone()

                if not request:
                    return jsonify({'success': False, 'message': 'Request not found'}), 404

                # Format dates
                if request['time']:
                    request['time'] = request['time'].strftime("%Y-%m-%d %H:%M:%S")
                if request['assigned_date']:
                    request['assigned_date'] = request['assigned_date'].strftime("%Y-%m-%d %H:%M:%S")

                return jsonify({
                    'success': True,
                    'request': request
                })

    except Exception as e:
        print(f"Error fetching request details: {str(e)}")
        return jsonify({'success': False, 'message': 'Error fetching request details'}), 500

@app.route('/volunteer/update-status', methods=['POST'])
def update_request_status():
    if 'U_id' not in session or session.get('role') != 'volunteer':
        return jsonify({'success': False, 'message': 'Not authorized'}), 401

    try:
        data = request.get_json()
        request_id = data.get('request_id')
        status = data.get('status')
        details = data.get('details')

        if not all([request_id, status]):
            return jsonify({'success': False, 'message': 'Missing required fields'}), 400

        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Update assignment status
                cursor.execute("""
                    UPDATE assignment 
                    SET status = %s, notes = %s 
                    WHERE R_id = %s AND U_id = %s
                """, (status, details, request_id, session['U_id']))

                # Update help request status
                cursor.execute("""
                    UPDATE helprequests 
                    SET status = %s 
                    WHERE R_id = %s
                """, (status, request_id))

                # Create notification for the requester
                cursor.execute("""
                    SELECT hr.U_id, hr.type, u.name as volunteer_name
                    FROM helprequests hr
                    JOIN user u ON u.U_id = %s
                    WHERE hr.R_id = %s
                """, (session['U_id'], request_id))
                request_info = cursor.fetchone()

                if request_info:
                    notification_msg = f"""
                    Your request ({request_info['type']}) has been updated by {request_info['volunteer_name']}:
                    Status: {status}
                    Details: {details}
                    """.strip()

                    cursor.execute("""
                        INSERT INTO notifications (U_id, R_id, msg, status)
                        VALUES (%s, %s, %s, 'unread')
                    """, (request_info['U_id'], request_id, notification_msg))

                connection.commit()
                return jsonify({'success': True, 'message': 'Status updated successfully'})

    except Exception as e:
        print(f"Error updating request status: {str(e)}")
        return jsonify({'success': False, 'message': 'Error updating status'}), 500

@app.route('/donor/submit_donation', methods=['POST'])
def submit_donation():
    print("\n=== Starting submit_donation ===")
    if 'U_id' not in session:
        print("User not logged in")
        return jsonify({"success": False, "message": "User not logged in"}), 401

    try:
        data = request.get_json()
        print("Received data:", data)
        
        request_id = data.get('request_id')
        donation_type = data.get('type')
        amount = data.get('amount')
        donor_id = session['U_id']

        print(f"Processing donation - Request ID: {request_id}, Type: {donation_type}, Amount: {amount}, Donor ID: {donor_id}")

        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Insert donation with initial status and approval
                cursor.execute("""
                    INSERT INTO donations (U_id, R_id, type, amnt, time, status, approval)
                    VALUES (%s, %s, %s, %s, NOW(), 'Pending', 'Pending')
                """, (donor_id, request_id, donation_type, amount))
                connection.commit()
                print("Donation record created successfully")

                # Create notification for admin
                notification_msg = f"New donation of {amount} {donation_type} submitted for request #{request_id}"
                cursor.execute("""
                    INSERT INTO notifications (U_id, R_id, msg, status)
                    VALUES (%s, %s, %s, 'unread')
                """, (donor_id, request_id, notification_msg))
                connection.commit()
                print("Admin notification created")

                print("=== End submit_donation ===\n")
                return jsonify({"success": True, "message": "Donation submitted successfully"})

    except Exception as e:
        print(f"Error in submit_donation: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({"success": False, "message": "Error submitting donation"}), 500

@app.route('/donor/delete_notification', methods=['POST'])
def delete_notification():
    print("\n=== Starting delete_notification ===")
    if 'U_id' not in session or session.get('role') != 'donor':
        print("Unauthorized access")
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401
    
    try:
        data = request.get_json()
        print("Received data:", data)
        
        user_id = session['U_id']
        request_id = data.get('request_id')
        
        if not request_id:
            print("Missing request_id")
            return jsonify({'success': False, 'message': 'Missing request_id'}), 400
            
        print(f"Deleting notifications for user {user_id} and request {request_id}")
        
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Delete notifications related to this request
                cursor.execute("""
                    DELETE FROM notifications 
                    WHERE U_id = %s AND R_id = %s
                """, (user_id, request_id))
                connection.commit()
                
                deleted_count = cursor.rowcount
                print(f"Deleted {deleted_count} notifications")
                
                print("=== End delete_notification ===\n")
                return jsonify({
                    'success': True, 
                    'message': 'Notification deleted successfully',
                    'deleted_count': deleted_count
                })
                
    except Exception as e:
        print(f"Error in delete_notification: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'success': False, 'message': 'Database error'}), 500

@app.route('/donor/get_donations')
def get_donations():
    if 'U_id' not in session or session.get('role') != 'donor':
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401
        
    user_id = session['U_id']
    
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT D_id, R_id, type, amnt, time, status, approval 
                    FROM donations 
                    WHERE U_id = %s 
                    ORDER BY time DESC
                """, (user_id,))
                donations = cursor.fetchall()
                
                # Convert datetime objects to strings
                for donation in donations:
                    if donation['time']:
                        donation['time'] = donation['time'].strftime('%Y-%m-%d %H:%M:%S')
        return jsonify({'success': True, 'donations': donations})
                
    except Exception as e:
        return jsonify({'success': False, 'message': 'Database error'}), 500

@app.route('/donor/get_requests')
def get_donor_requests():
    if 'U_id' not in session or session.get('role') != 'donor':
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    donor_id = session['U_id']
    
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT 
                        hr.R_id as id,
                        hr.type,
                        hr.time,
                        hr.status,
                        hr.urgency,
                        hr.loc as location,
                        hr.des as description,
                        u.name as requester_name,
                        a.Ass_at as assigned_date,
                        a.notes as assignment_notes,
                        a.status as assignment_status,
                        a.due_date
                    FROM helprequests hr
                    JOIN assignment a ON hr.R_id = a.R_id
                    JOIN user u ON hr.U_id = u.U_id
                    WHERE a.U_id = %s 
                    AND hr.status != 'completed'
                    AND NOT EXISTS (
                        SELECT 1 
                        FROM donations d 
                        WHERE d.R_id = hr.R_id 
                        AND d.U_id = %s
                    )
                    ORDER BY hr.time DESC
                """, (donor_id, donor_id))
                requests = cursor.fetchall()
                
                # Format the requests data
                requests_list = []
                for request in requests:
                    requests_list.append({
                        'id': request['id'],
                        'type': request['type'],
                        'time': request['time'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': request['status'],
                        'urgency': request['urgency'],
                        'location': request['location'],
                        'description': request['description'],
                        'requester_name': request['requester_name'],
                        'assigned_date': request['assigned_date'].strftime('%Y-%m-%d %H:%M:%S') if request['assigned_date'] else None,
                        'assignment_notes': request['assignment_notes'],
                        'assignment_status': request['assignment_status'],
                        'due_date': request['due_date'].strftime('%Y-%m-%d') if request['due_date'] else None
                    })
                return jsonify({'success': True, 'requests': requests_list})
                
    except Exception as e:
        print(f"Error in get_donor_requests: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'success': False, 'message': 'Database error'}), 500

@app.route('/donor/get_notifications')
def get_donor_notifications():
    if 'U_id' not in session or session.get('role') != 'donor':
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    donor_id = session['U_id']
    
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT 
                        n.N_id as id,
                        n.msg as message,
                        n.time,
                        n.status,
                        n.R_id as request_id,
                        u.name as user_name,
                        u.role as user_role
                    FROM notifications n
                    JOIN user u ON n.U_id = u.U_id
                    WHERE n.U_id = %s
                    ORDER BY n.time DESC
                    LIMIT 10
                """, (donor_id,))
                notifications = cursor.fetchall()
                
                # Format notifications
                notifications_list = []
                for notification in notifications:
                    notifications_list.append({
                        'id': notification['id'],
                        'message': notification['message'],
                        'time': notification['time'].strftime('%Y-%m-%d %H:%M:%S'),
                        'status': notification['status'],
                        'request_id': notification['request_id'],
                        'user_name': notification['user_name'],
                        'user_role': notification['user_role']
                    })
                return jsonify({'success': True, 'notifications': notifications_list})
                
    except Exception as e:
        print(f"Error in get_donor_notifications: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'success': False, 'message': 'Database error'}), 500

@app.route('/admin/update_donation_approval', methods=['POST'])
def update_donation_approval():
    print("\n=== Starting update_donation_approval ===")
    if 'U_id' not in session or session.get('role') != 'admin':
        print("Unauthorized access")
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    try:
        data = request.get_json()
        print("Received data:", data)
        
        donation_id = data.get('donation_id')
        approval_status = data.get('approval_status')
        notes = data.get('notes', '')
        
        if not all([donation_id, approval_status]):
            print("Missing required fields")
            return jsonify({'success': False, 'message': 'Missing required fields'}), 400
            
        print(f"Updating donation {donation_id} approval status to {approval_status}")
        
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Update donation approval status
                cursor.execute("""
                    UPDATE donations 
                    SET approval = %s 
                    WHERE D_id = %s
                """, (approval_status, donation_id))
                
                # Get donation details for notification
                cursor.execute("""
                    SELECT d.U_id, d.type, d.amnt, d.R_id, u.name as donor_name
                    FROM donations d
                    JOIN user u ON d.U_id = u.U_id
                    WHERE d.D_id = %s
                """, (donation_id,))
                donation_info = cursor.fetchone()
                
                if donation_info:
                    # Create notification for donor
                    notification_msg = f"""
                    Your donation of {donation_info['amnt']} {donation_info['type']} for request #{donation_info['R_id']} has been {approval_status.lower()}.
                    {notes if notes else ''}
                    """.strip()
                    
                    cursor.execute("""
                        INSERT INTO notifications (U_id, R_id, msg, status)
                        VALUES (%s, %s, %s, 'unread')
                    """, (donation_info['U_id'], donation_info['R_id'], notification_msg))
                
                connection.commit()
                print("Donation approval status updated successfully")
                
                print("=== End update_donation_approval ===\n")
                return jsonify({
                    'success': True,
                    'message': 'Donation approval status updated successfully'
                })
                
    except Exception as e:
        print(f"Error in update_donation_approval: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'success': False, 'message': 'Database error'}), 500

@app.route('/volunteer/update_availability', methods=['POST'])
def update_volunteer_availability():
    if 'U_id' not in session or session.get('role') != 'volunteer':
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    try:
        data = request.get_json()
        volunteer_id = session['U_id']
        
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # First check if availability record exists
                cursor.execute("""
                    SELECT id FROM volunteer_availability 
                    WHERE U_id = %s
                """, (volunteer_id,))
                
                existing_record = cursor.fetchone()
                
                if existing_record:
                    # Update existing record
                    cursor.execute("""
                        UPDATE volunteer_availability 
                        SET days = %s, start_time = %s, end_time = %s, 
                            last_updated = CURRENT_TIMESTAMP
                        WHERE U_id = %s
                    """, (
                        json.dumps(data['days']),
                        data['startTime'],
                        data['endTime'],
                        volunteer_id
                    ))
                else:
                    # Insert new record
                    cursor.execute("""
                        INSERT INTO volunteer_availability 
                        (U_id, days, start_time, end_time, last_updated)
                        VALUES (%s, %s, %s, %s, CURRENT_TIMESTAMP)
                    """, (
                        volunteer_id,
                        json.dumps(data['days']),
                        data['startTime'],
                        data['endTime']
                    ))
                
                connection.commit()
                return jsonify({'success': True, 'message': 'Availability updated successfully'})

    except Exception as e:
        print(f"Error updating volunteer availability: {str(e)}")
        return jsonify({'success': False, 'message': 'Error updating availability'}), 500

@app.route('/admin/get_volunteer_availability')
def get_volunteer_availability():
    if 'U_id' not in session or session.get('role') != 'admin':
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT va.*, u.name as volunteer_name
                    FROM volunteer_availability va
                    JOIN user u ON va.U_id = u.U_id
                    ORDER BY va.last_updated DESC
                """)
                rows = cursor.fetchall()

                availability_data = []
                for row in rows:
                    availability_data.append({
                        'volunteer_id': row['U_id'],
                        'volunteer_name': row['volunteer_name'],
                        'days': json.loads(row['days']),
                        'start_time': row['start_time'].strftime('%H:%M') if row['start_time'] else None,
                        'end_time': row['end_time'].strftime('%H:%M') if row['end_time'] else None,
                        'last_updated': row['last_updated'].strftime('%Y-%m-%d %H:%M:%S')
                    })

                return jsonify({'success': True, 'availability': availability_data})

    except Exception as e:
        print(f"Error fetching volunteer availability: {str(e)}")
        return jsonify({'success': False, 'message': 'Error fetching availability'}), 500

@app.route('/submit_help_request', methods=['POST'])
def submit_help_request():
    print("\n=== Starting submit_help_request ===")
    try:
        # Get JSON data
        data = request.get_json()
        name = data.get('name')
        request_type = data.get('type')
        location = data.get('location')
        description = data.get('description')

        print(f"Received JSON data: name={name}, type={request_type}, location={location}, description={description}")

        # Validate required fields
        if not all([name, request_type, location, description]):
            print("Missing required fields")
            return jsonify({'success': False, 'message': 'Please fill in all required fields'}), 400

        # Insert into database
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                print("Creating temporary user account...")
                # First create a temporary user account for the guest
                cursor.execute("""
                    INSERT INTO user (name, email, password, role, address)
                    VALUES (%s, %s, %s, 'victim', %s)
                """, (
                    name,
                    f"guest_{name.lower().replace(' ', '_')}_{datetime.now().strftime('%Y%m%d%H%M%S')}@horizonhope.com",
                    generate_password_hash("guest_password"),
                    location
                ))
                user_id = cursor.lastrowid
                print(f"Created temporary user with ID: {user_id}")

                print("Creating help request...")
                # Then create the help request
                cursor.execute("""
                    INSERT INTO helprequests (U_id, type, des, loc, urgency, status, is_guest)
                    VALUES (%s, %s, %s, %s, 'medium', 'pending', 1)
                """, (user_id, request_type, description, location))
                request_id = cursor.lastrowid
                print(f"Created help request with ID: {request_id}")

                print("Creating admin notification...")
                # Create notification for admin
                notification_msg = f"New help request from guest victim {name}: {request_type} at {location}"
                cursor.execute("""
                    INSERT INTO notifications (U_id, R_id, msg, status)
                    VALUES (%s, %s, %s, 'unread')
                """, (user_id, request_id, notification_msg))
                print("Created admin notification")

                connection.commit()
                print("Transaction committed successfully")

        print("=== End submit_help_request ===\n")
        return jsonify({'success': True, 'message': 'Help request submitted successfully'})

    except Exception as e:
        print(f"Error in submit_help_request: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'success': False, 'message': 'An error occurred while submitting your request'}), 500

@app.route('/admin/get_donations')
def admin_get_donations():
    print("\n=== Starting admin_get_donations ===")
    if 'A_id' not in session:
        print("Unauthorized access")
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401
    
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("""
                    SELECT D_id, U_id, R_id, type, amnt, time, status, approval 
                    FROM donations 
                    ORDER BY time DESC
                """)
                donations = cursor.fetchall()
                
                # Convert datetime objects to strings and fetch donor names
                for donation in donations:
                    if donation['time']:
                        donation['time'] = donation['time'].strftime('%Y-%m-%d %H:%M:%S')
                    cursor.execute("SELECT name FROM user WHERE U_id = %s", (donation['U_id'],))
                    donor = cursor.fetchone()
                    donation['donor_name'] = donor['name'] if donor else 'Unknown'
                
                print(f"Found {len(donations)} donations")
                print("=== End admin_get_donations ===\n")
        return jsonify({'success': True, 'donations': donations})
    
    except Exception as e:
        print(f"Error in admin_get_donations: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        return jsonify({'success': False, 'message': 'Database error'}), 500

@app.route('/admin/get_donation_details/<int:donation_id>')
def get_donation_details(donation_id):
    try:
        print(f"\n=== Starting get_donation_details for donation {donation_id} ===")
        if 'A_id' not in session:
            print("Unauthorized access")
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401
        
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Get donation details
                print(f"Executing SQL: SELECT D_id, U_id, R_id, type, amnt, time, status, approval FROM donations WHERE D_id = {donation_id}")
                cursor.execute("""
                    SELECT D_id, U_id, R_id, type, amnt, time, status, approval 
                    FROM donations 
                    WHERE D_id = %s
                """, (donation_id,))
                donation = cursor.fetchone()
                
                if not donation:
                    print("Donation not found in database")
                    return jsonify({'success': False, 'message': 'Donation not found'}), 404
                    
                print(f"Donation fetched: {donation}")
                # Convert the tuple to a dictionary
                donation_dict = {
                    'D_id': donation['D_id'],
                    'U_id': donation['U_id'],
                    'R_id': donation['R_id'],
                    'type': donation['type'],
                    'amnt': donation['amnt'],
                    'time': donation['time'].strftime('%Y-%m-%d %H:%M:%S') if donation['time'] else None,
                    'status': donation['status'],
                    'approval': donation['approval']
                }
                print(f"Donation dict: {donation_dict}")
                
                # Get donor details
                print(f"Fetching donor details for U_id: {donation_dict['U_id']}")
                cursor.execute("SELECT name, email, address FROM user WHERE U_id = %s", (donation_dict['U_id'],))
                donor = cursor.fetchone()
                if not donor:
                    print(f"Warning: Donor not found for U_id {donation_dict['U_id']}")
                    donor_dict = None
                else:
                    donor_dict = {
                        'name': donor['name'],
                        'email': donor['email'],
                        'address': donor['address']
                    }
                
                # Get request details if available
                request_dict = None
                if donation_dict['R_id']:
                    print(f"Fetching request details for R_id: {donation_dict['R_id']}")
                    cursor.execute("""
                        SELECT loc as title, des as description, status 
                        FROM helprequests 
                        WHERE R_id = %s
                    """, (donation_dict['R_id'],))
                    request_details = cursor.fetchone()
                    if not request_details:
                        print(f"Warning: Request not found for R_id {donation_dict['R_id']}")
                        request_dict = None
                    else:
                        request_dict = {
                            'title': request_details['title'],
                            'description': request_details['description'],
                            'status': request_details['status']
                        }
                
                details = {
                    'donation': donation_dict,
                    'donor': donor_dict,
                    'request': request_dict
                }
                
                print(f"Final details: {details}")
                print("=== End get_donation_details ===\n")
                return jsonify({'success': True, 'details': details})
                
    except Exception as e:
        print(f"Error in get_donation_details: {str(e)}")
        import traceback
        print("Full traceback:", traceback.format_exc())
        error_msg = str(e)
        if "NoneType" in error_msg:
            error_msg = "One or more required fields are missing from the database"
        return jsonify({
            'success': False, 
            'message': f'Database error: {error_msg}',
            'traceback': traceback.format_exc()
        }), 500

@app.route('/admin/get_requests_data', methods=['GET'])
def admin_get_requests_data():
    if 'A_id' not in session or session.get('role') != 'admin':
        return jsonify(success=False, message="Unauthorized"), 401

    status_filter = request.args.get('status', 'all')

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                sql = """
                    SELECT 
                        hr.R_id as id, 
                        hr.type, 
                        req_user.name as submitted_by, 
                        hr.time, 
                        COALESCE(
                            (SELECT 'in-progress' FROM assignment a2 WHERE a2.R_id = hr.R_id AND a2.status = 'in-progress' LIMIT 1),
                            hr.status
                        ) as status,
                        GROUP_CONCAT(DISTINCT assigned_user.name SEPARATOR ', ') as assigned_to,
                        (
                            EXISTS (
                                SELECT 1 FROM approval app_supporter
                                WHERE app_supporter.R_id = hr.R_id
                                AND app_supporter.role IN ('volunteer', 'donor')
                                AND app_supporter.status = 'approved'
                            ) AND NOT EXISTS (
                                SELECT 1 FROM approval app_admin
                                WHERE app_admin.R_id = hr.R_id
                                AND app_admin.role = 'admin'
                                AND app_admin.status = 'approved'
                            ) AND hr.status != 'completed'
                        ) AS admin_verification_pending
                    FROM helprequests hr
                    LEFT JOIN user req_user ON hr.U_id = req_user.U_id
                    LEFT JOIN assignment a ON hr.R_id = a.R_id
                    LEFT JOIN user assigned_user ON a.U_id = assigned_user.U_id
                """
                
                params = []
                where_conditions = []

                if status_filter == 'pending':
                    where_conditions.append("hr.status = 'pending'")
                elif status_filter == 'approved': 
                    where_conditions.append("("
                        "a.status = 'in-progress' AND hr.status != 'completed' AND hr.status != 'rejected'"
                    ")")
                    where_conditions.append("(" +
                                            "hr.status = 'approved' OR " +
                                            "hr.status = 'assigned' OR " +
                                            "a.status = 'in-progress' OR " +
                                            "(" +
                                                "EXISTS (SELECT 1 FROM approval app_s WHERE app_s.R_id = hr.R_id AND app_s.role IN ('volunteer', 'donor') AND app_s.status = 'approved') AND " +
                                                "NOT EXISTS (SELECT 1 FROM approval app_a WHERE app_a.R_id = hr.R_id AND app_a.role = 'admin' AND app_a.status = 'approved') AND " +
                                                "hr.status != 'completed'" +
                                            ")" +
                                        ")")
                elif status_filter == 'rejected':
                    where_conditions.append("hr.status = 'rejected'")
                elif status_filter == 'completed':
                    where_conditions.append("hr.status = 'completed'")                
                elif status_filter == 'all':
                    where_conditions.append("hr.status != 'completed'")
                
                if where_conditions:
                    sql += " WHERE " + " AND ".join(where_conditions)
                
                sql += """
                    GROUP BY hr.R_id, hr.type, req_user.name, hr.time
                    ORDER BY hr.time DESC
                """
                
                cursor.execute(sql, tuple(params))
                requests_list = cursor.fetchall()

                processed_requests = []
                for req_row in requests_list:
                    req_dict = dict(req_row)
                    req_dict['admin_verification_pending'] = bool(req_dict['admin_verification_pending'])
                    processed_requests.append(req_dict)
                
                return jsonify(success=True, requests=processed_requests)

    except mysql.connector.Error as err:
        print(f"Database error in admin_get_requests_data: {err}")
        return jsonify(success=False, message=f"Database error: {str(err)}"), 500
    except Exception as e:
        print(f"Error in admin_get_requests_data: {e}")
        return jsonify(success=False, message=f"An unexpected error occurred: {str(e)}"), 500


@app.route('/mark_request_completed_by_supporter/<int:r_id>', methods=['POST'])
def mark_request_completed_by_supporter(r_id):
    if 'U_id' not in session or session.get('role') not in ['volunteer', 'donor']:
        return jsonify(success=False, message="Unauthorized access."), 401

    u_id = session['U_id']
    user_role = session['role']
    user_name = session.get('name', 'A supporter')

    try:
        print(f"Marking request {r_id} as completed by user {u_id} ({user_role})")
        print(f"Session data: {dict(session)}")
        
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Check if the user is assigned to this request
                query = """
                    SELECT Ass_id, R_id, U_id, status, role 
                    FROM assignment 
                    WHERE R_id = %s AND U_id = %s 
                """
                print(f"Executing query: {query} with params: {r_id}, {u_id}")
                cursor.execute(query, (r_id, u_id))
                assignment = cursor.fetchone()
                print(f"Assignment result: {assignment}")

                if not assignment:
                    return jsonify(success=False, message="You are not assigned to this request or the assignment is not active."), 403

                # Check if already marked by this supporter
                query = "SELECT App_id FROM approval WHERE R_id = %s AND U_id = %s AND role = %s AND status = 'approved'"
                print(f"Executing approval check query: {query} with params: {r_id}, {u_id}, {user_role}")
                cursor.execute(query, (r_id, u_id, user_role))
                existing_approval = cursor.fetchone()
                print(f"Existing approval result: {existing_approval}")

                if existing_approval:
                    print(f"Session user: {u_id}, role: {user_role}")
                    cursor.execute("SELECT * FROM assignment WHERE R_id = %s", (r_id,))
                    print("Assignments for this request:", cursor.fetchall())

                    cursor.execute("SELECT * FROM assignment WHERE R_id = %s AND U_id = %s", (r_id, u_id))
                    print("Assignment for this user and request:", cursor.fetchone())

                try:
                    cursor.execute("UPDATE assignment SET status = 'in-progress' WHERE R_id = %s AND U_id = %s", (r_id, u_id))
                    print("Assignment update rowcount:", cursor.rowcount)
                    cursor.execute("UPDATE helprequests SET status = 'in-progress' WHERE R_id = %s", (r_id,))
                    print("Helprequests update rowcount:", cursor.rowcount)

                    if user_role == 'donor':
                        cursor.execute("""
                            UPDATE donations
                            SET status = 'in-progress'
                            WHERE R_id = %s AND U_id = %s AND status = 'Pending'
                        """, (r_id, u_id))
                        print("Donations update rowcount:", cursor.rowcount)

                    connection.commit()
                except Exception as e:
                    print("Error during update:", e)
                    connection.rollback()
                    return jsonify(success=False, message="Database error during status update."), 500

                return jsonify(
                    success=True,
                    message="Request marked as completed. Status: In Progress. Awaiting admin verification."
                )
                # Insert into approval table
                insert_approval_query = """
                    INSERT INTO approval (R_id, U_id, role, status, comment) 
                    VALUES (%s, %s, %s, 'approved', %s)
                """
                comment_text = f"Marked as completed by {user_role} {user_name} (ID: {u_id})"
                cursor.execute(insert_approval_query, (r_id, u_id, user_role, comment_text))
                
                # Update assignment status to 'in-progress' to indicate volunteer completion
                cursor.execute("UPDATE assignment SET status = 'in-progress' WHERE R_id = %s AND U_id = %s", (r_id, u_id))
                
                # Also update helprequests status to 'in-progress'
                cursor.execute("UPDATE helprequests SET status = 'in-progress' WHERE R_id = %s", (r_id,))

                # Create notifications for all admins
                cursor.execute("SELECT A_id FROM admin")
                admins = cursor.fetchall()
                notification_message = f"Request #{r_id} marked completed by {user_name} ({user_role}). Status: In Progress. Needs admin verification."
                notification_type = "completion_pending_verification"
                
                for admin_row in admins:
                    admin_id = admin_row['A_id']
                    # Only insert if admin_id exists in user table
                    cursor.execute("SELECT U_id FROM user WHERE U_id = %s", (admin_id,))
                    if cursor.fetchone():
                        cursor.execute("""
                            INSERT INTO notifications (U_id, R_id, msg, status)
                            VALUES (%s, %s, %s, 'unread')
                        """, (admin_id, r_id, notification_message))
                    # else: skip or log
    #                 connection.commit()
                return jsonify(success=True, message="Request marked as completed. Admin has been notified for verification.")

    except mysql.connector.Error as err:
        print(f"Database Error in mark_request_completed_by_supporter: {err}")
        return jsonify(success=False, message="Database error. Please try again."), 500
    except Exception as e:
        print(f"Error in mark_request_completed_by_supporter: {e}")
        return jsonify(success=False, message="An unexpected error occurred."), 500


@app.route('/admin_verify_and_complete_request/<int:r_id>', methods=['POST'])
def admin_verify_and_complete_request(r_id):
    if 'A_id' not in session or session.get('role') != 'admin':
        return jsonify(success=False, message="Unauthorized access. Admins only."), 401

    a_id = session['A_id']
    admin_name = session.get('name', 'Admin')

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Check current status of the request
                cursor.execute("SELECT status FROM helprequests WHERE R_id = %s", (r_id,))
                request_data = cursor.fetchone()
                if not request_data:
                    return jsonify(success=False, message="Request not found."), 404
                
                if request_data['status'] == 'completed':
                    cursor.execute("UPDATE donations SET status = 'completed', approval = 'Approved' WHERE R_id = %s", (r_id,))
                    print("Donations updated:", cursor.rowcount)
                    connection.commit()
                    return jsonify(success=True, message="Request already marked as completed.")

                # Insert admin approval into approval table
                insert_approval_query = """
                    INSERT INTO approval (R_id, A_id, role, status, comment) 
                    VALUES (%s, %s, 'admin', 'approved', %s)
                """
                comment_text = f"Verified and completed by Admin {admin_name} (ID: {a_id})"
                cursor.execute(insert_approval_query, (r_id, a_id, comment_text))

                # Update helprequests status to 'completed'
                update_request_query = "UPDATE helprequests SET status = 'completed' WHERE R_id = %s"
                cursor.execute(update_request_query, (r_id,))

                # Also update all related assignments to 'completed'
                cursor.execute("UPDATE assignment SET status = 'completed' WHERE R_id = %s", (r_id,))

                print("About to update donations for R_id", r_id)
                cursor.execute("UPDATE donations SET status = 'completed' , approval = 'Approved' WHERE R_id = %s", (r_id,))
                print("Donations updated:", cursor.rowcount)

                connection.commit()
                return jsonify(success=True, message="Request verified and marked as completed.")

    except mysql.connector.Error as err:
        print(f"Database Error in admin_verify_and_complete_request: {err}")
        return jsonify(success=False, message="Database error. Please try again."), 500
    except Exception as e:
        print(f"Error in admin_verify_and_complete_request: {e}")
        return jsonify(success=False, message="An unexpected error occurred."), 500

@app.route('/admin/add_emergency_contact', methods=['POST'])
def add_emergency_contact():
    data = request.get_json()
    name = data.get('name')
    contact = data.get('contact')
    loc = data.get('loc')
    # Add more fields as needed

    try:
        with get_db_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO user (name, email, role, address, status) VALUES (%s, %s, 'emergency', %s, 'active')",
                (name, f"{contact}@emergency.local", loc)
            )
            u_id = cursor.lastrowid
            cursor.execute(
                "INSERT INTO emergencycontact (U_id, name, contact, loc) VALUES (%s, %s, %s, %s)",
                (u_id, name, contact, loc)
            )
            conn.commit()
            cursor.close()
        return jsonify(success=True)
    except Exception as e:
        print("Error adding emergency contact:", e)
        return jsonify(success=False, message=str(e)), 500

@app.route('/admin/get_emergency_contacts')
def get_emergency_contacts():
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("SELECT * FROM emergencycontact")
                contacts = cursor.fetchall()
                return jsonify(success=True, contacts=contacts)
    except Exception as e:
        return jsonify(success=False, message=str(e)), 500
    
@app.route('/admin/get_emergency_contact_details/<int:contact_id>')
def get_emergency_contact_details(contact_id):
    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                cursor.execute("SELECT * FROM emergencycontact WHERE C_id = %s", (contact_id,))
                contact = cursor.fetchone()
                if not contact:
                    return jsonify(success=False, message="Contact not found")
                return jsonify(success=True, contact=contact)
    except Exception as e:
        return jsonify(success=False, message=str(e)), 500
    
@app.route('/admin/update_emergency_contact_rid', methods=['POST'])
def update_emergency_contact_rid():
    data = request.json
    contact_id = data.get('contact_id')
    help_request_id = data.get('help_request_id')

    if not contact_id or not help_request_id:
        return jsonify(success=False, message="Missing contact_id or help_request_id")

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            UPDATE emergencycontact
            SET R_id = %s
            WHERE contact_id = %s
        """, (help_request_id, contact_id))
        conn.commit()
        return jsonify(success=True, message="R_id updated successfully")
    except Exception as e:
        conn.rollback()
        return jsonify(success=False, message=f"Database error: {e}")
    finally:
        cursor.close()
        conn.close()

@app.route('/admin/reject_request/<int:request_id>', methods=['POST'])
def reject_request(request_id):
    if 'A_id' not in session or session.get('role') != 'admin':
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Update request status to rejected
                cursor.execute("""
                    UPDATE helprequests 
                    SET status = 'rejected' 
                    WHERE R_id = %s
                """, (request_id,))

                cursor.execute("UPDATE assignment SET status = 'rejected' WHERE R_id = %s", (request_id,))
                
                # Create notification for requester
                cursor.execute("""
                    SELECT U_id FROM helprequests WHERE R_id = %s
                """, (request_id,))
                requester = cursor.fetchone()
                
                if requester:
                    notification_msg = f"Your request #{request_id} has been rejected by an admin."
                    cursor.execute("""
                        INSERT INTO notifications (U_id, R_id, msg, status)
                        VALUES (%s, %s, %s, 'unread')
                    """, (requester['U_id'], request_id, notification_msg))
                
                connection.commit()
                return jsonify({'success': True, 'message': 'Request rejected successfully'})
                
    except Exception as e:
        print(f"Error rejecting request: {str(e)}")
        import traceback
        print(traceback.format_exc())
        return jsonify({'success': False, 'message': str(e)}), 500
    
@app.route('/admin/add_volunteer_donor', methods=['POST'])
def add_volunteer_donor():
    if 'A_id' not in session:
        return jsonify({'success': False, 'message': 'Not authorized'}), 401

    data = request.get_json()
    name = data.get('name')
    email = data.get('email')
    password=data.get('password')
    role = data.get('role')
    address = data.get('address', '')
    # You can add more fields as needed

    if not all([name, email, password, role]):
        return jsonify({'success': False, 'message': 'Missing required fields'}), 400

    hashed_password = generate_password_hash(password)

    try:
        with get_db_connection() as connection:
            with get_cursor(connection) as cursor:
                # Check if email already exists
                cursor.execute("SELECT 1 FROM user WHERE email = %s", (email,))
                if cursor.fetchone():
                    return jsonify({'success': False, 'message': 'Email already registered'}), 400
                cursor.execute("""
                    INSERT INTO user (name, email, password, role, address)
                    VALUES (%s, %s, %s, %s, %s)
                """, (name, email, hashed_password, role, address))
                connection.commit()
                return jsonify({'success': True, 'message': 'Volunteer/Donor added successfully'})
    except Exception as e:
        print("Error adding volunteer/donor:", e)
        return jsonify({'success': False, 'message': 'Database error'}), 500
    
@app.route('/admin/fix_emergencycontact_uid')
def fix_emergencycontact_uid():
    try:
        with get_db_connection() as conn:
            with get_cursor(conn) as cursor:
                cursor.execute("SELECT C_id, name, contact, loc FROM emergencycontact WHERE U_id IS NULL")
                contacts = cursor.fetchall()
                count = 0
                for contact in contacts:
                    name = contact['name']
                    email = f"{contact['contact']}@emergency.local"
                    loc = contact['loc']
                    # Create user
                    cursor.execute(
                        "INSERT INTO user (name, email, role, address, status) VALUES (%s, %s, 'emergency', %s, 'active')",
                        (name, email, loc)
                    )
                    u_id = cursor.lastrowid
                    # Update emergencycontact with new U_id
                    cursor.execute(
                        "UPDATE emergencycontact SET U_id = %s WHERE C_id = %s",
                        (u_id, contact['C_id'])
                    )
                    count += 1
                conn.commit()
        return f"Automated linking complete. {count} emergency contacts updated."
    except Exception as e:
        return f"Error: {e}", 500

# Store tokens temporarily
reset_tokens = {}

@app.route('/forgot-password', methods=['POST'])
def send_reset_email():

    email = request.form.get('email').strip().lower()

    user_type = None
    user_id = None

    with get_db_connection() as connection:
        with get_cursor(connection) as cursor:
            cursor.execute("SELECT U_id FROM user WHERE email = %s", (email,))
            user = cursor.fetchone()
            if user:
                user_type = 'user'
                user_id = user['U_id']
            else:
                # Check admin table
                cursor.execute("SELECT A_id FROM admin WHERE email = %s", (email,))
                admin = cursor.fetchone()
                if admin:
                    user_type = 'admin'
                    user_id = admin['A_id']


            if not user_type:
                flash("No account found with that email.", "error")
                return redirect('/forgot-password')

            # Generate secure token
            token = secrets.token_urlsafe(16)
            reset_tokens[token] = {'email': email, 'type': user_type}  # Store in memory

            reset_link = f"http://localhost:5000/reset-password/{token}"

            # Send email using smtplib
            try:
                msg = MIMEText(f"Click the following link to reset your HorizonHope password:\n{reset_link}")
                msg['Subject'] = "HorizonHope - Password Reset"
                msg['From'] = "farheenkhan1321@gmail.com"
                msg['To'] = email

                app_password = "bqds czvg faja lhhn"
                with smtplib.SMTP('smtp.gmail.com', 587) as smtp:
                    smtp.ehlo()
                    smtp.starttls()
                    smtp.login("farheenkhan1321@gmail.com", app_password)
                    smtp.sendmail(msg['From'], [msg['To']], msg.as_string())

                flash("Password reset link has been sent to your email.", "success")
                return redirect('/forgot-password')

            except Exception as e:
                print("Email error:", e)
                flash("Failed to send email. Try again.", "error")
                return redirect('/forgot-password')

@app.route('/reset-password/<token>', methods=['GET', 'POST'])
def reset_password(token):
    token_data = reset_tokens.get(token)

    if not token_data:
        flash("This password reset link is invalid or has expired.", "error")
        return redirect('/forgot-password')
    
    email = token_data['email']
    user_type = token_data['type']

    if request.method == 'POST':
        new_password = request.form.get('new_password')
        confirm_password = request.form.get('confirm_password')

        if new_password != confirm_password:
            flash("Passwords do not match.", "error")
            return redirect(request.url)

        if len(new_password) < 8 or not any(c.isdigit() for c in new_password):
            flash("Password must be at least 8 characters and include a number.", "error")
            return redirect(request.url)

        # Hash and update password in DB

        try:
            with get_db_connection() as connection:
                with get_cursor(connection) as cursor:
                    if user_type == 'user':
                        cursor.execute("UPDATE user SET password = %s WHERE email = %s", (new_password, email))
                    elif user_type == 'admin':
                        cursor.execute("UPDATE admin SET password = %s WHERE email = %s", (new_password, email))  # Admin passwords are not hashed in your schema
                    connection.commit()

            # Remove used token
            reset_tokens.pop(token, None)
            flash("Password has been reset successfully.", "success")
            return redirect('/login')

        except Exception as e:
            print("Password reset error:", e)
            flash("Something went wrong. Please try again.", "error")
            return redirect(request.url)

    return render_template('reset_password.html')


if __name__ == '__main__':
    app.run(debug=True)
