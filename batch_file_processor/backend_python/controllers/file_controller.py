import csv
import io
import json
import os
import uuid
import threading
from datetime import datetime
from flask import request, jsonify, g, Response
from werkzeug.utils import secure_filename

from config.db import get_connection
from middleware.upload import validate_upload
from processors.csv_processor import process_csv
from processors.txt_processor import process_txt
from processors.json_processor import process_json
from processors.excel_processor import process_excel
from processors.global_processor import merge_and_clean_globally

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), '..', 'uploads')
os.makedirs(UPLOAD_DIR, exist_ok=True)


def _get_file_type(filename: str) -> str:
    ext = os.path.splitext(filename)[1].lower()
    if ext == '.csv':
        return 'csv'
    if ext == '.json':
        return 'json'
    if ext in ('.xlsx', '.xls'):
        return 'excel'
    return 'txt'


def _serialize_row(row: dict) -> dict:
    """Convert datetime/date values in a DB row dict to ISO strings."""
    result = {}
    for k, v in row.items():
        if hasattr(v, 'isoformat'):
            result[k] = v.isoformat()
        else:
            result[k] = v
    return result


# ---------------------------------------------------------------------------
# Background file processing (equivalent to async processAndSaveFile in JS)
# ---------------------------------------------------------------------------

def _process_and_save(file_id: str, file_path: str, file_type: str):
    """Runs in a background thread after the HTTP response has been sent."""
    conn = get_connection()
    try:
        if file_type == 'csv':
            result_data = process_csv(file_path, file_id)
            total_rows = result_data['total_rows']
        elif file_type == 'txt':
            result_data = process_txt(file_path, file_id)
            total_rows = result_data['line_count']
        elif file_type == 'excel':
            result_data = process_excel(file_path, file_id)
            total_rows = result_data['total_rows']
        else:
            result_data = process_json(file_path, file_id)
            total_rows = result_data['total_rows']

        with conn.cursor() as cursor:
            # Store up to 500 cleaned records
            records = result_data.get('records', [])
            if records:
                records_to_store = records[:500]
                cursor.execute(
                    'INSERT INTO file_records (file_id, record_data) VALUES (%s, %s)',
                    (file_id, json.dumps(records_to_store))
                )

            # Save full result
            cursor.execute(
                'INSERT INTO processed_results (file_id, result_data) VALUES (%s, %s)',
                (file_id, json.dumps(result_data))
            )

            # Mark done
            cursor.execute(
                "UPDATE uploaded_files SET processed_status = 'done', total_rows = %s WHERE file_id = %s",
                (total_rows, file_id)
            )

    except Exception as e:
        print(f'Processing error for {file_id}: {e}')
        try:
            with conn.cursor() as cursor:
                cursor.execute(
                    "UPDATE uploaded_files SET processed_status = 'error' WHERE file_id = %s",
                    (file_id,)
                )
        except Exception:
            pass
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# Route handlers
# ---------------------------------------------------------------------------

def upload_file():
    file = request.files.get('file')
    valid, err = validate_upload(file)
    if not valid:
        return err

    file_id = str(uuid.uuid4())
    original_name = file.filename
    file_type = _get_file_type(original_name)

    # Save file to disk
    safe_name = secure_filename(original_name)
    unique_filename = f"{file_id}_{safe_name}"
    save_path = os.path.join(UPLOAD_DIR, unique_filename)
    file.seek(0)
    file_bytes = file.read()
    file_size = len(file_bytes)
    with open(save_path, 'wb') as f:
        f.write(file_bytes)

    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """INSERT INTO uploaded_files
                   (file_id, user_id, file_name, file_type, file_size, processed_status)
                   VALUES (%s, %s, %s, %s, %s, 'processing')""",
                (file_id, g.user['id'], original_name, file_type, file_size)
            )
    finally:
        conn.close()

    # Start background processing
    t = threading.Thread(target=_process_and_save, args=(file_id, save_path, file_type), daemon=True)
    t.start()

    return jsonify({'message': 'File uploaded and is being processed', 'fileId': file_id}), 202


def get_files():
    search = request.args.get('search', '')
    file_type = request.args.get('type', 'all')
    page = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 10))
    offset = (page - 1) * limit

    base_where = 'WHERE 1=1'
    params = []

    if g.user.get('role') != 'admin':
        base_where += ' AND user_id = %s'
        params.append(g.user['id'])

    if search:
        base_where += ' AND file_name LIKE %s'
        params.append(f'%{search}%')

    if file_type != 'all':
        base_where += ' AND file_type = %s'
        params.append(file_type)

    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                f'SELECT COUNT(*) as count FROM uploaded_files {base_where}',
                params
            )
            total_items = cursor.fetchone()['count']

            cursor.execute(
                f"""SELECT file_id, file_name, file_type, file_size, upload_time,
                           processed_status, total_rows
                    FROM uploaded_files {base_where}
                    ORDER BY upload_time DESC
                    LIMIT %s OFFSET %s""",
                params + [limit, offset]
            )
            files = [_serialize_row(r) for r in cursor.fetchall()]

        return jsonify({
            'files': files,
            'pagination': {
                'totalItems': total_items,
                'totalPages': -(-total_items // limit),  # ceil division
                'currentPage': page,
            }
        })

    except Exception as e:
        print(f'Get files error: {e}')
        return jsonify({'error': 'Failed to fetch files'}), 500
    finally:
        conn.close()


def get_file_details(file_id: str):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute('SELECT * FROM uploaded_files WHERE file_id = %s', (file_id,))
            file_row = cursor.fetchone()

        if not file_row:
            return jsonify({'error': 'File not found'}), 404

        if g.user.get('role') != 'admin' and file_row['user_id'] != g.user['id']:
            return jsonify({'error': 'Access denied'}), 403

        with conn.cursor() as cursor:
            cursor.execute('SELECT result_data FROM processed_results WHERE file_id = %s', (file_id,))
            result_row = cursor.fetchone()

        result_data = result_row['result_data'] if result_row else None
        if isinstance(result_data, str):
            result_data = json.loads(result_data)

        return jsonify({
            'file': _serialize_row(file_row),
            'results': result_data,
        })

    except Exception as e:
        print(f'Get file details error: {e}')
        return jsonify({'error': 'Failed to fetch details'}), 500
    finally:
        conn.close()


def delete_file(file_id: str):
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute('SELECT * FROM uploaded_files WHERE file_id = %s', (file_id,))
            file_row = cursor.fetchone()

        if not file_row:
            return jsonify({'error': 'File not found'}), 404

        if g.user.get('role') != 'admin' and file_row['user_id'] != g.user['id']:
            return jsonify({'error': 'Access denied'}), 403

        with conn.cursor() as cursor:
            cursor.execute('DELETE FROM uploaded_files WHERE file_id = %s', (file_id,))

        return jsonify({'message': 'File deleted successfully'})

    except Exception as e:
        print(f'Delete file error: {e}')
        return jsonify({'error': 'Failed to delete file'}), 500
    finally:
        conn.close()


def _build_csv(data: list) -> str:
    if not data:
        return ''
    # Collect the union of all field names across every row (handles mixed schemas)
    seen_fields: dict = {}
    for row in data:
        for k in row.keys():
            if k not in seen_fields:
                seen_fields[k] = True
    fields = list(seen_fields.keys())

    output = io.StringIO()
    writer = csv.DictWriter(
        output,
        fieldnames=fields,
        extrasaction='ignore',
        lineterminator='\r\n',
        restval='',          # empty string for missing columns
    )
    writer.writeheader()
    writer.writerows(data)
    return output.getvalue()


def _build_txt(data: list) -> str:
    if not data:
        return ''
    lines = ['\t'.join(str(v) for v in row.values()) for row in data]
    return '\n'.join(lines)


def download_file(file_id: str):
    fmt = request.args.get('format', 'json').lower()

    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute('SELECT * FROM uploaded_files WHERE file_id = %s', (file_id,))
            file_row = cursor.fetchone()

        if not file_row:
            return jsonify({'error': 'File not found'}), 404

        if g.user.get('role') != 'admin' and file_row['user_id'] != g.user['id']:
            return jsonify({'error': 'Access denied'}), 403

        base_name = os.path.splitext(file_row['file_name'])[0]

        with conn.cursor() as cursor:
            cursor.execute('SELECT record_data FROM file_records WHERE file_id = %s', (file_id,))
            record_row = cursor.fetchone()

        if not record_row:
            return jsonify({'error': 'Processed data not found for format conversion'}), 404

        data = record_row['record_data']
        if isinstance(data, str):
            data = json.loads(data)
        if not isinstance(data, list):
            data = [data]

        if fmt == 'csv':
            if not data:
                return jsonify({'error': 'No data to export'}), 400
            csv_content = _build_csv(data)
            return Response(
                csv_content,
                mimetype='text/csv',
                headers={'Content-Disposition': f'attachment; filename="cleaned_{base_name}.csv"'}
            )
        elif fmt == 'txt':
            if not data:
                return jsonify({'error': 'No data to export'}), 400
            txt_content = _build_txt(data)
            return Response(
                txt_content,
                mimetype='text/plain',
                headers={'Content-Disposition': f'attachment; filename="cleaned_{base_name}.txt"'}
            )
        else:
            json_content = json.dumps(data, indent=2)
            return Response(
                json_content,
                mimetype='application/json',
                headers={'Content-Disposition': f'attachment; filename="cleaned_{base_name}.json"'}
            )

    except Exception as e:
        print(f'Download file error: {e}')
        return jsonify({'error': 'Failed to format and download file'}), 500
    finally:
        conn.close()


def export_multiple_files():
    body = request.get_json() or {}
    file_ids = body.get('fileIds', [])

    if not isinstance(file_ids, list) or len(file_ids) == 0:
        return jsonify({'error': 'Please select at least one file to export.'}), 400

    conn = get_connection()
    try:
        placeholders = ','.join(['%s'] * len(file_ids))

        with conn.cursor() as cursor:
            cursor.execute(
                f'SELECT file_id, user_id FROM uploaded_files WHERE file_id IN ({placeholders})',
                file_ids
            )
            files = cursor.fetchall()

        if not files:
            return jsonify({'error': 'Selected files not found'}), 404

        if g.user.get('role') != 'admin':
            if any(f['user_id'] != g.user['id'] for f in files):
                return jsonify({'error': 'Access denied for one or more files'}), 403

        with conn.cursor() as cursor:
            cursor.execute(
                f'SELECT file_id, record_data FROM file_records WHERE file_id IN ({placeholders})',
                file_ids
            )
            records = cursor.fetchall()

        if not records:
            return jsonify({'error': 'No processed data found for the selected files.'}), 404

        # Group records by file_id
        file_map = {}
        for row in records:
            fid = row['file_id']
            data = row['record_data']
            if isinstance(data, str):
                try:
                    data = json.loads(data)
                except Exception:
                    data = []
            if not isinstance(data, list):
                data = [data]
            if fid not in file_map:
                file_map[fid] = []
            file_map[fid].extend(data)

        all_parsed_arrays = list(file_map.values())
        # Preprocess, normalise, merge, and deduplicate across all formats
        final_dataset = merge_and_clean_globally(all_parsed_arrays)

        if not final_dataset:
            return jsonify({'error': 'Resulting merged dataset is empty after data cleaning.'}), 400

        base_name = f'merged_export_{int(datetime.now().timestamp() * 1000)}'

        # Always output as CSV
        csv_content = _build_csv(final_dataset)
        return Response(
            csv_content,
            mimetype='text/csv',
            headers={'Content-Disposition': f'attachment; filename="{base_name}.csv"'}
        )

    except Exception as e:
        print(f'Export multiple files error: {e}')
        return jsonify({'error': 'Failed to merge and export files'}), 500
    finally:
        conn.close()


