from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
from typing import Optional
import json
import os
import csv
import io
from datetime import datetime, timedelta
from openpyxl import Workbook

from . import database

app = FastAPI()

# Initialize database on startup
@app.on_event("startup")
def startup():
    database.init_db()

# Serve static files
app.mount("/static", StaticFiles(directory="app/static"), name="static")

@app.get("/")
def read_root():
    return FileResponse("app/static/index.html")

class TimeEntry(BaseModel):
    date: str
    activity: str
    category: str
    minutes: int
    comment: Optional[str] = None
    activity_long: Optional[str] = None

class VacationEntry(BaseModel):
    start_date: str
    workdays: int
    activity: str = "Urlaub"
    category: str = "Urlaub"

class UpdateEntry(BaseModel):
    activity: Optional[str] = None
    category: Optional[str] = None
    minutes: Optional[int] = None
    comment: Optional[str] = None

@app.get("/api/activities")
def get_activities():
    """Load activities from external JSON file"""
    try:
        with open("/data/activities.json", "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {"activities": []}

@app.get("/api/config")
def get_config():
    """Load config from external JSON file"""
    try:
        with open("/data/config.json", "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {"hours_per_week": 40, "hours_per_day": 8, "warning_hours_max": 10, "warning_hours_min": 5}

@app.get("/api/translations")
def get_translations():
    """Load translations from external JSON file"""
    try:
        with open("/data/translations.json", "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {"en": {}, "de": {}, "fr": {}}

@app.post("/api/entries")
def create_entry(entry: TimeEntry):
    """Create a new time entry"""
    entry_id = database.add_entry(entry.date, entry.activity, entry.category, entry.minutes, entry.comment, entry.activity_long)
    return {"id": entry_id, "success": True}

@app.post("/api/vacation")
def create_vacation(vacation: VacationEntry):
    """Create vacation/sick leave entries for multiple workdays"""
    entry_ids = database.add_vacation_entries(
        vacation.start_date, 
        vacation.workdays, 
        vacation.activity, 
        vacation.category
    )
    return {"ids": entry_ids, "success": True, "count": len(entry_ids)}

@app.get("/api/entries")
def get_entries():
    """Get all entries with daily totals, weekly grouping and category sums"""
    entries = database.get_all_entries()
    daily_totals = database.get_daily_totals()
    
    # Group by week with category sums
    grouped = []
    current_week = None
    week_categories = {}
    week_entries = []
    
    for entry in entries:
        entry_date = datetime.strptime(entry["date"], "%Y-%m-%d")
        week_start = entry_date - timedelta(days=entry_date.weekday())
        week_key = week_start.strftime("%Y-%W")
        
        if week_key != current_week:
            # Add previous week entries and summary
            if current_week is not None:
                grouped.extend(week_entries)
                if week_categories:
                    grouped.append({
                        "type": "week_summary",
                        "categories": week_categories
                    })
                grouped.append({"type": "week_separator"})
            
            current_week = week_key
            week_categories = {}
            week_entries = []
        
        # Accumulate category totals for current week
        category = entry["category"]
        week_categories[category] = week_categories.get(category, 0) + entry["minutes"]
        
        # Add entry to week buffer
        week_entries.append({
            **entry,
            "daily_total": daily_totals.get(entry["date"], 0)
        })
    
    # Add final week entries and summary
    if week_entries:
        grouped.extend(week_entries)
        if week_categories:
            grouped.append({
                "type": "week_summary",
                "categories": week_categories
            })
    
    return {"entries": grouped}

class WorkTime(BaseModel):
    date: str
    start_time: str
    end_time: str

@app.post("/api/work-times")
def set_work_time(work_time: WorkTime):
    """Set start/end time for a date"""
    success = database.set_work_time(work_time.date, work_time.start_time, work_time.end_time)
    return {"success": success}

@app.get("/api/work-times")
def get_work_times():
    """Get all work times"""
    return {"work_times": database.get_all_work_times()}

@app.put("/api/entries/{entry_id}")
def update_entry(entry_id: int, update: UpdateEntry):
    """Update an entry's activity, category, minutes and comment"""
    success = database.update_entry(
        entry_id, 
        update.activity, 
        update.category, 
        update.minutes, 
        update.comment
    )
    if not success:
        raise HTTPException(status_code=404, detail="Entry not found")
    return {"success": True}

@app.delete("/api/entries/{entry_id}")
def delete_entry(entry_id: int):
    """Delete an entry"""
    success = database.delete_entry(entry_id)
    if not success:
        raise HTTPException(status_code=404, detail="Entry not found")
    return {"success": True}

@app.get("/api/export/csv")
def export_csv(from_date: str, to_date: str):
    """Export entries to Excel file with pivot table"""
    entries = database.get_all_entries()
    config = get_config()
    username = config.get("username", "")
    
    # Filter by date range
    filtered = [e for e in entries if from_date <= e["date"] <= to_date]
    
    # Create Excel workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Daten"
    
    # Header
    ws.append(["Datum", "Wochentag", "Tätigkeit", "Kategorie", "Stunden", "Kommentar"])
    
    # Data rows
    for entry in sorted(filtered, key=lambda x: x["date"]):
        date_obj = datetime.strptime(entry["date"], "%Y-%m-%d")
        weekday = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][date_obj.weekday()]
        hours_decimal = round(entry["minutes"] / 60, 2)
        
        ws.append([
            entry["date"],
            weekday,
            entry["activity"],
            entry["category"],
            hours_decimal,
            entry.get("comment", "")
        ])
    
    # Create pivot sheet manually
    pivot_ws = wb.create_sheet("Pivot")
    
    # Aggregate data: date -> activity -> hours
    pivot_data = {}
    activities = set()
    for entry in sorted(filtered, key=lambda x: x["date"]):
        date = entry["date"]
        activity = entry["activity"]
        hours = round(entry["minutes"] / 60, 2)
        
        if date not in pivot_data:
            pivot_data[date] = {}
        if activity not in pivot_data[date]:
            pivot_data[date][activity] = 0
        pivot_data[date][activity] += hours
        activities.add(activity)
    
    # Write pivot table
    activities_sorted = sorted(activities)
    pivot_ws.append(["Datum"] + activities_sorted + ["Gesamt"])
    
    for date in sorted(pivot_data.keys()):
        row = [date]
        total = 0
        for activity in activities_sorted:
            hours = pivot_data[date].get(activity, 0)
            row.append(hours if hours > 0 else "")
            total += hours
        row.append(total)
        pivot_ws.append(row)
    
    # Add monthly summary
    pivot_ws.append([])
    pivot_ws.append(["Monatsübersicht"])
    pivot_ws.append(["Monat"] + activities_sorted + ["Gesamt"])
    
    # Aggregate by month
    monthly_data = {}
    for entry in sorted(filtered, key=lambda x: x["date"]):
        month = entry["date"][:7]  # YYYY-MM
        activity = entry["activity"]
        hours = round(entry["minutes"] / 60, 2)
        
        if month not in monthly_data:
            monthly_data[month] = {}
        if activity not in monthly_data[month]:
            monthly_data[month][activity] = 0
        monthly_data[month][activity] += hours
    
    for month in sorted(monthly_data.keys()):
        row = [month]
        total = 0
        for activity in activities_sorted:
            hours = monthly_data[month].get(activity, 0)
            row.append(hours if hours > 0 else "")
            total += hours
        row.append(total)
        pivot_ws.append(row)
    
    # Save to BytesIO
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    filename = f"zeiterfassung_{from_date}_{to_date}_{username}.xlsx" if username else f"zeiterfassung_{from_date}_{to_date}.xlsx"
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@app.get("/api/export/csv-simple")
def export_csv_simple(from_date: str, to_date: str):
    """Export entries to simple CSV file"""
    entries = database.get_all_entries()
    config = get_config()
    username = config.get("username", "")
    
    # Filter by date range
    filtered = [e for e in entries if from_date <= e["date"] <= to_date]
    
    # Create CSV in memory
    output = io.StringIO()
    writer = csv.writer(output, delimiter=';')
    
    # Header
    writer.writerow(["Datum", "Wochentag", "Tätigkeit", "Kategorie", "Stunden", "Kommentar"])
    
    # Data rows
    for entry in sorted(filtered, key=lambda x: x["date"]):
        date_obj = datetime.strptime(entry["date"], "%Y-%m-%d")
        weekday = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][date_obj.weekday()]
        hours_decimal = round(entry["minutes"] / 60, 2)
        
        writer.writerow([
            entry["date"],
            weekday,
            entry["activity"],
            entry["category"],
            hours_decimal,
            entry.get("comment", "")
        ])
    
    # UTF-8 with BOM
    csv_bytes = b'\xef\xbb\xbf' + output.getvalue().encode('utf-8')
    
    filename = f"zeiterfassung_{from_date}_{to_date}_{username}.csv" if username else f"zeiterfassung_{from_date}_{to_date}.csv"
    
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
