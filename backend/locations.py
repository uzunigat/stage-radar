"""Resolve feed locations offline using metropolitan commune centres."""
import re
from collections import defaultdict
from pathlib import Path
from .providers import fold


def key(name):
    return re.sub(r"[^a-z0-9]", "", fold(name))


def index():
    cities = defaultdict(dict)
    # Rows are ordered by population for names lacking a department.
    with Path(__file__).with_name("communes.tsv").open(encoding="utf-8") as rows:
        for line in rows:
            name, department, lat, lon = line.split("\t")
            cities[key(name)][department] = (name, [float(lat), float(lon)])
    cities["ladefense"]["92"] = ("La Défense", [48.892, 2.236])
    return cities


CITIES = index()


def locate(job):
    job.pop("point", None)
    job.pop("cityName", None)
    raw = job.get("city") or ""
    for part in re.split(r"[,;/|]|\s+-\s+", raw):
        part = re.sub(r"\s+office$", "", part.strip(), flags=re.I)
        match = re.fullmatch(r"(.+?)\s*\((\d{2,3}|2[AB])\)", part)
        name, department = match.groups() if match else (part, None)
        places = CITIES.get(key(name))
        if not places:
            continue
        if department and department not in places:
            continue
        code = department or next(iter(places))
        city, job["point"] = places[code]
        job["cityName"] = f"{city} ({code})" if len(places)>1 else city
        break
    return job


def mapped(result):
    for job in result["jobs"]:
        locate(job)
    return result
