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
