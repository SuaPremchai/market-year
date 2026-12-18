"""Pure OR parser tests; no network during CI."""
import importlib.util
import sys
sys.dont_write_bytecode = True
import unittest
import datetime as dt
import xml.etree.ElementTree as ET
from pathlib import Path
spec = importlib.util.spec_from_file_location("refresh_or", Path(__file__).with_name("refresh-or.py"))
orapi = importlib.util.module_from_spec(spec)
spec.loader.exec_module(orapi)
NOW = dt.datetime(2026,12,18,5,5,tzinfo=orapi.TZ)

def response(operation, values=None, when="2026-12-12T05:00"):
    if values is None:
        values = {"Diesel":"38.64","Gasohol 95":"38.19","Gasohol 91":"37.82","Gasohol E20":"29.60"}
    inner = ET.Element("PTTOR_DS")
    for name, value in values.items():
        row = ET.SubElement(inner,"FUEL")
        for key, text in [("PRICE_DATE",when),("PRODUCT",name),("PRICE",value)]:
            ET.SubElement(row,key).text=text
    outer=ET.Element("soap",{"xmlns":"http://www.pttor.com"})
    ET.SubElement(outer,operation+"Result").text=ET.tostring(inner,encoding="unicode")
    return ET.tostring(outer)

class ORTest(unittest.TestCase):
    def test_complete_today_and_previous(self):
        def fetch(operation,date=None):
            if date:
                self.assertEqual(date,dt.date(2026,12,17))
                return response(operation,when="12/12/2026 5:00:00 AM")
            return response(operation)
        d=orapi.collect(fetch,NOW)
        self.assertEqual(d["checkedAt"],"2026-12-18T05:05:00+07:00")
        self.assertEqual(d["effectiveAt"],"2026-12-12T05:00:00+07:00")
        self.assertEqual(d["prices"],d["previous"]["prices"])
    def test_incomplete_current_and_future(self):
        with self.assertRaises(ValueError):
            orapi.parse(response("CurrentOilPrice",{"Diesel":"38.64"}),"CurrentOilPrice",NOW)
        with self.assertRaises(ValueError):
            orapi.parse(response("CurrentOilPrice",when="2026-12-19T05:00"),"CurrentOilPrice",NOW)
    def test_prior_failure_is_unknown(self):
        def fetch(operation,date=None):
            if date: raise OSError("offline")
            return response(operation)
        self.assertIsNone(orapi.collect(fetch,NOW)["previous"])
    def test_bad_price(self):
        for bad in ("0","NaN","-1","Infinity","38.641"):
            with self.subTest(bad=bad),self.assertRaises(ValueError):
                orapi.parse(response("CurrentOilPrice",{"Diesel":bad,"Gasohol 95":"38.19","Gasohol 91":"37.82","Gasohol E20":"29.60"}),"CurrentOilPrice",NOW)
if __name__=="__main__": unittest.main()
