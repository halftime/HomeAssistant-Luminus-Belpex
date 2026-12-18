"""Focused tests for the Luminus table parser."""

import importlib.util
from datetime import date
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    "price_parser",
    Path(__file__).parents[1] / "custom_components" / "luminus_belpex" / "parser.py",
)
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)


def table(today, tomorrow, hours, prices_tomorrow=True):
    head = f"<tr><th>Uur</th><th>Belpex H (€/MWh) {today}</th><th>Belpex H (€/MWh) {tomorrow}</th></tr>"
    rows = "".join(
        f"<tr><td>{hour:02}.00u – {(hour + 1) % 24:02}.00u</td>"
        f"<td><span>€</span>{'-12.50' if hour == 1 else '117.50'}</td>"
        f"<td>{'€156.00' if prices_tomorrow else '-'}</td></tr>"
        for hour in hours
    )
    return f"<table><style>.x{{color:red}}</style>{head}{rows}</table>"


class PriceParserTests(unittest.TestCase):
    def test_both_days_and_conversion(self):
        data = parser.parse_prices(table("17/12/’26", "18/12/’26", range(24)), date(2026, 12, 17))
        self.assertEqual(len(data["2026-12-17"]), 24)
        self.assertEqual(data["2026-12-17"][0]["price"], 0.1175)
        self.assertEqual(data["2026-12-17"][1]["price"], -0.0125)
        self.assertEqual(data["2026-12-18"][0]["price"], 0.156)

    def test_unpublished_tomorrow(self):
        data = parser.parse_prices(
            table("17/12/’26", "18/12/’26", range(24), False), date(2026, 12, 17)
        )
        self.assertEqual(data["2026-12-18"], [])

    def test_tbd_tomorrow_preserves_today(self):
        html = table("18/12/’26", "19/12/’26", range(24), False).replace(
            "<td>-</td>", "<td>tbd</td>"
        )
        data = parser.parse_prices(html, date(2026, 12, 18))
        self.assertEqual(len(data["2026-12-18"]), 24)
        self.assertEqual(data["2026-12-18"][0]["price"], 0.1175)
        self.assertEqual(data["2026-12-19"], [])

    def test_unrecognized_price_still_fails(self):
        html = table("18/12/’26", "19/12/’26", range(24), False).replace(
            "<td>-</td>", "<td>unexpected</td>"
        )
        with self.assertRaisesRegex(ValueError, "Unrecognized price"):
            parser.parse_prices(html, date(2026, 12, 18))

    def test_stale_or_incomplete_today_fails(self):
        with self.assertRaises(ValueError):
            parser.parse_prices(table("16/12/’26", "17/12/’26", range(24)), date(2026, 12, 18))
        with self.assertRaises(ValueError):
            parser.parse_prices(table("17/12/’26", "18/12/’26", range(23)), date(2026, 12, 17))

    def test_dst_days_follow_real_hours(self):
        spring_hours = [hour for hour in range(24) if hour != 2]
        spring = parser.parse_prices(
            table("29/03/’26", "30/03/’26", spring_hours), date(2026, 3, 29)
        )
        self.assertEqual(len(spring["2026-03-29"]), 23)
        autumn_hours = list(range(3)) + [2] + list(range(3, 24))
        autumn = parser.parse_prices(
            table("25/10/’26", "26/10/’26", autumn_hours), date(2026, 10, 25)
        )
        self.assertEqual(len(autumn["2026-10-25"]), 25)
        self.assertNotEqual(autumn["2026-10-25"][2]["start"], autumn["2026-10-25"][3]["start"])


if __name__ == "__main__":
    unittest.main()
