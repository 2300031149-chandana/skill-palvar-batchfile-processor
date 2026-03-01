"""
global_processor.py – pandas-powered merge pipeline

Processes actual user-uploaded files from the database.

Pipeline:
  1. CONVERT  – each file's stored records → pandas DataFrame
                (format detected automatically from record structure)
                • TXT  : [{text_line: str}] → parse lines → pd.DataFrame
                • JSON : [{col: val, nested: {…}}] → pd.json_normalize
                • CSV  : [{col: val}] → pd.DataFrame

  2. NORMALIZE – canonical snake_case column names via alias map
                 e.g. "Customer" / "customer name" / "client" → customer_name

  3. MERGE    – pd.concat all DataFrames (aligns by column name,
                 fills missing cells with NaN automatically)

  4. PREPROCESS:
                • strip whitespace
                • fill NaN / empty strings → 'Unknown'
                • deduplicate rows (all values stringified so
                  '1200' from TXT == 1200 int from CSV)

  5. RETURN as list[dict]
"""

import csv
import io
import json
import re

import pandas as pd

# ---------------------------------------------------------------------------
# Step 2 – Column alias map  (extend this to support more field names)
# ---------------------------------------------------------------------------

_COLUMN_ALIASES: dict[str, str] = {
    # order / id
    'order id': 'order_id', 'orderid': 'order_id', 'order_id': 'order_id', 'id': 'order_id',
    # customer
    'customer': 'customer_name', 'customer name': 'customer_name',
    'customer_name': 'customer_name', 'name': 'customer_name', 'client': 'customer_name',
    # product / item
    'product': 'product', 'product name': 'product',
    'item': 'product', 'item name': 'product', 'description': 'product',
    # quantity
    'quantity': 'quantity', 'qty': 'quantity',
    'amount': 'quantity', 'count': 'quantity', 'units': 'quantity',
    # price / cost
    'price': 'price', 'cost': 'price', 'unit price': 'price',
    'unit_price': 'price', 'rate': 'price', 'total': 'price',
    # date / time
    'date': 'date', 'order date': 'date', 'order_date': 'date',
    'timestamp': 'date', 'created_at': 'date', 'created at': 'date',
}


def _normalise_col(col: str) -> str:
    """Convert any column header to canonical snake_case, resolving aliases."""
    snake = re.sub(r'[^a-z0-9]+', '_', col.lower().strip()).strip('_')
    return _COLUMN_ALIASES.get(snake, snake)


def _rename_df_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Apply _normalise_col to every column of a DataFrame."""
    return df.rename(columns={c: _normalise_col(c) for c in df.columns})


# ---------------------------------------------------------------------------
# Step 1 helpers – convert each file format to a DataFrame
# ---------------------------------------------------------------------------

def _parse_pipe_kv_line(line: str) -> dict | None:
    """
    Parse lines like 'Order ID: 1001 | Customer: John Doe | ...' into a dict.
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


def _txt_to_df(file_records: list[dict]) -> pd.DataFrame | None:
    """
    Convert TXT records [{text_line: str}] to a structured DataFrame.

    Uses the SAME pandas approach as JSON/CSV:
      a) pipe 'Key: Value | ...' lines  → pd.DataFrame(parsed_rows)
      b) CSV/TSV lines with header      → pd.read_csv(StringIO(content))
      c) unstructured                   → single 'text_line' column DataFrame
    """
    lines = [r.get('text_line', '') for r in file_records
             if r.get('text_line', '').strip()]
    if not lines:
        return None

    # (a) Pipe Key:Value format
    sample = next((l for l in lines if l.strip()), '')
    if _parse_pipe_kv_line(sample) is not None:
        rows = [_parse_pipe_kv_line(l) for l in lines if _parse_pipe_kv_line(l)]
        if rows:
            return pd.DataFrame(rows)   # ← same as pd.DataFrame(json_records)

    # (b) CSV / TSV with a header row – use pd.read_csv just like pd.read_json
    try:
        sep = '\t' if '\t' in lines[0] else ','
        if sep == ',' and ',' not in lines[0]:
            raise ValueError('no delimiter found')
        content = '\n'.join(lines)
        df = pd.read_csv(io.StringIO(content), sep=sep)
        if not df.empty and len(df.columns) >= 2:
            return df
    except Exception:
        pass

    # (c) Unstructured – keep as one text_line column
    return pd.DataFrame([{'text_line': l} for l in lines])


def _json_to_df(file_records: list) -> pd.DataFrame | None:
    """
    Convert JSON records to a DataFrame.
    pd.json_normalize automatically flattens nested dicts.
    """
    if not file_records:
        return None
    try:
        df = pd.json_normalize(file_records)   # ← like pd.read_json
        return df if not df.empty else None
    except Exception:
        return pd.DataFrame(file_records)


def _csv_to_df(file_records: list) -> pd.DataFrame | None:
    """CSV records are already flat dicts – wrap directly in pd.DataFrame."""
    if not file_records:
        return None
    df = pd.DataFrame(file_records)           # ← like pd.read_csv result
    return df if not df.empty else None


def _records_to_df(file_records: list) -> pd.DataFrame | None:
    """
    Detect file type from record structure and call the right converter.
    Returns a normalised DataFrame or None.
    """
    if not file_records or not isinstance(file_records, list):
        return None

    # TXT: all records are exactly {text_line: str}
    if all(isinstance(r, dict) and list(r.keys()) == ['text_line']
           for r in file_records):
        df = _txt_to_df(file_records)

    # JSON: at least one record contains a nested dict value
    elif any(isinstance(v, dict)
             for r in file_records if isinstance(r, dict)
             for v in r.values()):
        df = _json_to_df(file_records)

    # CSV / already-structured TXT (new txt_processor stores structured rows)
    else:
        df = _csv_to_df(file_records)

    if df is None or df.empty:
        return None

    # Normalize column names (Step 2)
    df = _rename_df_columns(df)
    # Clean up dot-separated names from json_normalize (e.g. 'order.id' → 'order_id')
    df.columns = [_normalise_col(c.replace('.', '_')) for c in df.columns]

    return df


# ---------------------------------------------------------------------------
# Step 4 – Preprocess the merged DataFrame
# ---------------------------------------------------------------------------

def _try_numeric(series: pd.Series) -> pd.Series:
    """
    If a column contains numeric-looking strings, convert to numeric.
    Non-convertible values are kept as-is (not coerced to NaN).
    """
    try:
        converted = pd.to_numeric(series, errors='coerce')
        # Only convert if the majority (>= 50%) of non-Unknown values are numeric
        non_unknown = series[series != 'Unknown']
        if non_unknown.empty:
            return series
        numeric_ratio = converted.notna().sum() / len(series)
        if numeric_ratio >= 0.5:
            return converted.where(converted.notna(), series)
    except Exception:
        pass
    return series


def _preprocess(df: pd.DataFrame) -> pd.DataFrame:
    """
    Full post-merge preprocessing pipeline applied AFTER merging all files:

    1. Strip whitespace from all string values
    2. Replace NaN and empty strings → 'Unknown'
    3. Normalize numeric columns (price, quantity, order_id, etc.) to numbers
    4. Drop rows where ALL values are 'Unknown'  (completely empty rows)
    5. Drop columns where ALL values are 'Unknown' (completely empty columns)
    6. Deduplicate rows — all values cast to str so '1200' TXT == 1200 int CSV
    7. Sort by 'order_id' if present, otherwise by first column
    8. Reset index for clean output
    """
    if df.empty:
        return df

    # 1. Strip whitespace from string cells
    df = df.apply(lambda col: col.map(
        lambda v: v.strip() if isinstance(v, str) else v
    ))

    # 2. Replace NaN and empty strings with 'Unknown'
    df = df.fillna('Unknown').replace('', 'Unknown')

    # 3. Normalize known numeric columns to actual numbers where possible
    _NUMERIC_COLS = {'order_id', 'quantity', 'price', 'amount', 'qty',
                     'units', 'cost', 'total', 'rate', 'count'}
    for col in df.columns:
        if col in _NUMERIC_COLS or any(col.endswith(s) for s in ('_id', '_qty', '_count')):
            df[col] = _try_numeric(df[col])

    # 4. Drop rows where ALL values are 'Unknown'
    all_unknown_rows = df.apply(
        lambda row: all(str(v).strip() == 'Unknown' for v in row), axis=1
    )
    df = df[~all_unknown_rows]

    # 5. Drop columns where ALL values are 'Unknown'
    all_unknown_cols = df.apply(
        lambda col: all(str(v).strip() == 'Unknown' for v in col)
    )
    df = df.loc[:, ~all_unknown_cols]

    if df.empty:
        return df

    # 6. Deduplicate — compare everything as strings for cross-format matching
    str_df = df.astype(str)
    df = df[~str_df.duplicated()].reset_index(drop=True)

    # 7. Sort: by 'order_id' if present, else by the first column
    sort_col = 'order_id' if 'order_id' in df.columns else df.columns[0]
    try:
        df = df.sort_values(by=sort_col, ascending=True, key=lambda x: x.astype(str))
    except Exception:
        pass

    # 8. Clean index
    df = df.reset_index(drop=True)

    return df


# ---------------------------------------------------------------------------
# Main entry point – called by export_multiple_files in file_controller.py
# ---------------------------------------------------------------------------

def merge_and_clean_globally(arrays_of_parsed_files: list) -> list:
    """
    Merge and clean records from multiple user-uploaded files.

    Accepts the raw record arrays exactly as stored in the file_records DB table
    (each element is a list of dicts for one file).

    Returns a clean list[dict] ready to be written as CSV.
    """
    frames: list[pd.DataFrame] = []

    for file_records in arrays_of_parsed_files:
        df = _records_to_df(file_records)
        if df is not None:
            frames.append(df)

    if not frames:
        return []

    # Step 3 – Merge: pd.concat aligns columns by name;
    # rows from files with different schemas get NaN in missing columns
    merged = pd.concat(frames, ignore_index=True, sort=False)

    # Step 4 – Preprocess
    merged = _preprocess(merged)

    # Return as plain list of dicts
    return merged.to_dict(orient='records')
