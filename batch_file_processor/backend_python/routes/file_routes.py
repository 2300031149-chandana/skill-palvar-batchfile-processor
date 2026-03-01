# routes/file_routes.py
from flask import Blueprint
from middleware.auth import token_required
from controllers.file_controller import (
    upload_file,
    get_files,
    get_file_details,
    delete_file,
    download_file,
    export_multiple_files,
)

file_bp = Blueprint('file', __name__)

# Upload a new file (auth required)
file_bp.route('/upload', methods=['POST'])(token_required(upload_file))

# List all files for the current user (auth required)
# Use strict_slashes=False so both /api/files and /api/files/ work
# without triggering a redirect that drops the Authorization header
file_bp.route('', methods=['GET'], strict_slashes=False)(token_required(get_files))

# Export / merge multiple files (auth required)
file_bp.route('/export', methods=['POST'])(token_required(export_multiple_files))

# Get details for a single file (auth required)
file_bp.route('/<file_id>', methods=['GET'])(token_required(get_file_details))

# Download processed output for a single file (auth required)
file_bp.route('/<file_id>/download', methods=['GET'])(token_required(download_file))

# Delete a single file (auth required)
file_bp.route('/<file_id>', methods=['DELETE'])(token_required(delete_file))