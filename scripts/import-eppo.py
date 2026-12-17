"""Convert a separately downloaded EPPO CSV (no API, no credentials)."""
import argparse
import calendar
import csv
import json
import math
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("csv", type=Path)
parser.add_argument("years", type=int, nargs="+")
args = parser.parse_args()
source = "https://catalog.eppo.go.th/dataset/33ee54ae-0967-46a5-945d-40cdb12cda4f/resource/079c3c22-d46d-4c05-965f-17d44b922e53"
products = {"HSD B7": "diesel", "E10": "g95", "GASOHOL 91": "g91", "E20": "e20"}
series = {str(y): {product: {} for product in products.values()} for y in sorted(set(args.years))}
with args.csv.open(encoding="utf-8-sig", newline="") as csvfile:
    for row in csv.DictReader(csvfile):
        year, item = row["Year"], products.get(row["Product"])
        if year not in series or not item or row["Price"] != "WT.AVG":
            continue
        month = list(calendar.month_name).index(row["Month"])
        value = float(row["Value"])
        points = series[year][item]
        if not month or month in points or not math.isfinite(value) or value <= 0 or row["UNIT"] != "Baht/Litre":
            raise ValueError(f"Invalid or duplicate EPPO row: {row}")
        points[month] = value
for year, items in series.items():
    if not all(items.values()):
        raise ValueError(f"No data for one or more products in {year}")
    series[year] = {item: [[m, points[m]] for m in sorted(points)] for item, points in items.items()}
print(json.dumps({"source": source, "statistic": "WT.AVG", "unit": "THB/L", "years": series}, indent=2))
