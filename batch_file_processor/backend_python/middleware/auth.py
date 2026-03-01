import jwt
import os
from functools import wraps
from flask import request, jsonify, g
from dotenv import load_dotenv

load_dotenv()

JWT_SECRET = os.getenv('JWT_SECRET', 'secret')


def token_required(f):
    """Decorator that verifies the Bearer JWT token and attaches the user payload to g.user."""
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization', '')

        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'error': 'No token provided, authorization denied'}), 401

        token = auth_header.split(' ')[1]

        try:
            decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
            g.user = decoded
        except jwt.ExpiredSignatureError:
            return jsonify({'error': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'error': 'Token is not valid'}), 401

        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    """Decorator that requires the current user to have the 'admin' role.
    Must be used after token_required."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if not g.get('user') or g.user.get('role') != 'admin':
            return jsonify({'error': 'Access denied, admin only'}), 403
        return f(*args, **kwargs)
    return decorated
