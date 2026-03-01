from flask import Blueprint
from middleware.auth import token_required
from controllers.dashboard_controller import get_stats

dashboard_bp = Blueprint('dashboard', __name__)

# Dashboard stats — auth required
dashboard_bp.route('/stats', methods=['GET'])(token_required(get_stats))
