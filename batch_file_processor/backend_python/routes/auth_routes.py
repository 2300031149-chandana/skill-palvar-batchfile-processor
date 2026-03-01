from flask import Blueprint
from controllers.auth_controller import register, login, get_me
from middleware.auth import token_required

auth_bp = Blueprint('auth', __name__)

auth_bp.route('/register', methods=['POST'])(register)
auth_bp.route('/login', methods=['POST'])(login)
auth_bp.route('/me', methods=['GET'])(token_required(get_me))
