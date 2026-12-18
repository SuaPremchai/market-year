"""Fetch one Bangkok observation and its previous-day baseline from OR's public SOAP API."""
import datetime as dt
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo
from decimal import Decimal, InvalidOperation

URL = "https://orapiweb.pttor.com/oilservice/OilPrice.asmx"
SOAP = "http://schemas.xmlsoap.org/soap/envelope/"
NS = "http://www.pttor.com"
TZ = ZoneInfo("Asia/Bangkok")
PRODUCTS = {"Diesel": "diesel", "Gasohol 95": "g95", "Gasohol 91": "g91", "Gasohol E20": "e20"}

def stamp(raw):
    try:
        if not re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}", raw):
            raise ValueError("Expected timed ISO date")
        value = dt.datetime.fromisoformat(raw)
    except ValueError:
        value = dt.datetime.strptime(raw, "%m/%d/%Y %I:%M:%S %p")
    if value.tzinfo is None:
        value = value.replace(tzinfo=TZ)
    return value.astimezone(TZ)

def parse(xml, operation, cutoff):
    outer = ET.fromstring(xml)
    result = outer.find(f".//{{{NS}}}{operation}Result")
    if result is None or not result.text:
        raise ValueError("Missing OR result")
    inner = ET.fromstring(result.text)
    records = {}
    effective = None
    for fuel in inner.findall("FUEL"):
        key = PRODUCTS.get(fuel.findtext("PRODUCT"))
        if key is None:
            continue
        if key in records:
            raise ValueError("Duplicate OR product")
        try:
            price = Decimal(fuel.findtext("PRICE", "").strip())
            if not price.is_finite() or price <= 0 or price != price.quantize(Decimal("0.01")):
                raise ValueError("Invalid OR price")
        except InvalidOperation as exc:
            raise ValueError("Invalid OR price") from exc
        when = stamp(fuel.findtext("PRICE_DATE", ""))
        if when > cutoff or (effective is not None and when != effective):
            raise ValueError("Mixed or future OR effective times")
        effective = when
        records[key] = float(price)
    if set(records) != set(PRODUCTS.values()):
        raise ValueError("Missing OR product")
    return {"effectiveAt": effective.isoformat(timespec="seconds"), "prices": records}

def request(operation, date=None):
    envelope = ET.Element(f"{{{SOAP}}}Envelope")
    body = ET.SubElement(envelope, f"{{{SOAP}}}Body")
    call = ET.SubElement(body, operation, {"xmlns": NS})
    ET.SubElement(call, "Language").text = "EN"
    if date:
        for key, value in (("DD", date.day), ("MM", date.month), ("YYYY", date.year)):
            ET.SubElement(call, key).text = str(value)
    req = urllib.request.Request(URL, data=ET.tostring(envelope, encoding="utf-8", xml_declaration=True),
                                 headers={"Content-Type": "text/xml; charset=utf-8",
                                          "SOAPAction": f'"https://orapiweb.pttor.com/{operation}"'})
    with urllib.request.urlopen(req, timeout=20) as response:
        content = response.read(250001)
    if len(content) > 250000:
        raise ValueError("Unexpected OR response size")
    return content

def collect(fetch=request, now=None):
    now = now or dt.datetime.now(TZ)
    now = now.astimezone(TZ).replace(microsecond=0)
    current = parse(fetch("CurrentOilPrice"), "CurrentOilPrice", now)
    previous_date = now.date() - dt.timedelta(days=1)
    # Missing or unavailable prior observation must not be displayed as zero change.
    try:
        previous = parse(fetch("GetOilPrice", previous_date), "GetOilPrice",
                         dt.datetime.combine(previous_date, dt.time.max, tzinfo=TZ))
    except (OSError, ValueError, ET.ParseError) as exc:
        print("OR previous day unavailable:", str(exc), file=sys.stderr)
        previous = None
    return {"schema": 1, "source": URL, "unit": "THB/L", "scope": "Bangkok",
            "checkedAt": now.isoformat(timespec="seconds"), **current,
            "previousDate": previous_date.isoformat(), "previous": previous}

if __name__ == "__main__":
    print(json.dumps(collect(), ensure_ascii=False, indent=2, allow_nan=False))
