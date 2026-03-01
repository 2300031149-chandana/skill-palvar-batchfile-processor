import json
from datetime import date
from flask import jsonify
from config.db import get_connection


def get_stats():
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            # Total files
            cursor.execute('SELECT COUNT(*) as count FROM uploaded_files')
            total_files = cursor.fetchone()['count']

            # Total rows processed
            cursor.execute('SELECT SUM(total_rows) as total FROM uploaded_files')
            row = cursor.fetchone()
            total_rows = row['total'] or 0

            # Files by type
            cursor.execute(
                'SELECT file_type, COUNT(*) as count FROM uploaded_files GROUP BY file_type'
            )
            type_rows = cursor.fetchall()
            file_type_distribution = [
                {'name': r['file_type'].upper(), 'value': r['count']}
                for r in type_rows
            ]

            # Upload trend: last 7 days
            cursor.execute("""
                SELECT DATE(upload_time) as date, COUNT(*) as count
                FROM uploaded_files
                WHERE upload_time >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
                GROUP BY DATE(upload_time)
                ORDER BY date ASC
            """)
            trend_rows = cursor.fetchall()
            upload_trends = []
            for r in trend_rows:
                d = r['date']
                if isinstance(d, date):
                    try:
                        label = d.strftime('%b %-d')
                    except ValueError:
                        label = f"{d.strftime('%b')} {d.day}"
                else:
                    label = str(d)
                upload_trends.append({'date': label, 'uploads': r['count']})

            # Per-file preprocessing stats: rows before and after preprocessing
            # Reads rows_before from result_data JSON in processed_results table
            cursor.execute("""
                SELECT
                    uf.file_id,
                    uf.file_name,
                    uf.file_type,
                    uf.total_rows      AS rows_after,
                    uf.processed_status,
                    pr.result_data
                FROM uploaded_files uf
                LEFT JOIN processed_results pr ON uf.file_id = pr.file_id
                WHERE uf.processed_status = 'done'
                ORDER BY uf.upload_time DESC
                LIMIT 20
            """)
            file_rows = cursor.fetchall()

            preprocessing_stats = []
            for r in file_rows:
                rows_before = None
                if r.get('result_data'):
                    try:
                        rd = r['result_data']
                        if isinstance(rd, str):
                            rd = json.loads(rd)
                        rows_before = rd.get('rows_before')
                    except Exception:
                        pass

                rows_after = r['rows_after'] or 0
                rows_removed = (rows_before - rows_after) if rows_before is not None else None

                preprocessing_stats.append({
                    'file_id': r['file_id'],
                    'file_name': r['file_name'],
                    'file_type': r['file_type'],
                    'rows_before': rows_before,
                    'rows_after': rows_after,
                    'rows_removed': rows_removed,
                })

        return jsonify({
            'totalFiles': total_files,
            'totalRows': total_rows,
            'fileTypeDistribution': file_type_distribution,
            'uploadTrends': upload_trends,
            'preprocessingStats': preprocessing_stats,
        })

    except Exception as e:
        print(f'Dashboard stats error: {e}')
        return jsonify({'error': 'Failed to fetch dashboard stats'}), 500
    finally:
        conn.close()
