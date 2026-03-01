import os
from flask import jsonify

ALLOWED_EXTENSIONS = {'csv', 'txt', 'json', 'xlsx', 'xls'}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB



def allowed_file(filename: str) -> bool:
    """Return True if the file extension is in the allowed set."""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def validate_upload(file):
    """
    Validate a FileStorage object from Flask.
    Returns (True, None) on success or (False, error_response) on failure.
    """
    if not file or file.filename == '':
        return False, (jsonify({'error': 'Please upload a file'}), 400)

    if not allowed_file(file.filename):
        return False, (jsonify({'error': 'Invalid file type. Only CSV, TXT, and JSON are allowed.'}), 400)

    # Check size by seeking to end
    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)  # Reset pointer

    if size > MAX_FILE_SIZE:
        return False, (jsonify({'error': 'File too large. Maximum size is 50 MB.'}), 400)

    return True, None
