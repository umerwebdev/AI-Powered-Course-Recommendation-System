"""Sets a new password for an account on this computer.

Usage (from backend/): python scripts/reset_password.py [username or email]
"""
import getpass
import os
import sys

from dotenv import load_dotenv

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
load_dotenv()

from app import bcrypt, create_app, db
from app.models.user import User
from app.routes.auth import find_user, password_problem


def reset_password(identifier, password):
    """Returns the user. Raises ValueError with a message for the person running this."""
    user = find_user(identifier)
    if not user:
        raise ValueError(f'No account matches "{identifier}".')
    if problem := password_problem(password):
        raise ValueError(problem)
    user.password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
    db.session.commit()
    return user


def main():
    with create_app().app_context():
        names = [name for (name,) in db.session.query(User.username).order_by(User.username)]
        if not names:
            sys.exit('There are no accounts yet.')
        if len(sys.argv) > 1:
            identifier = sys.argv[1]
        else:
            print('Accounts:', ', '.join(names))
            identifier = input('Username or email: ').strip()
        if not find_user(identifier):
            sys.exit(f'No account matches "{identifier}". Accounts: {", ".join(names)}')
        password = getpass.getpass('New password (at least 8 characters, with a number): ')
        if password != getpass.getpass('Same password again: '):
            sys.exit('The passwords do not match. Nothing was changed.')
        try:
            user = reset_password(identifier, password)
        except ValueError as error:
            sys.exit(f'{error} Nothing was changed.')
        print(f'Password changed. Sign in as {user.username}.')


if __name__ == '__main__':
    try:
        main()
    except (KeyboardInterrupt, EOFError):
        sys.exit('\nNothing was changed.')
