import bcrypt
import jwt
import os
from datetime import datetime, timedelta, timezone
from flask import request, jsonify, g
from config.db import get_connection

JWT_SECRET = os.getenv('JWT_SECRET', 'secret')


def register():
    data = request.get_json() or {}
    username = data.get('username', '').strip()
    email = data.get('email', '').strip()
    password = data.get('password', '')
    role = data.get('role', 'user')

    if not username or not email or not password:
        return jsonify({'error': 'Please provide username, email and password'}), 400

    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                'SELECT id FROM users WHERE email = %s OR username = %s',
                (email, username)
            )
            if cursor.fetchone():
                return jsonify({'error': 'User already exists'}), 400

            user_role = 'admin' if role == 'admin' else 'user'
            password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')

            cursor.execute(
                'INSERT INTO users (username, email, password_hash, role) VALUES (%s, %s, %s, %s)',
                (username, email, password_hash, user_role)
            )
            user_id = cursor.lastrowid

        token = jwt.encode(
            {
                'id': user_id,
                'username': username,
                'role': user_role,
                'exp': datetime.now(tz=timezone.utc) + timedelta(days=1),
            },
            JWT_SECRET,
            algorithm='HS256',
        )

        return jsonify({
            'message': 'User registered successfully',
            'token': token,
            'user': {'id': user_id, 'username': username, 'email': email, 'role': user_role},
        }), 201

    except Exception as e:
        print(f'Registration error: {e}')
        return jsonify({'error': 'Server error during registration'}), 500
    finally:
        conn.close()


def login():
    data = request.get_json() or {}
    email = data.get('email', '').strip()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'error': 'Please provide email and password'}), 400

    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute('SELECT * FROM users WHERE email = %s', (email,))
            user = cursor.fetchone()

        if not user:
            return jsonify({'error': 'Invalid credentials'}), 401

        if not bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8')):
            return jsonify({'error': 'Invalid credentials'}), 401

        token = jwt.encode(
            {
                'id': user['id'],
                'username': user['username'],
                'role': user['role'],
                'exp': datetime.now(tz=timezone.utc) + timedelta(days=1),
            },
            JWT_SECRET,
            algorithm='HS256',
        )

        return jsonify({
            'message': 'Logged in successfully',
            'token': token,
            'user': {
                'id': user['id'],
                'username': user['username'],
                'email': user['email'],
                'role': user['role'],
            },
        })

    except Exception as e:
        print(f'Login error: {e}')
        return jsonify({'error': 'Server error during login'}), 500
    finally:
        conn.close()


def get_me():
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                'SELECT id, username, email, role, created_at FROM users WHERE id = %s',
                (g.user['id'],)
            )
            user = cursor.fetchone()

        if not user:
            return jsonify({'error': 'User not found'}), 404

        # Serialize datetime for JSON
        if user.get('created_at') and hasattr(user['created_at'], 'isoformat'):
            user['created_at'] = user['created_at'].isoformat()

        return jsonify(user)

    except Exception as e:
        print(f'Get me error: {e}')
        return jsonify({'error': 'Server error'}), 500
    finally:
        conn.close()
