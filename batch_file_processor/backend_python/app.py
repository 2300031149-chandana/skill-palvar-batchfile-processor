"""
app.py — Flask application entry point.
"""
import os
from flask import Flask, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

from routes.auth_routes import auth_bp
from routes.file_routes import file_bp
from routes.dashboard_routes import dashboard_bp


def create_app():
    app = Flask(__name__)
    CORS(app)

    # Folder to store uploaded files
    UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), 'uploads')
    os.makedirs(UPLOAD_FOLDER, exist_ok=True)
    app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

    # Register blueprints
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(file_bp, url_prefix='/api/files')
    app.register_blueprint(dashboard_bp, url_prefix='/api/dashboard')

    @app.route('/')
    def index():
        return jsonify({'message': 'Batch File Processor API is running'})

    @app.errorhandler(Exception)
    def global_error_handler(err):
        print(f'Unhandled error: {err}')
        return jsonify({'error': 'Something went wrong!', 'details': str(err)}), 500

    return app


if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    app = create_app()

    # Test DB connection before starting
    from config.db import get_connection
    try:
        conn = get_connection()
        conn.close()
        print('[OK] MySQL Database connected successfully')
    except Exception as e:
        print(f'[ERROR] Database connection failed: {e}')
        import sys
        sys.exit(1)

    print(f'[START] Server running on port {port}')
    app.run(host='0.0.0.0', port=port, debug=False)