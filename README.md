# Time Tracker App

A simple time tracking app with Docker, Python, FastAPI and SQLite.

<img src="Screenshot.png" alt="Time Tracker Screenshot" width="80%">

## Features

- ✅ Time tracking with activities from configurable list
- ✅ Categorization (Work, Meeting, Training, Vacation, Sick Leave)
- ✅ Vacation tracking with automatic workday calculation
- ✅ Input in minutes or h:mm format
- ✅ Editable entries (edit/delete)
- ✅ Daily overview with totals
- ✅ Weekly separation and summaries
- ✅ Configurable warnings for too many/few hours per day
- ✅ Color coding by category with visual indicators
- ✅ Excel export (.xlsx) with date range
- ✅ **Multilingual UI (English, German, French)**
- ✅ Calendar view
- ✅ Year overview with statistics
- ✅ Target/actual comparison with progress indicators

## Structure

```
timetracker/
├── Dockerfile
├── docker-compose.yml
├── requirements.txt
├── app/
│   ├── main.py          # FastAPI Backend
│   ├── database.py      # SQLite Operations
│   └── static/
│       ├── index.html
│       ├── style.css
│       └── script.js
└── data/                # External Data (mounted)
    ├── zeiterfassung.db
    ├── activities.json
    ├── config.json
    └── translations.json
```

## Installation & Start

```bash
# Build and start container
docker-compose up -d

# View logs
docker-compose logs -f

# Stop container
docker-compose down
```

The app is then available at http://localhost:8000

## Configuration

### activities.json
Defines available activities and their categories:

```json
{
  "activities": [
    {
      "name": "External Project 1",
      "category": "Work"
    },
    {
      "name": "Department JF",
      "category": "Meeting"
    },
    {
      "name": "Internal Training",
      "category": "Training"
    }
  ]
}
```

### config.json
General settings:

```json
{
  "hours_per_week": 40,
  "hours_per_day": 8,
  "warning_hours_max": 10,
  "warning_hours_min": 5,
  "username": "YourName"
}
```

- `hours_per_week`: Target hours per week
- `hours_per_day`: Target hours per day (default: hours_per_week / 5)
- `warning_hours_max`: Warning when more than X hours per day (default: 10)
- `warning_hours_min`: Warning when less than X hours per day (default: 5)
- `username`: Username for export filenames (optional)

### translations.json
UI translations for multiple languages (English, German, French). The file is pre-configured and doesn't need to be modified unless you want to add more languages or customize translations.

## Usage

1. **Select language**: Click EN/DE/FR buttons in top-left corner
2. **Select date**: Default is today, can be changed via calendar widget
3. **Record activity**: Click button → Enter minutes → Record
4. **Record vacation**: Click "Vacation" button → Enter number of workdays
5. **Edit entries**: Click "Edit" or "Delete" button in the list

## Language Support

The app supports three languages:
- **English (EN)** - Default
- **German (DE)**
- **French (FR)**

Your language preference is saved in the browser. All UI elements, including date formats, month names, and messages, adapt to the selected language.

## Backup

The SQLite database is located in `./data/zeiterfassung.db` and can be easily backed up:

```bash
cp data/zeiterfassung.db data/zeiterfassung_backup_$(date +%Y%m%d).db
```

## Categories

- **Work**: Regular work activities and projects
- **Meeting**: Meetings and collaborative sessions
- **Training**: Internal and external training, courses
- **Vacation**: Vacation days (automatically calculated as workdays)
- **Sick**: Sick leave days
