"""Parse the public Luminus hourly price table."""

from datetime import date, datetime, time, timedelta, timezone
from html.parser import HTMLParser
import re
from zoneinfo import ZoneInfo

BRUSSELS = ZoneInfo("Europe/Brussels")
DATE = re.compile(r"(\d{1,2})/(\d{1,2})/\s*[’']?(\d{2,4})")
HOUR = re.compile(r"^\s*(\d{1,2})[.:](\d{2})")
PRICE = re.compile(r"^[€\s]*(-?\d+(?:[.,]\d+)?)[€\s]*$")


class TableParser(HTMLParser):
    """Extract table cells while ignoring embedded style elements."""

    def __init__(self):
        super().__init__()
        self.tables = []
        self.table = None
        self.row = None
        self.cell = None
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script"):
            self.skip += 1
        elif not self.skip:
            if tag == "table":
                self.table = []
            elif tag == "tr" and self.table is not None:
                self.row = []
            elif tag in ("th", "td") and self.row is not None:
                self.cell = []

    def handle_endtag(self, tag):
        if tag in ("style", "script"):
            self.skip -= 1
        elif not self.skip:
            if tag in ("th", "td") and self.cell is not None:
                self.row.append("".join(self.cell).strip())
                self.cell = None
            elif tag == "tr" and self.row is not None:
                self.table.append(self.row)
                self.row = None
            elif tag == "table" and self.table is not None:
                self.tables.append(self.table)
                self.table = None

    def handle_data(self, data):
        if not self.skip and self.cell is not None:
            self.cell.append(data)


def _day_slots(day):
    """Get actual hours in Brussels, including DST gaps and repeated hours."""
    start = datetime.combine(day, time.min, BRUSSELS).astimezone(timezone.utc)
    end = datetime.combine(day + timedelta(days=1), time.min, BRUSSELS).astimezone(timezone.utc)
    slots = []
    while start < end:
        slots.append(start.astimezone(BRUSSELS))
        start += timedelta(hours=1)
    return slots


def parse_prices(html, today):
    """Return complete today/tomorrow price intervals in EUR/kWh.

    A missing or incomplete tomorrow is normal before publication. Today's
    data must be complete, so stale pages and changed formats fail explicitly.
    """
    parser = TableParser()
    parser.feed(html)
    tomorrow = today + timedelta(days=1)
    for table in parser.tables:
        if not table:
            continue
        headers = table[0]
        columns = {}
        for index, header in enumerate(headers):
            match = DATE.search(header)
            if "belpex" not in header.lower() or not match:
                continue
            day, month, year = (int(part) for part in match.groups())
            if year < 100:
                year += 2000
            columns[date(year, month, day)] = index
        if today not in columns:
            continue

        result = {}
        for day in (today, tomorrow):
            if day not in columns:
                result[day.isoformat()] = []
                continue
            values = []
            for row in table[1:]:
                if not row:
                    continue
                match = HOUR.match(row[0])
                if not match:
                    continue
                index = columns[day]
                cell = row[index].strip() if index < len(row) else ""
                if not cell or cell in ("-", "–", "—") or cell.casefold() == "tbd":
                    continue
                price = PRICE.fullmatch(cell)
                if not price:
                    raise ValueError(f"Unrecognized price for {day}: {cell!r}")
                values.append(((int(match[1]), int(match[2])), float(price[1].replace(",", "."))))
            slots = _day_slots(day)
            if [value[0] for value in values] != [(slot.hour, slot.minute) for slot in slots]:
                if day == today:
                    raise ValueError(f"Today's Luminus prices are incomplete or ambiguous for {day}")
                result[day.isoformat()] = []
                continue
            result[day.isoformat()] = [
                {"start": slot.isoformat(), "price": round(value[1] / 1000, 5)}
                for slot, value in zip(slots, values)
            ]
        return result
    raise ValueError(f"No Luminus Belpex table found for {today}")
