import re
import io
import os
from collections import Counter

import pandas as pd


def _detect_encoding(file_path: str) -> str:
    """
    Detect file encoding using charset-normalizer if available,
    otherwise try common encodings in order.
    """
    try:
        from charset_normalizer import from_path
        result = from_path(file_path).best()
        if result:
            return str(result.encoding)
    except ImportError:
        pass

    # Fallback: try each encoding manually
    for enc in ('utf-8-sig', 'utf-8', 'latin-1', 'cp1252'):
        try:
            with open(file_path, 'r', encoding=enc) as f:
                f.read(1024)
            return enc
        except (UnicodeDecodeError, LookupError):
            continue
    return 'utf-8'


def _parse_pipe_kv_line(line: str) -> dict | None:
    """
    Parse 'Key: Value | Key: Value | ...' into a dict.
    Returns None if the line doesn't match the format.
    """
    if ':' not in line:
        return None
    row: dict = {}
    for part in line.split('|'):
        part = part.strip()
        if ':' not in part:
            continue
        k, _, v = part.partition(':')
        k, v = k.strip(), v.strip()
        if k:
            row[k] = v
    return row if len(row) >= 2 else None


def process_txt(file_path: str, file_id: str) -> dict:
    """
    Reads a TXT file with automatic encoding detection, then attempts to
    parse it as structured data using pandas — same approach as pd.read_csv
    for CSV files.

    Detection priority:
      1. CSV/TSV with a header row        → pd.read_csv  → structured records
      2. 'Key: Value | Key: Value' lines  → pd.DataFrame → structured records
      3. Unstructured text                → line-by-line  → {text_line} records

    Also computes word/char/line statistics and writes a processed output file.
    """
    # Auto-detect encoding
    encoding = _detect_encoding(file_path)

    with open(file_path, 'r', encoding=encoding, errors='replace') as f:
        raw_content = f.read()

    lines = [l.strip() for l in re.split(r'\r?\n', raw_content) if l.strip()]

    records_to_store = []
    df_structured = None

    # ------------------------------------------------------------------
    # Strategy 1: use pd.read_csv — same pandas pattern as pd.read_json
    # Handles CSV/TSV TXT files with a header row
    # ------------------------------------------------------------------
    try:
        sep = '\t' if (lines and '\t' in lines[0]) else ','
        df_try = pd.read_csv(io.StringIO(raw_content), sep=sep)
        # Accept only if it has 2+ columns and 1+ rows
        if not df_try.empty and len(df_try.columns) >= 2:
            df_try = df_try.dropna(how='all')
            if not df_try.empty:
                df_structured = df_try
    except Exception:
        pass

    # ------------------------------------------------------------------
    # Strategy 2: Pipe "Key: Value | Key: Value" format → pd.DataFrame
    # ------------------------------------------------------------------
    if df_structured is None and lines:
        sample = lines[0]
        if _parse_pipe_kv_line(sample) is not None:
            rows = [_parse_pipe_kv_line(l) for l in lines
                    if _parse_pipe_kv_line(l) is not None]
            if rows:
                df_structured = pd.DataFrame(rows)

    # ------------------------------------------------------------------
    # Strategy 3: Unstructured — keep raw lines
    # ------------------------------------------------------------------
    if df_structured is not None:
        # Structured: deduplicate rows and store as column dicts
        df_structured = df_structured.drop_duplicates().reset_index(drop=True)
        records_to_store = df_structured.to_dict(orient='records')
        cleaned_text = df_structured.to_csv(index=False)
    else:
        # Unstructured: deduplicate lines and store as {text_line}
        unique_lines: list[str] = []
        seen: set[str] = set()
        for line in lines:
            if line not in seen:
                seen.add(line)
                unique_lines.append(line)
        records_to_store = [{'text_line': l} for l in unique_lines]
        cleaned_text = '\n'.join(unique_lines)

    # --- STATS ---
    char_count = len(cleaned_text)
    line_count = len(lines)
    words = re.findall(r'\b\w+\b', cleaned_text)
    word_count = len(words)
    word_freq = Counter(w.lower() for w in words)
    top_words = [{'word': w, 'count': c} for w, c in word_freq.most_common(10)]

    # --- WRITE PROCESSED FILE ---
    output_path = os.path.join(os.path.dirname(file_path), f'processed_{file_id}.txt')
    with open(output_path, 'w', encoding='utf-8') as out_f:
        out_f.write(cleaned_text)

    return {
        'total_rows': len(records_to_store),
        'rows_before': len(lines),
        'character_count': char_count,
        'word_count': word_count,
        'line_count': line_count,
        'encoding_detected': encoding,
        'frequent_words': top_words,
        'records': records_to_store,
    }
