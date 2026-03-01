"""
backfill_rows_before.py
Run once to re-process all uploaded files and inject rows_before into
their stored result_data in processed_results.
"""
import json, sys, os

sys.path.insert(0, '.')
from config.db import get_connection
from processors.csv_processor import process_csv
from processors.txt_processor import process_txt
from processors.json_processor import process_json
from processors.excel_processor import process_excel

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), 'uploads')

def _get_file_path(file_id: str, file_name: str) -> str | None:
    """Find the uploaded file on disk."""
    safe_prefix = f"{file_id}_"
    if os.path.isdir(UPLOAD_DIR):
        for f in os.listdir(UPLOAD_DIR):
            if f.startswith(safe_prefix):
                return os.path.join(UPLOAD_DIR, f)
    return None

def _reprocess(file_id: str, file_type: str, file_path: str) -> int | None:
    try:
        if file_type == 'csv':
            res = process_csv(file_path, file_id)
        elif file_type == 'txt':
            res = process_txt(file_path, file_id)
        elif file_type == 'excel':
            res = process_excel(file_path, file_id)
        else:
            res = process_json(file_path, file_id)
        return res.get('rows_before')
    except Exception as e:
        print(f"    [WARN] reprocess failed: {e}")
        return None

def main():
    conn = get_connection()
    updated = 0
    skipped = 0
    failed  = 0

    with conn.cursor() as cur:
        cur.execute("""
            SELECT uf.file_id, uf.file_name, uf.file_type, pr.result_data
            FROM uploaded_files uf
            JOIN processed_results pr ON uf.file_id = pr.file_id
            WHERE uf.processed_status = 'done'
        """)
        rows = cur.fetchall()

    print(f"Found {len(rows)} processed file(s) to check.")

    for r in rows:
        file_id   = r['file_id']
        file_name = r['file_name']
        file_type = r['file_type']

        rd = r['result_data']
        if isinstance(rd, str):
            rd = json.loads(rd)

        if rd and rd.get('rows_before') is not None:
            print(f"  [SKIP] {file_name} — already has rows_before={rd['rows_before']}")
            skipped += 1
            continue

        # Find the file on disk
        file_path = _get_file_path(file_id, file_name)
        if not file_path:
            print(f"  [MISS] {file_name} — file not found on disk, skipping")
            failed += 1
            continue

        rows_before = _reprocess(file_id, file_type, file_path)
        if rows_before is None:
            print(f"  [FAIL] {file_name} — could not extract rows_before")
            failed += 1
            continue

        # Patch result_data with rows_before
        if rd is None:
            rd = {}
        rd['rows_before'] = rows_before

        with conn.cursor() as cur:
            cur.execute(
                "UPDATE processed_results SET result_data = %s WHERE file_id = %s",
                (json.dumps(rd, default=str), file_id)
            )
        conn.commit()
        print(f"  [OK]   {file_name} — rows_before={rows_before}")
        updated += 1

    conn.close()
    print(f"\nDone. updated={updated}  skipped={skipped}  failed={failed}")

if __name__ == '__main__':
    main()
