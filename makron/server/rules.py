"""MAKRON business rules. Pure functions. All money is integer paisa (BDT x 100)."""
import math
from datetime import date

HOURS_PER_DAY = 8
BLOCKING = ("Confirmed", "Active")

def d(s): return date.fromisoformat(s)

def days(start, end):
    n = (d(end) - d(start)).days + 1
    if n < 1: raise ValueError("End date must be on or after start date")
    return n

def overlaps(a1, a2, b1, b2): return d(a1) <= d(b2) and d(b1) <= d(a2)

def units_for(unit, start, end, hours_per_day=HOURS_PER_DAY):
    n = days(start, end)
    if unit == "hourly": return n * hours_per_day
    if unit == "monthly": return math.ceil(n / 30)   # each started 30-day block
    return n

def percent(amount, pct):
    return (amount * int(round(pct * 100)) + 5000) // 10000   # half-up

def schedule(rent_type, mode, total, advance=0):
    """Return [(kind, amount, due)] for a final agreed charge."""
    if rent_type == "profit":
        return [("advance", advance, "before_start")] if advance > 0 else []
    if total <= 0: raise ValueError("Rental charge must be positive")
    if mode == "offsite": return [("full", total, "before_start")]
    first = percent(total, 40)
    return [("advance", first, "before_start"), ("remaining", total - first, "after_completion")]

def profit_due(profit, pct, advance_paid):
    """Provider share of reported profit; an agreed advance is credited against it."""
    share = percent(max(profit, 0), pct)
    return share, max(share - advance_paid, 0)

def months_between(start, end):
    m = (end.year - start.year) * 12 + end.month - start.month
    if end.day < start.day: m -= 1
    return max(m, 0)

def depreciation(cost, salvage, life_years, purchase_date, today=None):
    today = today or date.today()
    if cost <= 0 or life_years <= 0 or salvage < 0 or salvage > cost:
        raise ValueError("Check purchase price, salvage value and useful life")
    base, life_m = cost - salvage, int(life_years * 12)
    bought = d(purchase_date)
    age = months_between(bought, today)
    used = min(age, life_m)
    acc = base * used // life_m
    history = []
    for y in range(0, int(math.ceil(life_years)) + 1):
        m = min(y * 12, life_m)
        history.append({"year": bought.year + y, "book": cost - base * m // life_m, "past": m <= age})
    return {"cost": cost, "salvage": salvage, "life_years": life_years,
            "annual": (base * 12 + life_m // 2) // life_m, "monthly": (base + life_m // 2) // life_m,
            "accumulated": acc, "book_value": cost - acc, "age_months": age,
            "remaining_months": life_m - used, "history": history}

def suggest_price(annual_dep, annual_maint, rental_days, power_day, operator_day, margin_pct):
    if rental_days <= 0: raise ValueError("Expected rental days must be positive")
    dep = (annual_dep + annual_maint) // rental_days
    base = dep + power_day + operator_day
    daily = base + percent(base, margin_pct)
    return {"fixed_per_day": dep, "base_per_day": base, "daily": daily,
            "hourly": daily // HOURS_PER_DAY, "monthly": daily * 26}

def match(m, q, free):
    """Transparent rule-based score out of 100 with reasons. Not AI."""
    score, why, miss = 0, [], []
    def add(ok, pts, yes, no):
        nonlocal score
        if ok: score += pts; why.append(yes)
        else: miss.append(no)
    if q.get("category"): add(m["category"] == q["category"], 30, "Machine type matches", "Different machine type")
    elif q.get("industry"): add(m["industry"] == q["industry"], 30, "Industry matches", "Different industry")
    if q.get("capacity"): add(m["capacity"] >= float(q["capacity"]), 20, "Meets your capacity requirement", "Capacity below requirement")
    if q.get("location"):
        add(q["location"].lower() in (m["district"] + " " + m["division"]).lower(), 15, "In your preferred location", "Outside preferred location")
    if q.get("budget"):
        add(m["estimate"] is not None and m["estimate"] <= q["budget"], 15, "Within your budget", "Above budget or profit share")
    if q.get("start") and q.get("end"): add(free, 15, "Available on your dates", "Booked or blocked on your dates")
    if m["rating"]: score += round(m["rating"]); why.append("Rated by past renters")
    return score, why, miss
