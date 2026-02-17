import sqlite3
from datetime import datetime, timedelta
from typing import List, Dict, Optional

DB_PATH = "/data/zeiterfassung.db"

def init_db():
    """Initialize database with required tables"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    c.execute('''CREATE TABLE IF NOT EXISTS entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        activity TEXT NOT NULL,
        activity_long TEXT,
        category TEXT NOT NULL,
        minutes INTEGER NOT NULL,
        comment TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')
    
    c.execute('''CREATE TABLE IF NOT EXISTS work_times (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL UNIQUE,
        start_time TEXT,
        end_time TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')
    
    conn.commit()
    conn.close()

def add_entry(date: str, activity: str, category: str, minutes: int, comment: str = None, activity_long: str = None) -> int:
    """Add a single time entry"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("INSERT INTO entries (date, activity, activity_long, category, minutes, comment) VALUES (?, ?, ?, ?, ?, ?)",
              (date, activity, activity_long, category, minutes, comment))
    entry_id = c.lastrowid
    conn.commit()
    conn.close()
    return entry_id

def add_vacation_entries(start_date: str, workdays: int, activity: str = "Urlaub", category: str = "Urlaub") -> List[int]:
    """Add vacation/sick leave entries for specified number of workdays with daily minutes from config"""
    # Load config to get hours per week and calculate daily minutes
    import json
    try:
        with open("/data/config.json", "r") as f:
            config = json.load(f)
            hours_per_week = config.get("hours_per_week", 40)
            minutes_per_day = int((hours_per_week * 60) / 5)  # 5 working days
    except:
        minutes_per_day = 480  # Default 8h
    
    entry_ids = []
    current = datetime.strptime(start_date, "%Y-%m-%d")
    days_added = 0
    
    while days_added < workdays:
        if current.weekday() < 5:  # Monday=0, Friday=4
            entry_id = add_entry(current.strftime("%Y-%m-%d"), activity, category, minutes_per_day)
            entry_ids.append(entry_id)
            days_added += 1
        current += timedelta(days=1)
    
    return entry_ids

def get_all_entries() -> List[Dict]:
    """Get all entries sorted by date descending"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM entries ORDER BY date DESC, id DESC")
    rows = c.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def update_entry(entry_id: int, activity: str = None, category: str = None, minutes: int = None, comment: str = None) -> bool:
    """Update activity, category, minutes and comment for an entry"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Build dynamic update query
    updates = []
    params = []
    
    if activity is not None:
        updates.append("activity = ?")
        params.append(activity)
    if category is not None:
        updates.append("category = ?")
        params.append(category)
    if minutes is not None:
        updates.append("minutes = ?")
        params.append(minutes)
    if comment is not None:
        updates.append("comment = ?")
        params.append(comment)
    
    if not updates:
        conn.close()
        return False
    
    params.append(entry_id)
    query = f"UPDATE entries SET {', '.join(updates)} WHERE id = ?"
    
    c.execute(query, params)
    success = c.rowcount > 0
    conn.commit()
    conn.close()
    return success

def delete_entry(entry_id: int) -> bool:
    """Delete an entry"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("DELETE FROM entries WHERE id = ?", (entry_id,))
    success = c.rowcount > 0
    conn.commit()
    conn.close()
    return success

def get_daily_totals() -> Dict[str, int]:
    """Get total minutes per day"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT date, SUM(minutes) as total FROM entries GROUP BY date")
    rows = c.fetchall()
    conn.close()
    return {row[0]: row[1] for row in rows}

def set_work_time(date: str, start_time: str, end_time: str) -> bool:
    """Set or update start/end time for a date"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""INSERT INTO work_times (date, start_time, end_time) 
                 VALUES (?, ?, ?) 
                 ON CONFLICT(date) DO UPDATE SET start_time=?, end_time=?""",
              (date, start_time, end_time, start_time, end_time))
    success = c.rowcount > 0
    conn.commit()
    conn.close()
    return success

def get_work_time(date: str) -> Optional[Dict]:
    """Get start/end time for a date"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM work_times WHERE date = ?", (date,))
    row = c.fetchone()
    conn.close()
    return dict(row) if row else None

def get_all_work_times() -> List[Dict]:
    """Get all work times"""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM work_times ORDER BY date DESC")
    rows = c.fetchall()
    conn.close()
    return [dict(row) for row in rows]
