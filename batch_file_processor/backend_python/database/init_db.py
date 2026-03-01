"""
init_db.py — Run once to create the database, tables, and seed the admin user.
Usage:  python database/init_db.py
"""
import os
import sys
import bcrypt
import pymysql
from pathlib import Path
from dotenv import load_dotenv

# Load .env from the backend_python root
load_dotenv(dotenv_path=Path(__file__).parent.parent / '.env')


def init_db():
    print('Connecting to MySQL...')
    conn = pymysql.connect(
        host=os.getenv('DB_HOST', 'localhost'),
        user=os.getenv('DB_USER', 'root'),
        password=os.getenv('DB_PASSWORD', ''),
        charset='utf8mb4',
        autocommit=True,
    )

    try:
        print('Creating database and tables...')
        schema_path = Path(__file__).parent / 'schema.sql'
        schema_sql = schema_path.read_text(encoding='utf-8')

        # Split on semicolons, skip empty statements
        statements = [s.strip() for s in schema_sql.split(';') if s.strip()]

        with conn.cursor() as cursor:
            for stmt in statements:
                cursor.execute(stmt)

        print('Seeding admin user...')
        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute('USE batch_processor')
            cursor.execute('SELECT * FROM users WHERE email = %s', ('admin@example.com',))
            existing = cursor.fetchone()

            if not existing:
                password_hash = bcrypt.hashpw(b'admin123', bcrypt.gensalt(10)).decode('utf-8')
                cursor.execute(
                    'INSERT INTO users (username, email, password_hash, role) VALUES (%s, %s, %s, %s)',
                    ('admin', 'admin@example.com', password_hash, 'admin')
                )
                print('Admin user created (admin@example.com / admin123)')
            else:
                print('Admin user already exists.')

        print('✅ Database initialization complete!')

    except Exception as e:
        print(f'❌ Error initializing database: {e}')
        sys.exit(1)
    finally:
        conn.close()


if __name__ == '__main__':
    init_db()
