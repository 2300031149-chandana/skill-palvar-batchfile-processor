import csv
import os


def process_csv(file_path: str, file_id: str) -> dict:
    """
    Reads a CSV file, cleans it (dedup, fill missing values, trim whitespace),
    computes column statistics, writes a processed output file, and returns
    a result dict compatible with the Node.js csvProcessor output shape.
    """
    raw_records = []
    headers = []

    # --- READ ---
    with open(file_path, newline='', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        # Clean headers (strip whitespace, drop empty)
        headers = [h.strip() for h in (reader.fieldnames or []) if h.strip()]
        for row in reader:
            raw_records.append(row)

    # --- DEDUPLICATION ---
    unique_records = []
    seen_hashes = set()
    for row in raw_records:
        key = str({h: row.get(h, '') for h in headers})
        if key not in seen_hashes:
            seen_hashes.add(key)
            unique_records.append(row)

    # --- IDENTIFY NUMERIC COLUMNS ---
    numeric_columns = {
        h: {'sum': 0.0, 'count': 0, 'min': None, 'max': None, 'is_numeric': True}
        for h in headers
    }
    for row in unique_records:
        for h in headers:
            val = row.get(h, '').strip() if isinstance(row.get(h, ''), str) else str(row.get(h, ''))
            if numeric_columns[h]['is_numeric']:
                if val not in ('', None):
                    try:
                        float(val)
                    except (ValueError, TypeError):
                        numeric_columns[h]['is_numeric'] = False

    # --- CLEAN AND COMPUTE STATS ---
    cleaned_records = []
    for row in unique_records:
        clean_row = {}
        for h in headers:
            val = row.get(h, '')
            if isinstance(val, str):
                val = val.strip()

            if numeric_columns[h]['is_numeric']:
                # Missing numeric → 0
                try:
                    num_val = float(val) if val not in ('', None) else 0.0
                except (ValueError, TypeError):
                    num_val = 0.0
                clean_row[h] = num_val
                # Accumulate stats
                nc = numeric_columns[h]
                nc['sum'] += num_val
                nc['count'] += 1
                if nc['min'] is None or num_val < nc['min']:
                    nc['min'] = num_val
                if nc['max'] is None or num_val > nc['max']:
                    nc['max'] = num_val
            else:
                # Missing string → Unknown
                clean_row[h] = val if val not in ('', None) else 'Unknown'

        cleaned_records.append(clean_row)

    # --- SUMMARY STATS ---
    summary = {}
    for h in headers:
        nc = numeric_columns[h]
        if nc['is_numeric'] and nc['count'] > 0:
            summary[h] = {
                'total': nc['sum'],
                'average': nc['sum'] / nc['count'],
                'min': nc['min'],
                'max': nc['max'],
            }

    # --- WRITE PROCESSED FILE ---
    output_path = os.path.join(os.path.dirname(file_path), f'processed_{file_id}.csv')
    if cleaned_records:
        with open(output_path, 'w', newline='', encoding='utf-8') as out_f:
            writer = csv.DictWriter(out_f, fieldnames=headers)
            writer.writeheader()
            writer.writerows(cleaned_records)

    return {
        'total_rows': len(cleaned_records),
        'rows_before': len(raw_records),
        'columns_count': len(headers),
        'headers': headers,
        'summary': summary,
        'records': cleaned_records,
    }
