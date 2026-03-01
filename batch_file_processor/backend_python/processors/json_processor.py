import json
import os


def _traverse(obj, depth, stats):
    """Recursively collect object count, key set, and max depth."""
    if depth > stats['max_depth']:
        stats['max_depth'] = depth
    if isinstance(obj, list):
        for item in obj:
            _traverse(item, depth + 1, stats)
    elif isinstance(obj, dict):
        stats['object_count'] += 1
        for k, v in obj.items():
            stats['keys'].add(k)
            _traverse(v, depth + 1, stats)


def process_json(file_path: str, file_id: str) -> dict:
    """
    Reads a JSON file, validates, deduplicates array items, cleans nulls → 'Unknown',
    trims strings, writes a processed output file, and returns a result dict
    compatible with the Node.js jsonProcessor output shape.
    """
    with open(file_path, 'r', encoding='utf-8', errors='replace') as f:
        raw = f.read()

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f'Invalid JSON structure: {e}')

    is_array = isinstance(parsed, list)
    cleaned_data = parsed

    if is_array:
        # Deduplicate and clean nulls/whitespace
        unique_records = []
        seen_hashes = set()
        for item in parsed:
            key = json.dumps(item, sort_keys=True, default=str)
            if key not in seen_hashes:
                seen_hashes.add(key)
                if isinstance(item, dict):
                    cleaned_item = {}
                    for k, v in item.items():
                        if v is None:
                            cleaned_item[k] = 'Unknown'
                        elif isinstance(v, str):
                            cleaned_item[k] = v.strip()
                        else:
                            cleaned_item[k] = v
                else:
                    cleaned_item = item
                unique_records.append(cleaned_item)
        cleaned_data = unique_records

    # --- STATS via traversal ---
    stats = {'max_depth': 0, 'object_count': 0, 'keys': set()}
    _traverse(cleaned_data, 1, stats)

    # --- WRITE PROCESSED FILE ---
    output_path = os.path.join(os.path.dirname(file_path), f'processed_{file_id}.json')
    with open(output_path, 'w', encoding='utf-8') as out_f:
        json.dump(cleaned_data, out_f, indent=2)

    records_to_store = cleaned_data if is_array else [cleaned_data]
    total_rows = len(cleaned_data) if is_array else 1
    rows_before = len(parsed) if is_array else 1

    return {
        'total_rows': total_rows,
        'rows_before': rows_before,
        'is_valid': True,
        'total_objects': stats['object_count'],
        'extracted_keys': list(stats['keys'])[:50],
        'nested_levels': stats['max_depth'],
        'records': records_to_store,
    }
