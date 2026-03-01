"""
excel_processor.py — processes .xlsx and .xls files using pandas.
Same output shape as csv_processor and json_processor.
"""

import os
import re
from collections import Counter

import pandas as pd


def process_excel(file_path: str, file_id: str) -> dict:
    """
    Read an Excel file with pd.read_excel(), clean it, and return
    a result dict compatible with the other processors.

    Steps:
    1. Read with pandas (handles merged cells, multiple sheets)
    2. Use the first non-empty sheet
    3. Normalize column names to snake_case
    4. Strip whitespace, fill empty cells with 'Unknown'
    5. Drop fully-empty rows and columns
    6. Deduplicate rows
    7. Return stats + records
    """
    # 1. Read the file
    try:
        excel = pd.read_excel(file_path, sheet_name=None, dtype=str, engine='openpyxl')
    except Exception:
        excel = pd.read_excel(file_path, sheet_name=None, dtype=str)

    # 2. Use the first non-empty sheet
    df = None
    for sheet_name, sheet_df in excel.items():
        if not sheet_df.dropna(how='all').empty:
            df = sheet_df
            break

    if df is None or df.empty:
        return {
            'total_rows': 0,
            'column_count': 0,
            'duplicate_rows_removed': 0,
            'columns': [],
            'records': [],
            'frequent_values': {},
        }

    # 3. Normalize column names → snake_case
    def _snake(col: str) -> str:
        return re.sub(r'[^a-z0-9]+', '_', str(col).lower().strip()).strip('_')

    df.columns = [_snake(c) for c in df.columns]

    # 4. Strip whitespace, fill empty/NaN with 'Unknown'
    df = df.apply(lambda col: col.map(
        lambda v: v.strip() if isinstance(v, str) else v
    ))
    df = df.fillna('Unknown').replace('', 'Unknown')

    # 5. Drop fully-empty rows and columns
    df = df[~df.apply(lambda row: all(str(v).strip() in ('', 'Unknown') for v in row), axis=1)]
    df = df.loc[:, ~df.apply(lambda col: all(str(v).strip() in ('', 'Unknown') for v in col))]

    original_count = len(df)

    # 6. Deduplicate
    df = df.drop_duplicates().reset_index(drop=True)
    duplicates_removed = original_count - len(df)

    # 7. Build stats
    columns = list(df.columns)
    total_rows = len(df)

    # Frequent values per column (top 5)
    frequent_values = {}
    for col in columns:
        freq = Counter(df[col].dropna().astype(str).tolist())
        frequent_values[col] = [{'value': v, 'count': c} for v, c in freq.most_common(5)]

    records = df.to_dict(orient='records')

    return {
        'total_rows': total_rows,
        'rows_before': original_count,
        'column_count': len(columns),
        'duplicate_rows_removed': duplicates_removed,
        'columns': columns,
        'frequent_values': frequent_values,
        'records': records[:500],
    }
