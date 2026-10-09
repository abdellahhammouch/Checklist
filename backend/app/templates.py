from datetime import date, time, timedelta

from .auth import DB, Input, Me, api, require
from .planning import Schedule, apply, conflict, target, validate


def standard():
    days = {}
    for i, focus in enumerate(
        [
            "Analysis and design",
            "Core implementation",
            "Integration",
            "Testing and debugging",
            "Delivery and review",
        ]
    ):
        blocks = f"""09:00 10:30 project_development {focus}
10:30 10:45 break Break
10:45 12:30 project_development {focus}
12:30 14:00 break Lunch
14:00 15:30 project_development {focus}
15:30 15:45 break Break
15:45 17:30 project_development {focus}
17:30 18:30 break Rest or travel
"""
        if i in (2, 4):
            blocks += (
                "18:30 19:00 theory Quiz and peer explanation"
                if i == 2
                else "18:30 19:00 research Research and AI news"
            ) + "\n19:00 19:30 english English\n19:30 20:00 french French"
        else:
            theory = {
                0: "Mathematics and NumPy",
                1: "Machine learning and evaluation",
                3: "Deep learning and generative AI",
            }[i]
            blocks += f"""18:30 19:30 theory {theory}
19:30 19:45 break Break
19:45 20:45 software_engineering Practice
20:45 21:00 break Break
21:00 21:30 english English
21:30 22:00 french French"""
        days[str(i)] = blocks
    days["5"] = """09:00 10:30 portfolio Portfolio project
10:30 10:45 break Break
10:45 11:45 mlops Deployment practice
11:45 12:00 break Break
12:00 12:30 interview_preparation Mock interview
12:30 13:00 english English
13:00 13:30 french French"""
    days["6"] = ""
    return days


class Template(Input):
    days: dict[str, str]
    start: date | None = None
    saturday: bool = False
    shared: bool = False


@api.get("/schedule-templates")
def templates(me: Me):
    return me.templates or standard()


@api.put("/schedule-templates")
def save_template(p: Template, db: DB, me: Me):
    target(db, me, me.id)
    for i in range(7):
        if i == 5 and p.start and not p.saturday:
            continue
        day = (p.start or date(2027, 1, 4)) + timedelta(days=i)
        for line in p.days.get(str(i), "").splitlines():
            if not line.strip():
                continue
            try:
                start, end, category, title = line.split(maxsplit=3)
                row = Schedule(
                    day=day,
                    start=time.fromisoformat(start),
                    end=time.fromisoformat(end),
                    title=title,
                    category=category,
                    shared=p.shared,
                )
            except ValueError:
                require(False, "Use HH:MM HH:MM category title", 422)
            validate(row, me.zone)
            if p.start:
                require(
                    not conflict(db, me.id, row), f"Conflict on {day} at {start}", 409
                )
                apply(db, me, me, row)
    if not p.start:
        me.templates = p.days
    db.commit()
    return True
