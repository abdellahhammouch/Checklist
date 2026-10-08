import argparse
import getpass

from .auth import Address, Password, hasher, issue
from .db import Session, User


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["admin", "reset", "seed"])
    parser.add_argument("email")
    args = parser.parse_args()
    email = Address(email=args.email).email.lower()
    with Session() as db:
        u = db.query(User).filter_by(email=email).first()
        if args.command == "admin":
            if u:
                raise SystemExit("Member already exists")
            password = getpass.getpass("Password (12+ characters): ")
            if not 12 <= len(password) <= 256:
                raise SystemExit("Invalid length")
            db.add(
                User(
                    first=input("First name: ").strip() or "Admin",
                    email=email,
                    admin=True,
                    password=hasher.hash(Password(password=password).password),
                )
            )
        elif not u:
            raise SystemExit("Member required")
        elif args.command == "reset":
            token = issue(db, "reset", email, u.id)
            db.commit()
            print("One-time recovery code:", token)
        else:
            from .db import Project

            db.add(Project(owner=u.id, title="Practice API"))
        db.commit()


if __name__ == "__main__":
    main()
